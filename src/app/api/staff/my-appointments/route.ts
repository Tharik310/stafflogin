// app/api/staff/my-appointments/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import { getTenantIdOrBail } from '@/lib/tenant';
import { decrypt } from '@/lib/crypto';

// Import required models
import Appointment from '@/models/Appointment';
import mongoose from 'mongoose';

export async function GET(request: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || session.user.role.name !== 'staff') {
        return NextResponse.json({ success: false, message: 'Unauthorized Access' }, { status: 401 });
    }

    const tenantIdOrResponse = getTenantIdOrBail(request);
    if (tenantIdOrResponse instanceof NextResponse) {
        return tenantIdOrResponse;
    }
    const tenantId = new mongoose.Types.ObjectId(tenantIdOrResponse);
    const staffObjectId = new mongoose.Types.ObjectId(session.user.id);

    try {
        await dbConnect();

        const { searchParams } = new URL(request.url);
        const status = searchParams.get('status');
        const startDate = searchParams.get('startDate');
        const endDate = searchParams.get('endDate');

        // Build the initial matching stage for the aggregation pipeline
        const matchStage: any = {
            tenantId: tenantId,
        };

        if (status && status !== 'all') {
            matchStage.status = status;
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
        
        // ========================================================================
        // START OF FINAL CORRECTION
        // This logic now correctly determines the single source of truth for ownership.
        // ========================================================================
        const appointments = await Appointment.aggregate([
            // Stage 1: Initial filtering based on tenant, date, and status
            { $match: matchStage },

            // Stage 2: Join with the Invoices collection
            {
                $lookup: {
                    from: 'invoices',
                    localField: 'invoiceId',
                    foreignField: '_id',
                    as: 'invoiceDetails'
                }
            },
            { $unwind: { path: '$invoiceDetails', preserveNullAndEmptyArrays: true } },

            // Stage 3: Conditionally determine the "authoritative" staff.
            // If an invoice exists with staff, that's the authority. Otherwise, use the original stylistId.
            {
                $addFields: {
                    authoritativeStaff: {
                        $cond: {
                            if: { 
                                $and: [
                                    { $ne: ["$invoiceDetails", null] }, 
                                    { $gt: [{ $size: { $ifNull: ["$invoiceDetails.lineItems.staffId", []] } }, 0] }
                                ]
                            },
                            then: "$invoiceDetails.lineItems.staffId",
                            else: ["$stylistId"] // Wrap in an array to keep the data type consistent
                        }
                    }
                }
            },

            // Stage 4: The crucial final filter. Match only if the logged-in staff is in the authoritative list.
            {
                $match: {
                    authoritativeStaff: staffObjectId
                }
            },

            // Stage 5: Populate other necessary details for the response
            { $lookup: { from: 'customers', localField: 'customerId', foreignField: '_id', as: 'customer' } },
            { $lookup: { from: 'serviceitems', localField: 'serviceIds', foreignField: '_id', as: 'services' } },
            { $unwind: { path: '$customer', preserveNullAndEmptyArrays: true } },

            // Stage 6: Sort the final results
            { $sort: { appointmentDateTime: -1 } }
        ]);
        // ========================================================================
        // END OF FINAL CORRECTION
        // ========================================================================

        // Decrypt customer names and format the response (no changes needed here)
        const formattedAppointments = appointments.map((apt: any) => {
            let decryptedCustomerName = 'Decryption Error';
            if (apt.customer?.name) {
                try {
                    decryptedCustomerName = decrypt(apt.customer.name);
                } catch (e) {
                    console.error(`Failed to decrypt customer name for appointment ${apt._id}`);
                }
            }
            return {
                _id: apt._id.toString(),
                status: apt.status,
                customerName: decryptedCustomerName,
                services: apt.services.map((s: any) => s.name).join(', '),
                totalDuration: apt.services.reduce((sum: number, s: any) => sum + (s.duration || 0), 0),
                date: new Date(apt.appointmentDateTime).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                }),
                time: new Date(apt.appointmentDateTime).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                }),
                finalAmount: apt.finalAmount,
            };
        });

        return NextResponse.json({ success: true, appointments: formattedAppointments });

    } catch (error: any) {
        console.error(`Error fetching appointments for staff ${staffObjectId}:`, error);
        return NextResponse.json({ success: false, message: 'Failed to load appointments.' }, { status: 500 });
    }
}