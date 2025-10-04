// src/app/(main)/appointment/components/BillViewerModal.tsx

'use client';

import React from 'react';
import { XMarkIcon, PrinterIcon } from '@heroicons/react/24/outline';
import Receipt from '@/components/Receipt'; // Adjust path if necessary
import { FinalizedInvoice } from '@/app/(main)/appointment/components/billing/billing.types'; // Adjust path if necessary

interface BusinessDetails {
  name: string;
  address: string;
  phone: string;
  gstin?: string;
}

interface BillViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceData: FinalizedInvoice | null;
  businessDetails: BusinessDetails | null;
}

const BillViewerModal: React.FC<BillViewerModalProps> = ({ isOpen, onClose, invoiceData, businessDetails }) => {
  if (!isOpen || !invoiceData) return null;

  // --- CHANGE #1: The handlePrint function is no longer needed, so it has been removed. ---

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-lg font-semibold">Bill Details ({invoiceData.invoiceNumber})</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-200">
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        {/* --- CHANGE #2: Added 'flex justify-center' to center the receipt horizontally --- */}
        <div className="flex-grow overflow-y-auto p-2 sm:p-4 flex justify-center">
          <div id="bill-to-print">
            <Receipt invoiceData={invoiceData} businessDetails={businessDetails} />
          </div>
        </div>

        {/* --- CHANGE #3: The entire modal footer with the buttons has been removed. --- */}
        
      </div>
    </div>
  );
};

export default BillViewerModal;