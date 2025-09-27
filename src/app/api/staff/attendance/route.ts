// FILE: src/app/api/staff/attendance/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import Attendance, { IAttendance } from '@/models/Attendance';
import Shift from '@/models/Shift';
import TemporaryExit from '@/models/TemporaryExit';
// ✅ MODIFICATION: Added 'format' to the import list to fix the error.
import { startOfMonth, endOfMonth, format } from 'date-fns';
import mongoose from 'mongoose';
import { getTenantIdOrBail } from '@/lib/tenant';

interface LeanExit { _id: mongoose.Types.ObjectId; [key: string]: any; }

const parseTimeToMinutes = (timeStr: string): number => {
    const trimmedTimeStr = timeStr.trim();
    const match = trimmedTimeStr.match(/(\d{1,2}):?(\d{2})?\s*(AM|PM)/i);

    if (!match) {
        const timeParts24 = trimmedTimeStr.split(':');
        const hours24 = parseInt(timeParts24[0], 10);
        const minutes24 = parseInt(timeParts24[1] || '0', 10);
        if (!isNaN(hours24) && !isNaN(minutes24)) {
            return hours24 * 60 + minutes24;
        }
        return NaN;
    }

    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2] || '0', 10);
    const period = match[3].toUpperCase();

    if (period === 'PM' && hours !== 12) {
        hours += 12;
    } else if (period === 'AM' && hours === 12) {
        hours = 0;
    }

    return hours * 60 + minutes;
};

const calculateMinutesFromShiftTiming = (timing: string): number => {
    if (!timing || !timing.includes('-')) return 0;
    try {
        const [startStr, endStr] = timing.split('-');
        const startMinutes = parseTimeToMinutes(startStr);
        const endMinutes = parseTimeToMinutes(endStr);

        if (isNaN(startMinutes) || isNaN(endMinutes) || endMinutes <= startMinutes) {
            return 0;
        }
        return endMinutes - startMinutes;
    } catch (e) {
        console.error("Error parsing shift timing on backend:", timing, e);
        return 0;
    }
};


export async function GET(request: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || session.user.role.name !== 'staff' || !session.user.tenantId) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const tenantIdOrBail = getTenantIdOrBail(request);
    if (tenantIdOrBail instanceof NextResponse) {
        return tenantIdOrBail;
    }
    const tenantId = tenantIdOrBail;

    if (tenantId !== session.user.tenantId) {
        return NextResponse.json({ success: false, error: 'Forbidden: Mismatched tenant ID' }, { status: 403 });
    }

    const staffId = session.user.id;
    const { searchParams } = request.nextUrl;
    const year = parseInt(searchParams.get('year')!, 10);
    const month = parseInt(searchParams.get('month')!, 10);

    if (isNaN(year) || isNaN(month)) {
        return NextResponse.json({ success: false, error: 'Invalid year or month' }, { status: 400 });
    }

    try {
        await dbConnect();
        const startDate = startOfMonth(new Date(year, month - 1));
        const endDate = endOfMonth(new Date(year, month - 1));

        const staffShifts = await Shift.find({
            tenantId,
            employeeId: staffId,
            date: {
                $gte: format(startDate, 'yyyy-MM-dd'),
                $lte: format(endDate, 'yyyy-MM-dd')
            }
        }).lean();

        let monthlyTargetMinutes = 0;
        for (const shift of staffShifts) {
            if (!shift.isWeekOff && shift.shiftTiming) {
                monthlyTargetMinutes += calculateMinutesFromShiftTiming(shift.shiftTiming);
            }
        }
        
        const attendanceRecords = await Attendance.find({
            staffId, 
            tenantId,
            date: { $gte: startDate, $lte: endDate }
        }).sort({ date: 'asc' }).lean<IAttendance[]>();

        const exitIds = attendanceRecords.flatMap(record => record.temporaryExits || []);
        const exitsMap = new Map();
        if (exitIds.length > 0) {
            const exits = await TemporaryExit.find({ '_id': { $in: exitIds } }).lean<LeanExit[]>();
            exits.forEach(exit => exitsMap.set(exit._id.toString(), exit));
        }
        
        const finalRecords = attendanceRecords.map(record => {
            const populatedExits = (record.temporaryExits || []).map(exitId => 
                exitsMap.get(exitId.toString())
            ).filter(Boolean);
            return { ...record, temporaryExits: populatedExits };
        });

        return NextResponse.json({
            success: true,
            data: {
                records: finalRecords,
                summary: { requiredMonthlyMinutes: monthlyTargetMinutes }
            }
        });

    } catch (error: any) {
        console.error("API Error fetching staff attendance:", error);
        return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
    }
}