import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import { getTenantIdOrBail } from '@/lib/tenant';
import Invoice from '@/models/invoice';
import Staff from '@/models/staff';
import { decrypt } from '@/lib/crypto';

const safeDecrypt = (data: string): string => {
  if (!data) return 'N/A';
  if (data.length < 32 || !/^[0-9a-fA-F]+$/.test(data)) { return data; }
  try { return decrypt(data); } catch (e) {
    console.warn(`Decryption failed for a piece of data.`);
    return data;
  }
};

export async function GET(request: NextRequest) {
  const tenantId = getTenantIdOrBail(request);
  if (tenantId instanceof NextResponse) { return tenantId; }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const stylistId = searchParams.get('stylistId');

  if (!from || !to) {
    return NextResponse.json({ success: false, message: 'Start date and end date are required.' }, { status: 400 });
  }

  try {
    await dbConnect();

    const pipeline: mongoose.PipelineStage[] = [
      { $match: { tenantId: new mongoose.Types.ObjectId(tenantId), createdAt: { $gte: new Date(from), $lte: new Date(new Date(to).setUTCHours(23, 59, 59, 999)) } } },
      { $unwind: '$lineItems' },
      { $match: { 'lineItems.itemType': 'product' } },
      ...(stylistId && stylistId !== 'All' ? [{ $match: { 'lineItems.staffId': new mongoose.Types.ObjectId(stylistId) } }] : []),
      { $addFields: { "lineItems.itemIdObjectId": { $toObjectId: "$lineItems.itemId" } } },
      { $lookup: { from: 'customers', localField: 'customerId', foreignField: '_id', as: 'customerInfo' } },
      { $lookup: { from: 'staffs', localField: 'lineItems.staffId', foreignField: '_id', as: 'staffInfo' } },
      { $unwind: { path: '$customerInfo', preserveNullAndEmptyArrays: true } },
      { $unwind: { path: '$staffInfo', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'products', localField: 'lineItems.itemIdObjectId', foreignField: '_id', as: 'productItemInfo' } },
      { $unwind: { path: '$productItemInfo', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'productbrands', localField: 'productItemInfo.brand', foreignField: '_id', as: 'brandInfo' } },
      { $unwind: { path: '$brandInfo', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          date: '$createdAt',
          guestName: '$customerInfo.name',
          guestNumber: '$customerInfo.phoneNumber',
          staff: { $ifNull: ['$staffInfo.name', 'N/A'] },
          productName: {
            $ifNull: [
              {
                $cond: {
                  if: { $eq: ['$productItemInfo.unit', 'piece'] },
                  then: '$productItemInfo.name',
                  else: {
                    $concat: [
                      '$productItemInfo.name',
                      ' ',
                      { $toString: '$productItemInfo.quantityPerItem' },
                      '$productItemInfo.unit'
                    ]
                  }
                }
              },
              '$lineItems.name'
            ]
          },
          brandName: { $ifNull: ['$brandInfo.name', 'Uncategorized'] },
          qty: '$lineItems.quantity',
          discount: { $ifNull: ['$lineItems.membershipDiscount', 0] },
          total: '$lineItems.finalPrice',
        }
      },
      {
          $project: {
              date: 1, guestName: 1, guestNumber: 1, staff: 1, 
              product: '$productName', 
              brand: '$brandName', 
              qty: 1, unitPrice: { $divide: [ '$total', '$qty' ] },
              discount: 1, total: 1,
          }
      },
      { $sort: { date: 1 } }
    ];

    const productReportData = await Invoice.aggregate(pipeline);

    const decryptedReport = productReportData.map(item => ({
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
        filters: { stylists: stylists.map(s => ({ id: s._id.toString(), name: s.name })) }
      }
    });

  } catch (error: any) {
    console.error('[API ERROR] GET /api/reports/products:', error);
    return NextResponse.json({ success: false, message: 'Server error fetching product report.', error: error.message }, { status: 500 });
  }
}