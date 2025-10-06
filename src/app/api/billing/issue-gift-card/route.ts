// In: src/app/api/billing/issue-gift-card/route.ts
// Replace the entire content of the file with this code.

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/dbConnect';
import Invoice from '@/models/invoice';          // <-- IMPORT THE INVOICE MODEL
import { GiftCard } from '@/models/GiftCard';
import { GiftCardTemplate } from '@/models/GiftCardTemplate';
import Customer from '@/models/customermodel';
import { customAlphabet } from 'nanoid';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const nanoid = customAlphabet(alphabet, 10);

function generateUniqueCode() {
    return nanoid();
}

export async function POST(req: NextRequest) {
    // Start a session for a transaction
    const dbSession = await dbConnect().then(mongoose => mongoose.startSession());
    dbSession.startTransaction();

    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.tenantId || !session?.user?.id) {
            await dbSession.abortTransaction();
            dbSession.endSession();
            return NextResponse.json({ message: 'Not authenticated' }, { status: 401 });
        }
        
        const { tenantId, id: loggedInUserId } = session.user;

        const { templateId, customerId, invoiceId, staffId } = await req.json();

        if (!templateId || !customerId || !invoiceId) {
            await dbSession.abortTransaction();
            dbSession.endSession();
            return NextResponse.json({ message: 'Template ID, Customer ID, and Invoice ID are required.' }, { status: 400 });
        }

        const template = await GiftCardTemplate.findById(templateId).session(dbSession);
        if (!template || template.tenantId.toString() !== tenantId) {
            await dbSession.abortTransaction();
            dbSession.endSession();
            return NextResponse.json({ message: 'Gift Card Template not found.' }, { status: 404 });
        }

        const customer = await Customer.findById(customerId).session(dbSession);
        if (!customer || customer.tenantId.toString() !== tenantId) {
            await dbSession.abortTransaction();
            dbSession.endSession();
            return NextResponse.json({ message: 'Customer not found.' }, { status: 404 });
        }

        // === STEP 1: CREATE THE NEW GIFT CARD DOCUMENT ===
        const issueDate = new Date();
        const expiryDate = new Date();
        expiryDate.setDate(issueDate.getDate() + template.validityInDays);
        const issuerId = staffId || loggedInUserId;

        // Use your model's field names: giftCardTemplateId, issuedByStaffId, etc.
        const newGiftCard = new GiftCard({
            uniqueCode: generateUniqueCode(),
            giftCardTemplateId: template._id,
            customerId: customer._id,
            initialBalance: template.amount,
            currentBalance: template.amount,
            issueDate,
            expiryDate,
            status: 'active',
            tenantId,
            issuedByStaffId: issuerId,
            purchaseInvoiceId: invoiceId,
        });

        await newGiftCard.save({ session: dbSession });

        // === STEP 2: UPDATE THE INVOICE DOCUMENT TO CREATE THE LINK ===
        // This is the new, critical part that makes the cascading delete possible.
        const updateResult = await Invoice.updateOne(
            { _id: invoiceId, tenantId },
            { 
                // Set the `createdDocumentId` on the specific line item
                $set: { "lineItems.$[elem].createdDocumentId": newGiftCard._id }
            },
            {
                // This `arrayFilters` tells MongoDB *which* line item to update
                arrayFilters: [
                    { 
                        "elem.itemType": "gift_card",
                        "elem.itemId": templateId,
                        // This ensures we only update a line item once, preventing errors
                        "elem.createdDocumentId": { $exists: false } 
                    }
                ],
                session: dbSession // <-- Perform this update within the transaction
            }
        );
        
        // Optional: Check if the update was successful
        if (updateResult.modifiedCount === 0) {
            // This could happen if the API is called twice for the same item.
            // We can treat it as a non-fatal warning.
            console.warn(`Invoice ${invoiceId} was not updated. The line item may have already been processed or was not found.`);
        }

        // If everything succeeded, commit the transaction
        await dbSession.commitTransaction();

        return NextResponse.json(newGiftCard, { status: 201 });

    } catch (error) {
        // If any step fails, abort the entire transaction
        await dbSession.abortTransaction();
        console.error("Error issuing gift card (transaction aborted):", error);
        return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
    } finally {
        // Always end the session
        dbSession.endSession();
    }
}