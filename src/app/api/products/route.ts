import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Product from '@/models/Product';
import { getTenantIdOrBail } from '@/lib/tenant';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { hasPermission, PERMISSIONS } from '@/lib/permissions';
import mongoose from 'mongoose'

export async function GET(req: NextRequest) {
  try {
    const tenantId = getTenantIdOrBail(req);
    if (tenantId instanceof NextResponse) {
      return tenantId;
    }

    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
       return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const { searchParams } = new URL(req.url);
    
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '10', 10);
    const skip = (page - 1) * limit;

    const search = searchParams.get('search') || '';
    const subCategoryId = searchParams.get('subCategoryId');
    const sku = searchParams.get('sku'); // <--- ADD THIS LINE to get the sku parameter

    const query: any = { tenantId };

    // ▼▼▼ START OF THE FIX ▼▼▼
    // Prioritize an exact SKU search if the 'sku' parameter is provided
    if (sku) {
      // Use a case-insensitive regex for an exact match (^ means start, $ means end)
      query.sku = new RegExp(`^${sku}$`, 'i');
    } 
    // Otherwise, use the general search functionality if 'search' is provided
    else if (search) {
      const searchRegex = new RegExp(search, 'i');
      query.$or = [
        { name: searchRegex },
        { sku: searchRegex },
      ];
    }
    // ▲▲▲ END OF THE FIX ▲▲▲

    if (subCategoryId) {
      query.subCategory = new mongoose.Types.ObjectId(subCategoryId);
    }

    const [data, totalItems] = await Promise.all([
      Product.find(query)
        .populate('brand', 'name')
        .populate('subCategory', 'name')
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit),
      Product.countDocuments(query)
    ]);

    const totalPages = Math.ceil(totalItems / limit);

    // This part is correct now that we fixed the frontend in the previous step
    return NextResponse.json({
      success: true,
      products: data,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems,
        limit,
      },
    });

  } catch (error: any) {
    console.error('Error fetching products:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
export async function POST(req: NextRequest) {
  // 1. Get Tenant ID (no change)
  const tenantId = getTenantIdOrBail(req);
  if (tenantId instanceof NextResponse) return tenantId;

  // 2. Check permissions (no change)
  const session = await getServerSession(authOptions);
    if (!session || !session.user) {
       return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

  await connectToDatabase();
  try {
    const body = await req.json();
    const { sku } = body; // Destructure for the check

    // Add validation for required fields
    if (!sku || !body.name || !body.brand || !body.subCategory) {
        return NextResponse.json({ success: false, error: 'SKU, name, brand, and sub-category are required.' }, { status: 400 });
    }

    // --- START OF REFINEMENT ---
    // 3. Explicitly check if the SKU already exists for this tenant.
    const existingProduct = await Product.findOne({ sku, tenantId });
    if (existingProduct) {
      return NextResponse.json({
        success: false,
        error: `A product with the SKU '${sku}' already exists in this salon.`
      }, { status: 409 });
    }
    // --- END OF REFINEMENT ---

    // 4. Enforce the tenantId and create the new document.
    const productData = { ...body, tenantId, createdBy: session.user.id };
    const product = await Product.create(productData);

    return NextResponse.json({ success: true, data: product }, { status: 201 });

  } catch (error: any) {
    // 5. Keep the unique constraint handler as a final defense against race conditions.
    if (error.code === 11000) {
      return NextResponse.json({
        success: false,
        error: 'A product with this SKU already exists for this tenant.'
      }, { status: 409 });
    }
    if (error.name === 'ValidationError') {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    
    console.error("API PRODUCT CREATION ERROR:", error);
    return NextResponse.json({ success: false, error: 'Server Error' }, { status: 500 });
  }
}