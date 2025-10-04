// ===================================================================================
//  UPDATED FILE: src/app/api/appointment/route.ts
// ===================================================================================

import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Appointment from '@/models/Appointment';
import Customer, { ICustomer } from '@/models/customermodel';
import Staff from '@/models/staff';
import ServiceItem from '@/models/ServiceItem';
import Invoice from '@/models/invoice';
import mongoose from 'mongoose';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { hasPermission, PERMISSIONS } from '@/lib/permissions';
// ❌ REMOVED: No longer need InventoryManager in this file.
// import { InventoryManager } from '@/lib/inventoryManager'; 
import { getTenantIdOrBail } from '@/lib/tenant';
import { whatsAppService } from '@/lib/whatsapp';
import { encrypt, decrypt} from '@/lib/crypto';
import { createBlindIndex, generateNgrams } from '@/lib/search-indexing';
import CustomerPackage from '@/models/CustomerPackage';
import DayEndReport from '@/models/DayEndReport';


// ===================================================================================
//  GET: Handler (No Changes Needed)
// ===================================================================================
export async function GET(req: NextRequest) {
  try {
    const tenantId = getTenantIdOrBail(req);
    if (tenantId instanceof NextResponse) return tenantId;

    const session = await getServerSession(authOptions);
    if (!session || !hasPermission(session.user.role.permissions, PERMISSIONS.APPOINTMENTS_READ)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    
    // Ensure models are registered
    const models = [Appointment, Customer, Staff, Invoice, DayEndReport, ServiceItem];

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '10', 10);
    // ... (rest of your search param logic is correct)
    const statusFilter = searchParams.get('status');
    const searchQuery = searchParams.get('search');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const skip = (page - 1) * limit;

    const matchStage: any = { tenantId: new mongoose.Types.ObjectId(tenantId) };

    if (statusFilter && statusFilter !== 'All') {
      matchStage.status = statusFilter;
    }
    
    if (startDate || endDate) {
        matchStage.appointmentDateTime = {};
        if (startDate) {
            const startOfDay = new Date(startDate);
            startOfDay.setUTCHours(0, 0, 0, 0);
            matchStage.appointmentDateTime.$gte = startOfDay;
        }
        if (endDate) {
            const endOfDay = new Date(endDate);
            endOfDay.setUTCHours(23, 59, 59, 999);
            matchStage.appointmentDateTime.$lte = endOfDay;
        }
    }

    if (searchQuery) { // Your search logic is fine, keeping it as is
        const searchStr = searchQuery.trim();
        const finalSearchOrConditions = [];
        let customerFindConditions: any = { tenantId };
        const isNumeric = /^\d+$/.test(searchStr);
        if (isNumeric) { customerFindConditions.phoneSearchIndex = createBlindIndex(searchStr); } else { customerFindConditions.searchableName = { $regex: searchStr, $options: 'i' }; }
        const matchingCustomers = await Customer.find(customerFindConditions).select('_id').lean();
        const customerIds = matchingCustomers.map(c => c._id);
        if (customerIds.length > 0) { finalSearchOrConditions.push({ customerId: { $in: customerIds } }); }
        const stylistQuery = { name: { $regex: searchStr, $options: 'i' }, tenantId };
        const matchingStylists = await Staff.find(stylistQuery).select('_id').lean();
        const stylistIds = matchingStylists.map(s => s._id);
        if (stylistIds.length > 0) { finalSearchOrConditions.push({ stylistId: { $in: stylistIds } }); }
        const matchingInvoices = await Invoice.find({ invoiceNumber: { $regex: `^${searchStr}`, $options: 'i' }, tenantId }).select('_id').lean();
        const invoiceIds = matchingInvoices.map(inv => inv._id);
        if (invoiceIds.length > 0) { finalSearchOrConditions.push({ invoiceId: { $in: invoiceIds } }); }
        if (finalSearchOrConditions.length > 0) { matchStage.$or = finalSearchOrConditions; } else { matchStage._id = new mongoose.Types.ObjectId(); }
    }

    const latestCompletedReport = await DayEndReport.findOne({ tenantId: tenantId, isCompleted: true }).sort({ closingDate: -1 }).select('closingDate').lean();
    const latestClosingDate = latestCompletedReport ? latestCompletedReport.closingDate : null;
    
    const [appointments, totalAppointmentsResult] = await Promise.all([
      Appointment.find(matchStage)
        .populate('customerId', 'name phoneNumber isMembership')
        .populate('stylistId', 'name')
        .populate('serviceIds', 'name price duration') // Keep this for non-paid appointments
        .populate('productIds', 'name price')       // Keep this for non-paid appointments
        .populate('billingStaffId', 'name')
        .populate('invoiceId', 'invoiceNumber')
        .sort({ appointmentDateTime: -1 })
        .skip(skip)
        .limit(limit)
        .lean(), 
      Appointment.countDocuments(matchStage)
    ]);
    
    const totalPages = Math.ceil(totalAppointmentsResult / limit);
    
    const processedAppointments = await Promise.all(appointments.map(async (apt) => {
        let isLocked = false;
        if (latestClosingDate) {
            const appointmentDate = new Date(apt.appointmentDateTime || apt.createdAt);
            appointmentDate.setHours(0, 0, 0, 0);
            const closingDate = new Date(latestClosingDate);
            closingDate.setHours(0, 0, 0, 0);
            if (appointmentDate <= closingDate) {
                isLocked = true;
            }
        }

        const customerData = apt.customerId as any;
        let decryptedCustomerName = 'Decryption Error';
        let decryptedPhoneNumber = '';
        if (customerData) {
            try { decryptedCustomerName = customerData.name ? decrypt(customerData.name) : 'Unknown Client'; } catch (e) { console.error(`Failed to decrypt name for customer ${customerData._id}`); }
            try { decryptedPhoneNumber = customerData.phoneNumber ? decrypt(customerData.phoneNumber) : ''; } catch (e) { console.error(`Failed to decrypt phone for customer ${customerData._id}`); }
        }

        let billedStylistNames: string[] = [];
        // --- THIS IS THE NEW LOGIC ---
        let finalServiceIds: any[] = apt.serviceIds || []; 
        let finalProductIds: any[] = apt.productIds || [];

        if (apt.status === 'Paid' && apt.invoiceId) {
            const invoice = await Invoice.findById((apt.invoiceId as any)._id)
                .populate({
                    path: 'lineItems.staffId',
                    select: 'name',
                    model: 'Staff'
                })
                .lean();

            if (invoice && invoice.lineItems) {
                const stylistNames = new Set<string>();
                const serviceItemsFromInvoice: any[] = [];
                const productItemsFromInvoice: any[] = [];

                invoice.lineItems.forEach(item => {
                    if (item.staffId && (item.staffId as any).name) {
                        stylistNames.add((item.staffId as any).name);
                    }
                    // Reconstruct the service/product list from the invoice
                    if (item.itemType === 'service') {
                        serviceItemsFromInvoice.push({ _id: item.itemId, name: item.name, price: item.finalPrice });
                    }
                    if (item.itemType === 'product') {
                        productItemsFromInvoice.push({ _id: item.itemId, name: item.name, price: item.finalPrice });
                    }
                });

                billedStylistNames = Array.from(stylistNames);
                // Overwrite the service/product lists with the ones from the invoice
                finalServiceIds = serviceItemsFromInvoice;
                finalProductIds = productItemsFromInvoice;
            }
        }

       return {
              ...apt,
              id: apt._id.toString(),
              serviceIds: finalServiceIds, // Use the final list
              productIds: finalProductIds, // Use the final list
              appointmentDateTime: (apt.appointmentDateTime || apt.createdAt).toISOString(),
              createdAt: (apt.createdAt || new Date()).toISOString(),
              isLocked: isLocked,
              billedStylistNames: billedStylistNames,
              customerId: {
                _id: customerData?._id,
                name: decryptedCustomerName,
                phoneNumber: decryptedPhoneNumber,
                isMembership: customerData?.isMembership || false 
              }
            };
    }));

    return NextResponse.json({
      success: true,
      appointments: processedAppointments,
      pagination: { totalAppointments: totalAppointmentsResult, totalPages, currentPage: page }
    });

  } catch (error: any) {
    console.error("API Error fetching appointments:", error);
    return NextResponse.json({ success: false, message: "Failed to fetch appointments." }, { status: 500 });
  }
}


// ===================================================================================
//  POST: Handler (✅ CORRECTED: Inventory logic removed)
// ===================================================================================
export async function POST(req: NextRequest) {
  
  const tenantId = getTenantIdOrBail(req);
  if (tenantId instanceof NextResponse) return tenantId;
  
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    await connectToDatabase();
    const body = await req.json();

    const { 
      customerName, phoneNumber, email, dob, survey, gender,
      notes, 
      status,
      appointmentType,
      appointmentDateTime,
      serviceAssignments,
      productAssignments,
      redeemedItems,
    } = body;

    // ✅ CORRECTED STEP 1: Update validation to require at least one service OR product.
    if (
        !phoneNumber || !customerName || !appointmentDateTime || !status ||
        (!serviceAssignments?.length && !productAssignments?.length) 
    ) {
      await session.abortTransaction();
      return NextResponse.json({ success: false, message: "Missing required fields. An appointment must include at least one service or product." }, { status: 400 });
    }

    const normalizedPhone = String(phoneNumber).replace(/\D/g, '');
    const phoneHashToFind = createBlindIndex(normalizedPhone);
    let customerDoc = await Customer.findOne({ phoneHash: phoneHashToFind, tenantId }).session(session);

    if (!customerDoc) {
      const customerDataForCreation: Partial<ICustomer> = {
        tenantId: new mongoose.Types.ObjectId(tenantId),
        name: encrypt(customerName.trim()),
        phoneNumber: encrypt(normalizedPhone),
        email: email ? encrypt(email.trim()) : undefined,
        gender: gender || 'other', 
        phoneHash: phoneHashToFind,
        searchableName: customerName.trim().toLowerCase(),
        last4PhoneNumber: normalizedPhone.slice(-4),
        phoneSearchIndex: generateNgrams(normalizedPhone).map(ngram => createBlindIndex(ngram)),
        dob: dob ? new Date(dob) : undefined,
        survey: survey ? survey.trim() : undefined,
      };
      const newCustomers = await Customer.create([customerDataForCreation], { session });
      customerDoc = newCustomers[0];
    }

    if (redeemedItems && Array.isArray(redeemedItems) && redeemedItems.length > 0) {
      for (const redemption of redeemedItems) {
        const { customerPackageId, redeemedItemId } = redemption;
        const pkg = await CustomerPackage.findOne({ _id: customerPackageId, customerId: customerDoc._id, tenantId }).session(session);
        if (!pkg || pkg.status !== 'active') throw new Error(`Invalid or inactive package specified for redemption.`);
        const itemInPkg = pkg.remainingItems.find(i => i.itemId.toString() === redeemedItemId);
        if (!itemInPkg || itemInPkg.remainingQuantity < 1) throw new Error(`Item ${redeemedItemId} is not available for redemption.`);
      }
    }
    
    // ✅ CORRECTED STEP 2: Handle services and stylist assignment conditionally.
    let allServiceIdsWithDuplicates: string[] = [];
    let fullServiceDetailsList: any[] = [];
    let totalEstimatedDuration = 0;
    const primaryStylistId = serviceAssignments?.length > 0 ? serviceAssignments[0].stylistId : null;

    if (serviceAssignments && serviceAssignments.length > 0) {
        allServiceIdsWithDuplicates = serviceAssignments.map((a: any) => a.serviceId);
        const uniqueServiceIds = [...new Set(allServiceIdsWithDuplicates)];

        const foundServicesFromDB = await ServiceItem.find({ _id: { $in: uniqueServiceIds }, tenantId }).lean();
        if (foundServicesFromDB.length !== uniqueServiceIds.length) {
            throw new Error("One or more selected services could not be found. They may have been recently deleted.");
        }
        const serviceDetailsMap = new Map(foundServicesFromDB.map(service => [service._id.toString(), service]));
        fullServiceDetailsList = allServiceIdsWithDuplicates.map(id => serviceDetailsMap.get(id)!);
        totalEstimatedDuration = fullServiceDetailsList.reduce((sum, service) => sum + (service.duration || 0), 0);
    }
    
    const allProductIds = (productAssignments || []).map((p: any) => p.productId);
    
    const tempAppointmentForCalc = new Appointment({
      customerId: customerDoc!._id,
      serviceIds: allServiceIdsWithDuplicates,
      productIds: allProductIds, 
      tenantId: tenantId,
    });
    const { grandTotal, membershipSavings } = await tempAppointmentForCalc.calculateTotal();

    const newAppointmentData = {
      tenantId: tenantId,
      customerId: customerDoc!._id,
      stylistId: primaryStylistId, // Will be null if no services are assigned
      serviceIds: allServiceIdsWithDuplicates,
      productIds: allProductIds,
      notes,
      status,
      appointmentType,
      estimatedDuration: totalEstimatedDuration,
      appointmentDateTime: new Date(appointmentDateTime),
      finalAmount: grandTotal,
      amount: grandTotal + membershipSavings,
      membershipDiscount: membershipSavings,
      checkInTime: status === 'Checked-In' ? new Date() : undefined,
      redeemedItems: redeemedItems,
    };

    const [createdAppointment] = await Appointment.create([newAppointmentData], { session });
    
    if (!createdAppointment) {
      throw new Error("Failed to create the appointment record in the database.");
    }
    
    // ✅ CORRECTED STEP 3: Only update staff status if a stylist was actually assigned.
    if (primaryStylistId) {
      await Staff.updateOne({ _id: primaryStylistId }, { isAvailable: false }, { session });
    }

    await session.commitTransaction();
    
    try {
      const stylist = primaryStylistId ? await Staff.findById(primaryStylistId).select('name').lean() : null;
      const itemsText = fullServiceDetailsList.length > 0 
        ? fullServiceDetailsList.map(s => s.name).join(', ')
        : 'your selected items';
      
      const notificationDate = new Date(appointmentDateTime);
      const appointmentDateFormatted = notificationDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
      const appointmentTimeFormatted = notificationDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

      await whatsAppService.sendAppointmentBooking({
        phoneNumber: normalizedPhone,
        customerName: customerName.trim(),
        appointmentDate: appointmentDateFormatted,
        appointmentTime: appointmentTimeFormatted,
        services: itemsText, // Updated to be generic
        stylistName: stylist?.name || 'Our Team',
      });
    } catch (whatsappError: any) {
      console.error('Failed to send WhatsApp appointment notification:', whatsappError);
    }
    
    return NextResponse.json({ 
      success: true, 
      message: `Appointment booked successfully!`,
      appointment: createdAppointment
    }, { status: 201 });

  } catch (err: any) {
    await session.abortTransaction();
    console.error("API Error creating appointment:", err);
    return NextResponse.json({ success: false, message: err.message || "Failed to create appointment." }, { status: 500 });
  
  } finally {
    session.endSession();
  }
}
