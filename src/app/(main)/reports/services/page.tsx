'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { FaFileExcel, FaFilePdf } from 'react-icons/fa';
import { Loader2 } from 'lucide-react';

// --- ADDED: Import permission helpers ---
import { hasPermission, PERMISSIONS } from '../../../../lib/permissions'; // Adjust the import path as needed

// --- Type Definitions ---
interface IStylist { id: string; name: string; }
interface IServiceReportItem {
  date: string; guestName: string; guestNumber: string; staff: string;
  service: string; category: string;
  qty: number; unitPrice: number; discount: number; total: number;
}

const formatDateForInput = (date: Date): string => {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// These functions are no longer used for the default state but are kept in case you need them later.
const getFirstDayOfCurrentMonth = () => new Date(new Date().getFullYear(), new Date().getMonth(), 1);
const getLastDayOfCurrentMonth = () => new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);

const ServiceReportPage = () => {
  const { data: session, status: sessionStatus } = useSession();
  
  const userPermissions = useMemo(() => session?.user?.role?.permissions || [], [session]);

  const [reportData, setReportData] = useState<IServiceReportItem[]>([]);
  const [stylists, setStylists] = useState<IStylist[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // ✨ --- THIS IS THE ONLY CHANGE --- ✨
  // The default date range is now set to today's date.
  const [filters, setFilters] = useState({
    stylist: 'All',
    from: formatDateForInput(new Date()),
    to: formatDateForInput(new Date()),
  });

  const fetchReportData = useCallback(async (tenantId: string) => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ from: filters.from, to: filters.to, stylistId: filters.stylist });

    try {
      const response = await fetch(`/api/reports/services?${params.toString()}`, {
        method: 'GET',
        headers: { 'x-tenant-id': tenantId },
      });
      if (!response.ok) throw new Error('Failed to fetch report data.');
      const result = await response.json();
      setReportData(result.data.report || []);
      setStylists(result.data.filters.stylists || []);
    } catch (err: any) {
      setError(err.message);
      setReportData([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    if (sessionStatus === 'authenticated' && session?.user?.tenantId) {
      fetchReportData(session.user.tenantId);
    } else if (sessionStatus === 'unauthenticated') {
      setError("You are not logged in.");
      setLoading(false);
    }
  }, [sessionStatus, session, fetchReportData]);

  const handleShowReport = () => {
    if (session?.user?.tenantId) {
      fetchReportData(session.user.tenantId);
    } else {
      setError("Your session is invalid. Please log in again.");
    }
  };

  const handleDownloadExcel = () => {
    const dataToExport = reportData.map(item => ({
      'Date': new Date(item.date).toLocaleDateString(), 'Guest Name': item.guestName, 'Guest Number': item.guestNumber,
      'Staff': item.staff, 'Service': item.service, 'Category': item.category,
      'Qty': item.qty, 'Unit Price': item.unitPrice.toFixed(2), 'Discount': item.discount.toFixed(2), 'Total': item.total.toFixed(2),
    }));
    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Service Report');
    XLSX.writeFile(workbook, `Service_Report_${filters.from}_to_${filters.to}.xlsx`);
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    doc.text('Service Report', 14, 16);
    doc.setFontSize(10);
    doc.text(`Date Range: ${filters.from} to ${filters.to}`, 14, 22);
    autoTable(doc, {
      startY: 28,
      head: [['Date', 'Guest Name', 'Staff', 'Service', 'Category', 'Qty', 'Unit Price', 'Discount', 'Total']],
      body: reportData.map(item => [
        new Date(item.date).toLocaleDateString(), item.guestName, item.staff, item.service, item.category,
        item.qty, item.unitPrice.toFixed(2), item.discount.toFixed(2), item.total.toFixed(2),
      ]),
      styles: { fontSize: 8 }, headStyles: { fillColor: [22, 160, 133] },
    });
    doc.save(`Service_Report_${filters.from}_to_${filters.to}.pdf`);
  };

  const totals = reportData.reduce((acc, item) => ({ ...acc, qty: acc.qty + item.qty, discount: acc.discount + item.discount, total: acc.total + item.total }), { qty: 0, discount: 0, total: 0 });

  if (sessionStatus === 'loading') {
    return <div className="p-8 text-center text-lg"><Loader2 className="animate-spin inline-block mr-2" /> Authenticating...</div>;
  }

  if (sessionStatus === 'unauthenticated' || !hasPermission(userPermissions, PERMISSIONS.REPORT_SERVICE_READ)) {
    return (
      <div className="p-6 bg-gray-100 min-h-screen flex items-center justify-center">
        <div className="text-center bg-white p-8 rounded-lg shadow-md">
          <h2 className="text-2xl font-bold text-red-600">Access Denied</h2>
          <p className="mt-2 text-gray-600">You do not have permission to view this report.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-100 min-h-screen p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Service Sales Report</h1>
          <p className="text-sm text-gray-500 mt-1">Analyze service sales by stylist and date range.</p>
        </header>

        <div className="bg-white p-6 rounded-xl shadow-lg mb-8 transition-all duration-300 hover:shadow-xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-end">
            <div>
              <label htmlFor="stylist" className="block text-sm font-medium text-gray-700 mb-1">Stylist</label>
              <select id="stylist" name="stylist" value={filters.stylist} onChange={(e) => setFilters(prev => ({ ...prev, stylist: e.target.value }))} className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 transition">
                <option value="All">All Stylists</option>
                {stylists.map(s => ( <option key={s.id} value={s.id}>{s.name}</option> ))}
              </select>
            </div>
            <div>
              <label htmlFor="from" className="block text-sm font-medium text-gray-700 mb-1">From</label>
              <input type="date" id="from" name="from" value={filters.from} onChange={(e) => setFilters(prev => ({ ...prev, from: e.target.value }))} className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 transition" />
            </div>
            <div>
              <label htmlFor="to" className="block text-sm font-medium text-gray-700 mb-1">To</label>
              <input type="date" id="to" name="to" value={filters.to} onChange={(e) => setFilters(prev => ({ ...prev, to: e.target.value }))} className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 transition" />
            </div>
            <button onClick={handleShowReport} disabled={!session || loading} className="w-full bg-indigo-600 text-white px-4 py-2 rounded-lg font-semibold shadow-md hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed transform hover:scale-105 transition-transform duration-300">
              {loading ? 'Loading...' : 'Show Report'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg overflow-hidden transition-all duration-500 ease-in-out transform animate-fade-in-up">
            {loading ? (
                <p className="p-8 text-center text-gray-500">Fetching report data...</p>
            ) : error ? (
                <p className="p-8 text-center text-red-600 bg-red-50 rounded-b-xl">Error: {error}</p>
            ) : reportData.length === 0 ? (
                <p className="p-8 text-center text-gray-500">No data available for the selected filters.</p>
            ) : (
            <>
                <div className="px-6 py-4 border-b flex justify-between items-center">
                    <h2 className="text-xl font-semibold text-gray-800">Report Details</h2>
                     {hasPermission(userPermissions, PERMISSIONS.REPORT_SERVICE_MANAGE) && (
                      <div className="flex items-center space-x-3">
                          <button onClick={handleDownloadExcel} className="flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors duration-300 text-sm font-medium shadow-sm transform hover:scale-105">
                              <FaFileExcel />
                              <span>Excel</span>
                          </button>
                          <button onClick={handleDownloadPdf} className="flex items-center gap-2 bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition-colors duration-300 text-sm font-medium shadow-sm transform hover:scale-105">
                              <FaFilePdf />
                              <span>PDF</span>
                          </button>
                      </div>
                    )}
                </div>

                <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50 text-gray-600 font-medium">
                      <tr>
                          <th className="py-3 px-4 text-left">Sr. No.</th>
                          <th className="py-3 px-4 text-left">Date</th>
                          <th className="py-3 px-4 text-left">Guest Name</th>
                          <th className="py-3 px-4 text-left">Guest Number</th>
                          <th className="py-3 px-4 text-left">Staff</th>
                          <th className="py-3 px-4 text-left">Service</th>
                          <th className="py-3 px-4 text-left">Category</th>
                          <th className="py-3 px-4 text-center">Qty</th>
                          <th className="py-3 px-4 text-right">Unit Price</th>
                          <th className="py-3 px-4 text-right">Discount</th>
                          <th className="py-3 px-4 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {reportData.map((item, index) => (
                          <tr key={index} className="hover:bg-gray-50 transition-colors duration-200">
                          <td className="py-3 px-4 text-gray-500">{index + 1}</td>
                          <td className="py-3 px-4 text-gray-800">{new Date(item.date).toLocaleDateString()}</td>
                          <td className="py-3 px-4 font-medium text-gray-900">{item.guestName}</td>
                          <td className="py-3 px-4 text-gray-600">{item.guestNumber}</td>
                          <td className="py-3 px-4 text-gray-600">{item.staff}</td>
                          <td className="py-3 px-4 text-gray-600">{item.service}</td>
                          <td className="py-3 px-4 text-gray-600">{item.category}</td>
                          <td className="py-3 px-4 text-center text-gray-800 font-medium">{item.qty}</td>
                          <td className="py-3 px-4 text-right text-gray-600">{item.unitPrice.toFixed(2)}</td>
                          <td className="py-3 px-4 text-right text-red-600">{item.discount.toFixed(2)}</td>
                          <td className="py-3 px-4 text-right text-green-600 font-bold">{item.total.toFixed(2)}</td>
                          </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-100 font-bold text-gray-800">
                      <tr>
                          <td colSpan={7} className="py-4 px-4 text-right text-lg">GRAND TOTAL</td>
                          <td className="py-4 px-4 text-center text-lg">{totals.qty}</td>
                          <td className="py-4 px-4"></td>
                          <td className="py-4 px-4 text-right text-lg text-red-700">{totals.discount.toFixed(2)}</td>
                          <td className="py-4 px-4 text-right text-lg text-green-700">{totals.total.toFixed(2)}</td>
                      </tr>
                    </tfoot>
                </table>
                </div>
            </>
            )}
        </div>
      </div>
    </div>
  );
};

export default ServiceReportPage;