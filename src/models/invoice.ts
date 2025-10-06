// In src/models/invoice.ts
// Replace the entire content of your file with this version.

import mongoose, { Schema, model, models, Document } from 'mongoose';
import Counter from './Counter';
import  CustomerPackage  from './CustomerPackage';
import { GiftCard } from './GiftCard';
import CustomerPackageLog  from './CustomerPackageLog';
import { GiftCardLog } from './GiftCardLog';            // <-- IMPORT for middleware

// --- INTERFACES ---
interface ILineItem {
  tenantId: mongoose.Schema.Types.ObjectId;
  itemType: 'service' | 'product' | 'fee' | 'gift_card' | 'package';
  itemId?: string; 
  name: string;
  quantity: number;
  unitPrice: number;
  membershipRate?: number;
  finalPrice: number;
  membershipDiscount?: number;
  staffId?: mongoose.Schema.Types.ObjectId;
  staffName?: string;
  // --- CHANGE #1: ADD THE NEW FIELD TO THE INTERFACE ---
  createdDocumentId?: mongoose.Schema.Types.ObjectId; 
}

export interface IInvoice extends Document {
  tenantId: mongoose.Schema.Types.ObjectId;
  invoiceNumber: string;
  appointmentId?: mongoose.Schema.Types.ObjectId | null;
  customerId: mongoose.Schema.Types.ObjectId;
  stylistId?: mongoose.Schema.Types.ObjectId;
  billingStaffId?: mongoose.Schema.Types.ObjectId;
  lineItems: ILineItem[];
  // ... rest of the interface fields
  serviceTotal: number;
  productTotal: number;
  subtotal: number;
  membershipDiscount: number;
  manualDiscount: {
    type: 'fixed' | 'percentage' | null;
    value: number;
    appliedAmount: number;
  };
  grandTotal: number;
  paymentDetails: {
    cash: number;
    card: number;
    upi: number;
    other: number;
  };
  giftCardPayment?: {
    cardId: mongoose.Schema.Types.ObjectId;
    amount: number;
  };
  paymentStatus: 'Paid' | 'Pending' | 'Refunded';
  notes?: string;
  customerWasMember: boolean;
  membershipGrantedDuringBilling: boolean;
  isImported?: boolean;
}

// --- SUB-SCHEMA for each item in the invoice ---
const lineItemSchema = new Schema<ILineItem>({
  tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
  itemType: { type: String, enum: ['service', 'product', 'fee', 'gift_card', 'package'], required: true },
  itemId: { 
    type: String,
    required: function(this: any) { const parent = this.parent(); return !parent.isImported; }
  },
  name: { type: String, required: true },
  quantity: { type: Number, required: true, default: 1 },
  unitPrice: { type: Number, required: true },
  membershipRate: { type: Number, sparse: true }, 
  finalPrice: { type: Number, required: true },
  membershipDiscount: { type: Number, default: 0 },
  staffId: { 
    type: Schema.Types.ObjectId, 
    ref: 'User',
    required: function(this: any) { const parent = this.parent(); return !parent.isImported; }
  },
  staffName: { type: String },

  // --- CHANGE #2: ADD THE NEW FIELD TO THE SCHEMA ---
  // This field stores the ID of the actual CustomerPackage or GiftCard document that was created.
  createdDocumentId: { type: Schema.Types.ObjectId, sparse: true },

}, { _id: false });


// --- MAIN SCHEMA for the entire invoice ---
const invoiceSchema = new Schema<IInvoice>({
  // ... all your existing invoice schema fields are correct ...
  tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  invoiceNumber: { type: String }, 
  appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', required: false, index: true },
  customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  stylistId: { 
    type: Schema.Types.ObjectId, 
    ref: 'Staff', 
    required: function(this: IInvoice) { return !this.isImported; }
  },
  billingStaffId: { 
    type: Schema.Types.ObjectId, 
    ref: 'User', 
    required: function(this: IInvoice) { return !this.isImported; }
  },
  lineItems: [lineItemSchema],
  serviceTotal: { type: Number, required: true, default: 0 },
  productTotal: { type: Number, required: true, default: 0 },
  subtotal: { type: Number, required: true },
  membershipDiscount: { type: Number, default: 0 },
  manualDiscount: { 
    type: { type: String, enum: ['fixed', 'percentage', null], default: null }, 
    value: { type: Number, default: 0 }, 
    appliedAmount: { type: Number, default: 0 } 
  },
  grandTotal: { type: Number, required: true },
  paymentDetails: { 
    cash: { type: Number, default: 0, min: 0 }, 
    card: { type: Number, default: 0, min: 0 }, 
    upi: { type: Number, default: 0, min: 0 }, 
    other: { type: Number, default: 0, min: 0 } 
  },
  giftCardPayment: {
    cardId: { type: Schema.Types.ObjectId, ref: 'GiftCard' },
    amount: { type: Number },
  },
  paymentStatus: { type: String, enum: ['Paid', 'Pending', 'Refunded'], default: 'Paid' },
  notes: { type: String, trim: true },
  customerWasMember: { type: Boolean, default: false },
  membershipGrantedDuringBilling: { type: Boolean, default: false },
  isImported: { type: Boolean, default: false },
}, { timestamps: true });


invoiceSchema.index({ tenantId: 1, invoiceNumber: 1 }, { unique: true, sparse: true });

invoiceSchema.pre('save', async function(this: IInvoice, next) {
    if (this.isNew && !this.invoiceNumber) {
        const counterId = `invoice_counter_${this.tenantId.toString()}`;
        const counter = await Counter.findByIdAndUpdate(
            counterId,
            { $inc: { seq: 1 } },
            { new: true, upsert: true }
        );
        this.invoiceNumber = `INV-${String(counter.seq).padStart(6, '0')}`;
    }
    next();
});

// --- CHANGE #3: ADD THIS ENTIRE MIDDLEWARE BLOCK ---
// This code runs automatically BEFORE an invoice is deleted.
invoiceSchema.pre('deleteOne', { document: false, query: true }, async function(next) {
  try {
    const CustomerPackage = mongoose.model('CustomerPackage');
    const GiftCard = mongoose.model('GiftCard');
    const CustomerPackageLog = mongoose.model('CustomerPackageLog');
    const GiftCardLog = mongoose.model('GiftCardLog');

    const invoiceToDelete = await this.model.findOne(this.getFilter());
    if (!invoiceToDelete) return next();
    
    // =======================================================================
    // === THIS IS THE FIX: Access the session via `this.options.session` ===
    const session = this.getOptions().session;
    // =======================================================================

    // Logic 1: Delete Packages/Gift Cards SOLD on this invoice
    if (invoiceToDelete.lineItems && invoiceToDelete.lineItems.length > 0) {
      for (const item of invoiceToDelete.lineItems) {
        if (item.itemType === 'package' && item.createdDocumentId) {
          await CustomerPackage.deleteOne({ _id: item.createdDocumentId }).session(session);
        }
        if (item.itemType === 'gift_card' && item.createdDocumentId) {
          await GiftCard.deleteOne({ _id: item.createdDocumentId }).session(session);
        }
      }
    }

    // Logic 2: Reverse Gift Card PAYMENTS made on this invoice
    if (invoiceToDelete.giftCardPayment?.cardId) {
      await GiftCard.updateOne(
        { _id: invoiceToDelete.giftCardPayment.cardId },
        { $inc: { balance: invoiceToDelete.giftCardPayment.amount } },
        { session }
      );
      await GiftCardLog.deleteMany({ invoiceId: invoiceToDelete._id }, { session });
    }

    // Logic 3: Reverse Package REDEMPTIONS
    const packageLogs = await CustomerPackageLog.find({ invoiceId: invoiceToDelete._id }).session(session);
    for (const log of packageLogs) {
      await CustomerPackage.updateOne(
        { _id: log.customerPackageId },
        { $inc: { "remainingItems.$[item].remainingQuantity": log.quantityRedeemed } },
        { 
          arrayFilters: [{ "item.itemId": log.redeemedItemId }],
          session
        }
      );
    }
    if (packageLogs.length > 0) {
      await CustomerPackageLog.deleteMany({ invoiceId: invoiceToDelete._id }, { session });
    }

    next();
  } catch (error: any) {
    console.error("Error in Invoice pre-deleteOne hook:", error);
    next(error);
  }
});


const Invoice = models.Invoice || model<IInvoice>('Invoice', invoiceSchema);
export default Invoice;