'use client';

import React, { useState, useEffect, FormEvent, useCallback, useMemo } from 'react';
import { PlusCircle, Edit, Trash2 } from 'lucide-react';
// TENANT-AWARE: Import useSession to get the tenant ID
import { useSession } from 'next-auth/react';

// --- Types ---
interface IPositionRateSetting {
    positionName: string;
    otRate: number;
    extraDayRate: number;
}
interface AttendanceSettings {
    positionRates: IPositionRateSetting[];
}

// --- Reusable UI Components (Unchanged) ---
const Button = ({ children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button
        className={`inline-flex items-center justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        {...props}
    >
        {children}
    </button>
);

const InputField = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input
        {...props}
        className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-black focus:border-black text-gray-900 disabled:bg-gray-100"
    />
);

// --- MODAL for Adding/Editing Position Rates (Unchanged) ---
const PositionRateModal = ({
    isOpen,
    onClose,
    onSave,
    positions,
    existingRates,
    editingRate,
}: {
    isOpen: boolean;
    onClose: () => void;
    onSave: (rate: IPositionRateSetting) => void;
    positions: string[];
    existingRates: IPositionRateSetting[];
    editingRate: IPositionRateSetting | null;
}) => {
    const [rateData, setRateData] = useState<{
        positionName: string;
        otRate: string;
        extraDayRate: string;
    }>({ positionName: '', otRate: '', extraDayRate: '' });

    useEffect(() => {
        if (!isOpen) return;
        if (editingRate) {
            setRateData({
                positionName: editingRate.positionName,
                otRate: String(editingRate.otRate),
                extraDayRate: String(editingRate.extraDayRate),
            });
        } else {
            const availablePosition = positions.find(p => !existingRates.some(r => r.positionName === p));
            setRateData({ positionName: availablePosition || '', otRate: '', extraDayRate: '' });
        }
    }, [isOpen, editingRate, positions, existingRates]);

    if (!isOpen) return null;

    const handleSave = (e: FormEvent) => {
        e.preventDefault();
        onSave({
            positionName: rateData.positionName,
            otRate: Number(rateData.otRate) || 0,
            extraDayRate: Number(rateData.extraDayRate) || 0,
        });
    };

    const availablePositions = positions.filter(p =>
        !existingRates.some(r => r.positionName === p) || p === editingRate?.positionName
    );

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
                <form onSubmit={handleSave}>
                    <div className="p-6">
                        <h3 className="text-lg font-semibold text-gray-900">{editingRate ? 'Edit' : 'Add'} Position Rate</h3>
                        <div className="mt-4 space-y-4">
                            <div>
                                <label htmlFor="positionName" className="block text-sm font-medium text-gray-700">Position</label>
                                <select id="positionName" value={rateData.positionName} onChange={(e) => setRateData({ ...rateData, positionName: e.target.value })} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-black focus:border-black text-gray-900" disabled={!!editingRate}>
                                    <option value="">Select a position</option>
                                    {availablePositions.map(p => <option key={p} value={p}>{p}</option>)}
                                    {editingRate && !availablePositions.includes(editingRate.positionName) && <option value={editingRate.positionName}>{editingRate.positionName}</option>}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="modalOtRate" className="block text-sm font-medium text-gray-700">OT Rate per Hour (₹)</label>
                                <InputField type="number" id="modalOtRate" value={rateData.otRate} onChange={(e) => setRateData({ ...rateData, otRate: e.target.value })} min="0" />
                            </div>
                            <div>
                                <label htmlFor="modalExtraDayRate" className="block text-sm font-medium text-gray-700">Extra Day Rate (₹)</label>
                                <InputField type="number" id="modalExtraDayRate" value={rateData.extraDayRate} onChange={(e) => setRateData({ ...rateData, extraDayRate: e.target.value })} min="0" />
                            </div>
                        </div>
                    </div>
                    <div className="bg-gray-50 px-6 py-3 flex justify-end space-x-3">
                        <Button type="button" className="bg-white text-gray-700 border-gray-300 hover:bg-gray-50" onClick={onClose}>Cancel</Button>
                        <Button type="submit" className="bg-black hover:bg-gray-800 focus:ring-gray-500" disabled={!rateData.positionName}>Save</Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// --- Form Component (Unchanged) ---
const AttendanceSettingsForm: React.FC = () => {
    // TENANT-AWARE: Get session to extract tenantId
    const { data: session } = useSession();
    const tenantId = useMemo(() => session?.user?.tenantId, [session]);

    const [settings, setSettings] = useState<AttendanceSettings | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [allPositions, setAllPositions] = useState<string[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingRate, setEditingRate] = useState<IPositionRateSetting | null>(null);

    const tenantAwareFetch = useCallback(async (url: string, options: RequestInit = {}) => {
        if (!tenantId) {
          throw new Error("Your session is missing tenant information. Please log out and log back in.");
        }
        const headers = new Headers(options.headers || {});
        headers.set('x-tenant-id', tenantId);
        if (options.body && !headers.has('Content-Type')) {
          headers.set('Content-Type', 'application/json');
        }
        return fetch(url, { ...options, headers });
    }, [tenantId]);

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            try {
                const response = await tenantAwareFetch('/api/settings');
                const result = await response.json();
                
                if (result.success) {
                    setSettings({
                        positionRates: result.data.settings.positionRates || [],
                    });
                    setAllPositions(result.data.positions || []);
                } else {
                     throw new Error(result.error || "Failed to fetch settings");
                }
            } catch (error) {
                console.error("An error occurred while fetching initial data:", error);
                 alert(`Error: ${error instanceof Error ? error.message : "Could not load settings from server."}`);
            } finally {
                setIsLoading(false);
            }
        };

        if (tenantId) {
            fetchData();
        }
    }, [tenantId, tenantAwareFetch]);

    const handleSavePositionRate = (rateToSave: IPositionRateSetting) => {
        if (!settings) return;
        let updatedRates;
        const existingIndex = settings.positionRates.findIndex(r => r.positionName === rateToSave.positionName);
        if (existingIndex > -1) {
            updatedRates = [...settings.positionRates];
            updatedRates[existingIndex] = rateToSave;
        } else {
            updatedRates = [...settings.positionRates, rateToSave];
        }
        setSettings({ ...settings, positionRates: updatedRates });
        setIsModalOpen(false);
        setEditingRate(null);
    };

    const handleDeletePositionRate = (positionNameToDelete: string) => {
        if (settings && window.confirm(`Are you sure you want to remove the specific rate for ${positionNameToDelete}?`)) {
            const updatedRates = settings.positionRates.filter(r => r.positionName !== positionNameToDelete);
            setSettings({ ...settings, positionRates: updatedRates });
        }
    };
    
    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!settings) return;
        setIsSaving(true);
        try {
            const response = await tenantAwareFetch('/api/settings', {
                method: 'POST',
                body: JSON.stringify(settings),
            });
            const result = await response.json();
            if (result.success) {
                alert("Attendance settings saved successfully!");
            } else {
                throw new Error(result.error || "Failed to save settings");
            }
        } catch (error) {
            console.error("Error saving settings:", error);
            alert(`Error: ${error instanceof Error ? error.message : "An unexpected error occurred."}`);
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading || !settings) {
        return <div className="text-center p-8">Loading settings...</div>;
    }

    return (
        <div>
            <PositionRateModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSave={handleSavePositionRate}
                positions={allPositions}
                existingRates={settings.positionRates}
                editingRate={editingRate}
            />
            <form onSubmit={handleSubmit} className="space-y-12">
                <div>
                    <div className="flex justify-between items-center">
                        <div>
                           <h3 className="text-lg font-medium text-gray-900">Position-Specific OT & ExtraDay Rates</h3>
                           <p className="text-xs text-gray-500 mt-1">Set specific OT and Extra Day rates for different job roles.</p>
                        </div>
                        <Button type="button" className="bg-gray-700 hover:bg-gray-800 focus:ring-gray-600 text-xs" onClick={() => { setEditingRate(null); setIsModalOpen(true); }}>
                            <PlusCircle size={16} className="mr-2" /> Add Position Rate
                        </Button>
                    </div>
                    <div className="mt-4 space-y-3">
                        {settings.positionRates.length === 0 ? (
                            <div className="text-center py-6 border-2 border-dashed border-gray-300 rounded-md">
                                <p className="text-sm text-gray-500">No position-specific rates have been set.</p>
                            </div>
                        ) : (
                            settings.positionRates.map((rate) => (
                                <div key={rate.positionName} className="p-4 bg-gray-50 rounded-md border border-gray-200 flex items-center justify-between">
                                    <div className="flex-1">
                                        <p className="font-semibold text-gray-800">{rate.positionName}</p>
                                        <div className="flex items-center space-x-4 text-sm text-gray-600 mt-1">
                                            <span>OT: ₹{rate.otRate}/hr</span>
                                            <span>Extra Day: ₹{rate.extraDayRate}/day</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        <button type="button" onClick={() => { setEditingRate(rate); setIsModalOpen(true); }} className="p-2 text-gray-500 hover:text-blue-600 transition-colors" title="Edit Rate"><Edit size={16} /></button>
                                        <button type="button" onClick={() => handleDeletePositionRate(rate.positionName)} className="p-2 text-gray-500 hover:text-red-600 transition-colors" title="Delete Rate"><Trash2 size={16} /></button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
                <div className="mt-8 pt-5 flex justify-end">
                    <Button type="submit" disabled={isSaving || isLoading} className="bg-black hover:bg-gray-800 focus:ring-gray-500">
                        {isSaving ? 'Saving...' : 'Save All Settings'}
                    </Button>
                </div>
            </form>
        </div>
    );
};


// --- Main Page Component (Updated) ---
// This component now directly renders the form in the main content area,
// removing the inner sidebar for a cleaner layout.
const SettingsPage = () => {
    return (
        <div className="bg-white p-6 md:p-8 h-full">
            <AttendanceSettingsForm />
        </div>
    );
};

export default SettingsPage;