import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import { getTenantIdOrBail } from '@/lib/tenant';
import Invoice from '@/models/invoice';
import Staff from '@/models/staff';
import { decrypt } from '@/lib/crypto';

const safeDecrypt = (data: string): string => {
  if (!data) return 'N/A';
  if (data.length < 32 || !/^[0-9a-fA-F]+$/.test(data)) {
    return data;
  }
  try {
    return decrypt(data);
  } catch (e) {
    console.warn(`Decryption failed for a piece of data. Returning it as is.`);
    return data;
  }
};

export async function GET(request: NextRequest) {
  const tenantId = getTenantIdOrBail(request);
  if (tenantId instanceof NextResponse) {
    return tenantId;
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const stylistId = searchParams.get('stylistId');

  if (!from || !to) {
    return NextResponse.json({ success: false, message: 'Start date ("from") and end date ("to") are required.' }, { status: 400 });
  }

  try {
    await dbConnect();

    const pipeline: mongoose.PipelineStage[] = [
      {
        $match: {
          tenantId: new mongoose.Types.ObjectId(tenantId),
          createdAt: {
            $gte: new Date(from),
            $lte: new Date(new Date(to).setUTCHours(23, 59, 59, 999)),
          },
        }
      },
      {
        $addFields: {
          totalServiceValue: {
            $sum: {
              $map: {
                input: { $filter: { input: '$lineItems', as: 'item', cond: { $eq: ['$$item.itemType', 'service'] } } },
                as: 'serviceItem',
                in: '$$serviceItem.finalPrice'
              }
            }
          }
        }
      },
      { $unwind: '$lineItems' },
      { $match: { 'lineItems.itemType': 'service' } },
      ...(stylistId && stylistId !== 'All'
        ? [{ $match: { 'lineItems.staffId': new mongoose.Types.ObjectId(stylistId) } }]
        : []),
      {
        $addFields: { "lineItems.itemIdObjectId": { $toObjectId: "$lineItems.itemId" } }
      },
      
      { $lookup: { from: 'customers', localField: 'customerId', foreignField: '_id', as: 'customerInfo' } },
      { 
        $lookup: { 
          from: 'staffs', 
          localField: 'lineItems.staffId', 
          foreignField: '_id',
          as: 'staffInfo' 
        } 
      },
      { $lookup: { from: 'serviceitems', localField: 'lineItems.itemIdObjectId', foreignField: '_id', as: 'serviceItemInfo' } },
      { $unwind: { path: '$customerInfo', preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$staffInfo', preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$serviceItemInfo', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'servicesubcategories', localField: 'serviceItemInfo.subCategory', foreignField: '_id', as: 'subCategoryInfo' } },
      { $unwind: { path: '$subCategoryInfo', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'servicecategories', localField: 'subCategoryInfo.mainCategory', foreignField: '_id', as: 'mainCategoryInfo' } },
      { $unwind: { path: '$mainCategoryInfo', preserveNullAndEmptyArrays: true } },

      {
        $project: {
          _id: 0,
          date: '$createdAt',
          guestName: '$customerInfo.name',
          guestNumber: '$customerInfo.phoneNumber',
          staff: { $ifNull: ['$staffInfo.name', '$lineItems.staffName', 'N/A'] },
          service: '$lineItems.name',
          category: { $ifNull: ['$mainCategoryInfo.name', 'Uncategorized'] },
          qty: '$lineItems.quantity',
          proportionalManualDiscount: {
            $cond: {
              if: { $gt: ['$totalServiceValue', 0] },
              then: { $multiply: [{ $divide: ['$lineItems.finalPrice', '$totalServiceValue'] }, '$manualDiscount.appliedAmount'] },
              else: 0
            }
          },
          membershipDiscount: { $ifNull: ['$lineItems.membershipDiscount', 0] },
          itemFinalPrice: '$lineItems.finalPrice',
        }
      },
      {
          $project: {
              date: 1, guestName: 1, guestNumber: 1, staff: 1, service: 1, category: 1, qty: 1,
              unitPrice: { 
                $divide: [
                  { $subtract: ['$itemFinalPrice', '$proportionalManualDiscount'] },
                  '$qty'
                ]
              },
              discount: { $add: ['$membershipDiscount', '$proportionalManualDiscount'] },
              total: { $subtract: ['$itemFinalPrice', '$proportionalManualDiscount'] },
          }
      },
      { $sort: { date: 1 } }
    ];

    const serviceReportData = await Invoice.aggregate(pipeline);

    const decryptedReport = serviceReportData.map(item => ({
      ...item,
      guestName: safeDecrypt(item.guestName),
      guestNumber: safeDecrypt(item.guestNumber),
    }));

    // --- FIX: Changed `isActive: true` to `status: 'active'` ---
    const stylists = await Staff.find({ tenantId, status: 'active' }, 'name').sort({ name: 1 }).lean();

    return NextResponse.json({
      success: true,
      data: {
        report: decryptedReport,
        filters: {
          stylists: stylists.map(s => ({ id: s._id.toString(), name: s.name })),
        }
      }
    });

  } catch (error: any) {
    console.error('[API ERROR] GET /api/reports/services:', error);
    return NextResponse.json(
      { success: false, message: 'A server error occurred while fetching the service report.', error: error.message },
      { status: 500 }
    );
  }
}