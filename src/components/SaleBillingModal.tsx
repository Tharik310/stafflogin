'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { toast } from 'react-toastify';
import { useSession } from 'next-auth/react';
import Select from 'react-select'; // For a better searchable dropdown
import { useDebounce } from '@/hooks/useDebounce';

// --- Import your existing reusable components ---
import ItemSearch from '@/app/(main)/appointment/components/billing/ItemSearch';
import BillItemsTable from '@/app/(main)/appointment/components/billing/BillItemsTable';
import PaymentSection from '@/app/(main)/appointment/components/billing/PaymentSection';
import BillingTotals from '@/app/(main)/appointment/components/billing/BillingTotals';

// --- Import your existing types ---
import { 
  BillLineItem, 
  StaffMember, 
  SearchableItem 
} from '@/app/(main)/appointment/components/billing/billing.types';

// --- Local types for this specific modal ---
type Customer = { 
  _id: string; 
  name: string; 
  phoneNumber: string; 
  isMembership: boolean; 
};
type PaymentDetails = { cash: number; card: number; upi: number; other: number };

interface SaleBillingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// --- The Main Component ---
export default function SaleBillingModal({ isOpen, onClose }: SaleBillingModalProps) {
  const { data: session } = useSession();
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  // --- Core State Management for the Direct Sale ---
  const [lineItems, setLineItems] = useState<BillLineItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({ cash: 0, card: 0, upi: 0, other: 0 });

  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const debouncedItemSearch = useDebounce(itemSearchQuery, 300);
  
  const [customerSearchInput, setCustomerSearchInput] = useState('');
  const debouncedCustomerSearch = useDebounce(customerSearchInput, 400);

  // --- State for Data Fetching ---
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [itemSearchResults, setItemSearchResults] = useState<SearchableItem[]>([]);
  const [isSearchingItems, setIsSearchingItems] = useState(false);
  const [customerOptions, setCustomerOptions] = useState<{ value: string; label: string; customer: Customer }[]>([]);
  const [isSearchingCustomers, setIsSearchingCustomers] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Data Fetching Logic using useEffect ---
  useEffect(() => {
    if (isOpen) {
      const fetchStaff = async () => {
        setIsLoadingStaff(true);
        try {
          const res = await fetch('/api/staff?action=listForBilling');
          if (!res.ok) throw new Error('Failed to fetch staff');
          const data = await res.json();
          setStaffList(data.staff || data);
        } catch (error) {
          console.error(error);
          toast.error("Could not load staff list.");
        } finally {
          setIsLoadingStaff(false);
        }
      };
      fetchStaff();
    }
  }, [isOpen]);

  useEffect(() => {
    if (debouncedItemSearch.length < 2 || !selectedCustomer) { setItemSearchResults([]); return; }
    const searchItems = async () => {
      setIsSearchingItems(true);
      try {
        const res = await fetch(`/api/billing/search-items?query=${debouncedItemSearch}`);
        if (!res.ok) throw new Error('Item search failed');
        const result = await res.json();
        setItemSearchResults(result.items || []);
      } catch (error) {
        console.error(error);
        setItemSearchResults([]);
      } finally {
        setIsSearchingItems(false);
      }
    };
    searchItems();
  }, [debouncedItemSearch, selectedCustomer]);
  
  useEffect(() => {
    if (debouncedCustomerSearch.length < 2) { setCustomerOptions([]); return; }
    const searchCustomers = async () => {
      setIsSearchingCustomers(true);
      try {
        const res = await fetch(`/api/customer/search?query=${debouncedCustomerSearch}`);
        if (!res.ok) throw new Error('Customer search failed');
        const customers: Customer[] = await res.json();
        const options = customers.map(c => ({
            value: c._id,
            label: `${c.name} - ${c.phoneNumber}`,
            customer: c,
        }));
        setCustomerOptions(options);
      } catch (error) {
        console.error(error);
        setCustomerOptions([]);
      } finally {
        setIsSearchingCustomers(false);
      }
    };
    searchCustomers();
  }, [debouncedCustomerSearch]);

  // --- Memoized Calculations for Totals ---
  const totals = useMemo(() => {
    let serviceTotal = 0, productTotal = 0, packageTotal = 0, membershipSavings = 0;
    lineItems.forEach(item => {
        const itemTotal = (selectedCustomer?.isMembership && item.itemType === 'service' && typeof item.membershipRate === 'number' ? item.membershipRate : item.unitPrice) * item.quantity;
        if (item.itemType === 'service') serviceTotal += itemTotal;
        else if (item.itemType === 'product') productTotal += itemTotal;
        else if (item.itemType === 'package') packageTotal += itemTotal;
    });
    const subtotalBeforeDiscount = lineItems.reduce((acc, item) => acc + (item.unitPrice * item.quantity), 0);
    membershipSavings = subtotalBeforeDiscount - (serviceTotal + productTotal + packageTotal);
    const trueGrandTotal = serviceTotal + productTotal + packageTotal;
    const totalNewPaid = Object.values(paymentDetails).reduce((sum, val) => sum + val, 0);
    const balance = trueGrandTotal - totalNewPaid;
    const changeDue = balance < 0 ? Math.abs(balance) : 0;
    return {
      subtotalBeforeDiscount, membershipSavings, calculatedDiscount: 0, trueGrandTotal, displayTotal: trueGrandTotal,
      totalNewPaid, balance, changeDue, refundDue: 0, serviceTotal, productTotal,
    };
  }, [lineItems, paymentDetails, selectedCustomer]);

  // --- Handlers ---
  const handleAddItem = (item: SearchableItem | any) => {
    setLineItems(prevItems => {
      const finalPrice = selectedCustomer?.isMembership && item.type === 'service' && typeof item.membershipRate === 'number'
        ? item.membershipRate
        : item.price;
      const newItem: BillLineItem = {
        id: `${item.type}-${item.id}-${Date.now()}`, itemId: item.id, itemType: item.type, name: item.name, quantity: 1,
        unitPrice: item.price, finalPrice, staffId: '', isRemovable: true, isRedemption: false,
        ...(item.type === 'service' && { membershipRate: item.membershipRate }),
      };
      return [...prevItems, newItem];
    });
    setItemSearchQuery('');
  };
  const handleRemoveItem = (id: string) => setLineItems(items => items.filter(item => item.id !== id));
  const handleQuantityChange = (id: string, newQuantity: number) => {
    setLineItems(items => items.map(item => {
      if (item.id === id) {
        const unitPriceForCalc = selectedCustomer?.isMembership && item.itemType === 'service' && typeof item.membershipRate === 'number'
          ? item.membershipRate : item.unitPrice;
        return { ...item, quantity: newQuantity, finalPrice: unitPriceForCalc * newQuantity };
      }
      return item;
    }));
  };
  const handleStaffChange = (id: string, newStaffId: string) => setLineItems(items => items.map(item => item.id === id ? { ...item, staffId: newStaffId } : item));
  const handlePaymentChange = (method: keyof PaymentDetails, amount: string) => setPaymentDetails(prev => ({ ...prev, [method]: parseFloat(amount) || 0 }));
  const handleClose = useCallback(() => {
    setLineItems([]); setSelectedCustomer(null); setPaymentDetails({ cash: 0, card: 0, upi: 0, other: 0 });
    setItemSearchQuery(''); setCustomerSearchInput(''); onClose();
  }, [onClose]);
  useEffect(() => { setLineItems([]); }, [selectedCustomer]);
  
  const handleCompleteSale = async () => {
    if (!selectedCustomer) { return toast.error("A customer must be selected."); }
    if (lineItems.length === 0) { return toast.error("The bill is empty."); }
    if (lineItems.some(item => !item.staffId && item.itemType !== 'package' && item.itemType !== 'gift_card')) { return toast.error("Please assign a staff member to every service and product."); }
    if (totals.balance > 0.01) { return toast.warn("Full payment has not been received."); }
    
    setIsSubmitting(true);
    try {
      const payload = {
        customerId: selectedCustomer._id,
        lineItems: lineItems.map(({ id, isRemovable, isRedemption, finalPrice, ...rest }) => ({ ...rest, finalPrice: (rest.itemType === 'service' && selectedCustomer.isMembership && typeof rest.membershipRate === 'number' ? rest.membershipRate : rest.unitPrice) * rest.quantity })),
        paymentDetails, grandTotal: totals.trueGrandTotal, subtotal: totals.subtotalBeforeDiscount, membershipDiscount: totals.membershipSavings,
        serviceTotal: totals.serviceTotal, productTotal: totals.productTotal,
      };
      
      const res = await fetch('/api/direct-sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': session?.user?.tenantId || '' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Sale creation failed.');
      toast.success('Direct sale recorded successfully!');
      handleClose();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-start z-50 p-4 pt-10">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <header className="flex justify-between items-center p-5 border-b sticky top-0 bg-white z-10">
          <h2 className="text-xl font-bold text-gray-800">New Direct Sale</h2>
          <button onClick={handleClose} className="text-gray-500 hover:text-gray-800 text-2xl">&times;</button>
        </header>
        <main className="p-5 overflow-y-auto space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select Customer</label>
            <Select
              placeholder="Search by name or phone number..."
              options={customerOptions}
              onInputChange={(value) => setCustomerSearchInput(value)}
              onChange={(option) => setSelectedCustomer(option?.customer || null)}
              isLoading={isSearchingCustomers}
              isClearable
              noOptionsMessage={() => customerSearchInput.length < 2 ? "Type at least 2 characters to search..." : "No customers found."}
            />
          </div>
          {selectedCustomer && (
            <>
              <ItemSearch
                searchQuery={itemSearchQuery}
                onSearchQueryChange={setItemSearchQuery}
                searchResults={itemSearchResults}
                isSearching={isSearchingItems}
                onAddItem={handleAddItem}
                searchInputRef={searchInputRef}
                customerIsMember={selectedCustomer.isMembership}
              />
              <BillItemsTable
                items={lineItems}
                customerIsMember={selectedCustomer.isMembership}
                availableStaff={staffList}
                isLoadingStaff={isLoadingStaff}
                onRemove={handleRemoveItem}
                onQuantityChange={handleQuantityChange}
                onStaffChange={handleStaffChange}
              />
              {lineItems.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-t pt-6">
                  <BillingTotals
                    totals={totals}
                    isCorrectionMode={false}
                    originalAmountPaid={0}
                    appliedGiftCard={null}
                    onRemoveGiftCard={() => {}}
                  />
                  <PaymentSection
                    newPaymentDetails={paymentDetails}
                    onPaymentChange={handlePaymentChange}
                    totals={totals}
                    isCorrectionMode={false}
                    onApplyGiftCardClick={() => toast.info("Gift card feature can be added here.")}
                    isGiftCardApplied={false}
                  />
                </div>
              )}
            </>
          )}
        </main>
        <footer className="flex justify-end items-center p-5 border-t bg-gray-50 rounded-b-lg sticky bottom-0">
          <button onClick={handleClose} className="px-5 py-2 rounded-md bg-gray-200 text-gray-800 hover:bg-gray-300 font-semibold">Cancel</button>
          <button
            onClick={handleCompleteSale}
            disabled={!selectedCustomer || isSubmitting || lineItems.length === 0}
            className="ml-3 px-5 py-2 rounded-md bg-green-600 text-white font-semibold hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Processing...' : `Complete Sale (₹${totals.displayTotal.toFixed(2)})`}
          </button>
        </footer>
      </div>
    </div>
  );
}