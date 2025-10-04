import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Invoice from '@/models/invoice';
import { getTenantIdOrBail } from '@/lib/tenant';
import mongoose from 'mongoose';

// Ensure your models are imported or registered so Mongoose can find them.
import ServiceCategory from '@/models/ServiceCategory';
import ServiceSubCategory from '@/models/ServiceSubCategory';
import ServiceItem from '@/models/ServiceItem';


export const dynamic = 'force-dynamic';

interface SaleDetail { name: string; quantity: number; price: number; }
interface DailyBreakdown { service: SaleDetail[]; product: SaleDetail[]; giftCard: SaleDetail[]; package: SaleDetail[]; membership: SaleDetail[]; makeup: SaleDetail[]; }

const toTenantLocalDateString = (date: Date): string => {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Kolkata' }).format(date);
};

export async function GET(request: NextRequest) {
  try {
    const tenantId = getTenantIdOrBail(request);
    if (tenantId instanceof NextResponse) return tenantId;
    await dbConnect();

    const { searchParams } = new URL(request.url);
    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');

    if (!startDateParam || !endDateParam) {
      return NextResponse.json({ success: false, message: 'Start and end date are required.' }, { status: 400 });
    }

    const startDate = new Date(startDateParam);
    startDate.setUTCHours(0, 0, 0, 0);
    const endDate = new Date(endDateParam);
    endDate.setUTCHours(23, 59, 59, 999);

    const makeupCategoryIds = await ServiceCategory.find({
        tenantId: tenantId,
        name: /make\s*up/i
    }).distinct('_id');

    const makeupSubCategoryIds = await ServiceSubCategory.find({
        tenantId: tenantId,
        mainCategory: { $in: makeupCategoryIds }
    }).distinct('_id');

    const makeupServiceItemIds = await ServiceItem.find({
        tenantId: tenantId,
        subCategory: { $in: makeupSubCategoryIds }
    }).distinct('_id');
    
    const makeupServiceItemIdsAsStrings = makeupServiceItemIds.map(id => id.toString());


    const mainSalesPipeline = [
      { $match: { tenantId: new mongoose.Types.ObjectId(tenantId), paymentStatus: 'Paid' } },
      { $lookup: { from: 'appointments', localField: 'appointmentId', foreignField: '_id', as: 'appointmentInfo' } },
      { $unwind: '$appointmentInfo' },
      { $match: { 'appointmentInfo.appointmentDateTime': { $gte: startDate, $lte: endDate } } },
      { $unwind: '$lineItems' },
      { $addFields: { 
          'effectiveStaffId': { $ifNull: ['$lineItems.staffId', '$stylistId'] },
          'isMakeupService': { $in: [{ $toString: '$lineItems.itemId' }, makeupServiceItemIdsAsStrings] }
        } 
      },
      { $match: { 'effectiveStaffId': { $exists: true, $ne: null } } },
      { 
        $group: {
          _id: '$effectiveStaffId',
          uniqueInvoices: { $addToSet: '$_id' },
          service: { $sum: { $cond: [{ $and: [ { $eq: ['$lineItems.itemType', 'service'] }, { $eq: ['$isMakeupService', false] } ] }, { $toDouble: '$lineItems.finalPrice' }, 0] } },
          makeup: { $sum: { $cond: [{ $and: [ { $eq: ['$lineItems.itemType', 'service'] }, { $eq: ['$isMakeupService', true] } ] }, { $toDouble: '$lineItems.finalPrice' }, 0] } },
          product: { $sum: { $cond: [{ $eq: ['$lineItems.itemType', 'product'] }, { $toDouble: '$lineItems.finalPrice' }, 0] } },
          giftCard: { $sum: { $cond: [{ $eq: ['$lineItems.itemType', 'gift_card'] }, { $toDouble: '$lineItems.finalPrice' }, 0] } },
          package: { $sum: { $cond: [{ $eq: ['$lineItems.itemType', 'package'] }, { $toDouble: '$lineItems.finalPrice' }, 0] } },
          membership: { $sum: { $cond: [{ $and: [ { $eq: ['$lineItems.itemType', 'fee'] }, { $regexMatch: { input: '$lineItems.name', regex: /membership/i } } ] }, { $toDouble: '$lineItems.finalPrice' }, 0] } },
          serviceCount: { $sum: { $cond: [{ $and: [ { $eq: ['$lineItems.itemType', 'service'] }, { $eq: ['$isMakeupService', false] } ] }, '$lineItems.quantity', 0] } },
          makeupCount: { $sum: { $cond: [{ $and: [ { $eq: ['$lineItems.itemType', 'service'] }, { $eq: ['$isMakeupService', true] } ] }, '$lineItems.quantity', 0] } },
          productCount: { $sum: { $cond: [{ $eq: ['$lineItems.itemType', 'product'] }, '$lineItems.quantity', 0] } },
          membershipCount: { $sum: { $cond: [{ $and: [ { $eq: ['$lineItems.itemType', 'fee'] }, { $regexMatch: { input: '$lineItems.name', regex: /membership/i } } ] }, '$lineItems.quantity', 0] } },
          totalLineItemDiscount: { $sum: { $ifNull: [ { $toDouble: '$lineItems.discount' }, 0 ] } },
          dailyBreakdownSource: { 
            $push: {
              date: "$appointmentInfo.appointmentDateTime", name: '$lineItems.name', quantity: '$lineItems.quantity',
              price: { $toDouble: '$lineItems.finalPrice' }, 
              type: { $cond: [ { $and: [ { $eq: ['$lineItems.itemType', 'service'] }, { $eq: ['$isMakeupService', true] } ] }, 'makeup', '$lineItems.itemType' ] }
            }
          }
        }
      },
      { $lookup: { from: 'staffs', localField: '_id', foreignField: '_id', as: 'staffInfo' } },
      { $unwind: { path: '$staffInfo', preserveNullAndEmptyArrays: true } },
      { 
        $project: {
          _id: 0, staffId: '$_id', staffIdNumber: '$staffInfo.staffIdNumber',
          name: { $ifNull: ['$staffInfo.name', 'Unknown Staff'] },
          billCount: { $size: '$uniqueInvoices' }, 
          serviceCount: '$serviceCount', makeupCount: '$makeupCount', productCount: '$productCount',
          membershipCount: '$membershipCount', totalDiscount: '$totalLineItemDiscount',
          service: '$service', makeup: '$makeup', product: '$product', giftCard: '$giftCard', package: '$package', membership: '$membership',
          totalSales: { $add: ['$service', '$product', '$giftCard', '$package', '$membership', '$makeup'] },
          dailyBreakdownSource: '$dailyBreakdownSource'
        }
      }
    ];
    
    // --- START: MODIFIED DISCOUNT LOGIC ---
    const manualDiscountsPipeline = [
      { $match: { 
          tenantId: new mongoose.Types.ObjectId(tenantId), 
          paymentStatus: 'Paid', 
          'manualDiscount.appliedAmount': { $gt: 0 } 
      }},
      { $lookup: { from: 'appointments', localField: 'appointmentId', foreignField: '_id', as: 'appointmentInfo' }},
      { $unwind: '$appointmentInfo' },
      { $match: { 'appointmentInfo.appointmentDateTime': { $gte: startDate, $lte: endDate } }},
      { $group: {
          _id: '$_id',
          manualDiscountAmount: { $first: '$manualDiscount.appliedAmount' },
          lineItems: { $first: '$lineItems' },
          stylistId: { $first: '$stylistId' }
      }},
      { $unwind: '$lineItems' },
      { $match: { 'lineItems.itemType': 'service' } },
      { $addFields: { 
          'effectiveStaffId': { $ifNull: ['$lineItems.staffId', '$stylistId'] },
          'isMakeupService': { $in: [{ $toString: '$lineItems.itemId' }, makeupServiceItemIdsAsStrings] }
      }},
      { $match: { 'effectiveStaffId': { $exists: true, $ne: null } }},
      { $group: {
          _id: '$_id',
          manualDiscountAmount: { $first: '$manualDiscountAmount' },
          items: { $push: {
              staffId: '$effectiveStaffId',
              price: { $toDouble: '$lineItems.finalPrice' },
              isMakeup: '$isMakeupService'
          }},
          totalValue: { $sum: { $toDouble: '$lineItems.finalPrice' } }
      }},
      { $unwind: '$items' },
      { $project: {
          _id: 0,
          staffId: '$items.staffId',
          isMakeup: '$items.isMakeup',
          distributedDiscount: {
              $cond: [
                  { $gt: ['$totalValue', 0] },
                  { $multiply: [ '$manualDiscountAmount', { $divide: ['$items.price', '$totalValue'] }] },
                  0
              ]
          }
      }},
      { $group: {
          _id: '$staffId',
          serviceDiscount: { $sum: { $cond: [{ $eq: ['$isMakeup', false] }, '$distributedDiscount', 0] }},
          makeupDiscount: { $sum: { $cond: [{ $eq: ['$isMakeup', true] }, '$distributedDiscount', 0] }}
      }},
      { $project: {
          _id: 0,
          staffId: '$_id',
          totalManualServiceDiscount: '$serviceDiscount',
          totalManualMakeupDiscount: '$makeupDiscount'
      }}
    ];
    // --- END: MODIFIED DISCOUNT LOGIC ---

    const staffSales = await Invoice.aggregate(mainSalesPipeline);
    const manualDiscountsByStaff = await Invoice.aggregate(manualDiscountsPipeline);
    
    const salesMap = new Map(staffSales.map(s => [s.staffId.toString(), s]));

    // --- START: MODIFIED MERGE LOGIC ---
    for (const discount of manualDiscountsByStaff) {
      const staffId = discount.staffId.toString();
      if (salesMap.has(staffId)) {
        const staffData = salesMap.get(staffId)!;
        
        const serviceDiscountShare = discount.totalManualServiceDiscount || 0;
        const makeupDiscountShare = discount.totalManualMakeupDiscount || 0;
        const totalDiscountShare = serviceDiscountShare + makeupDiscountShare;

        // Apply deductions to both service and makeup sales
        staffData.service -= serviceDiscountShare;
        staffData.makeup -= makeupDiscountShare;

        // Update total discount and total sales
        staffData.totalDiscount += totalDiscountShare;
        staffData.totalSales -= totalDiscountShare;
      }
    }
    // --- END: MODIFIED MERGE LOGIC ---
    
    let combinedReportData = Array.from(salesMap.values());

    const reportData = combinedReportData.map(staff => {
        const dailyBreakdown: Record<string, DailyBreakdown> = {};
        if (staff.dailyBreakdownSource) {
            staff.dailyBreakdownSource.forEach((item: any) => {
                const itemDate = toTenantLocalDateString(new Date(item.date));
                if (!dailyBreakdown[itemDate]) {
                    dailyBreakdown[itemDate] = { service: [], product: [], giftCard: [], package: [], membership: [], makeup: [] };
                }
                const saleDetail = { name: item.name, quantity: item.quantity, price: item.price };
                
                if(item.type === 'service') dailyBreakdown[itemDate].service.push(saleDetail);
                else if(item.type === 'product') dailyBreakdown[itemDate].product.push(saleDetail);
                else if(item.type === 'gift_card') dailyBreakdown[itemDate].giftCard.push(saleDetail);
                else if(item.type === 'package') dailyBreakdown[itemDate].package.push(saleDetail);
                else if(item.type === 'makeup') dailyBreakdown[itemDate].makeup.push(saleDetail);
                else if(item.type === 'fee' && item.name.toLowerCase().includes('membership')) dailyBreakdown[itemDate].membership.push(saleDetail);
            });
            delete staff.dailyBreakdownSource;
        }
        
        return { ...staff, dailyBreakdown };
    }).sort((a,b) => b.totalSales - a.totalSales);
    
    return NextResponse.json({ success: true, data: reportData });

  } catch (error: any) {
    console.error("API Error fetching staff-wise sales report:", error);
    return NextResponse.json({ success: false, message: error.message || 'An internal server error occurred' }, { status: 500 });
  }
}