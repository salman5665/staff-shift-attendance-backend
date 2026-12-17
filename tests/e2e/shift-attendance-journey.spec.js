import { expect, test } from '@playwright/test';

test.describe('Staff Shift & Attendance Backend E2E Journey', () => {
  test('login -> create/assign shift -> verify overlap rejection -> check in/out -> verify overtime -> download monthly CSV export', async ({
    request,
  }) => {
    // 1. Login as Manager and as Staff
    const managerLoginRes = await request.post('/api/auth/login', {
      data: {
        email: 'manager@zariloom.in',
        password: 'Password123!',
      },
    });
    expect(managerLoginRes.status()).toBe(200);
    const managerBody = await managerLoginRes.json();
    expect(managerBody.success).toBe(true);
    const managerToken = managerBody.data.token;

    const staffLoginRes = await request.post('/api/auth/login', {
      data: {
        email: 'ananya.store@zariloom.in',
        password: 'Password123!',
      },
    });
    expect(staffLoginRes.status()).toBe(200);
    const staffBody = await staffLoginRes.json();
    const staffToken = staffBody.data.token;
    const staffUser = staffBody.data.user;

    // Fetch baseline overtime summary for Ananya in 2026-12
    const baselineSummaryRes = await request.get(
      `/api/overtime/summary?month=2026-12&staffId=${staffUser.id}`,
      {
        headers: { Authorization: `Bearer ${staffToken}` },
      }
    );
    expect(baselineSummaryRes.status()).toBe(200);
    const baselineSummary = await baselineSummaryRes.json();
    const baselineOtMinutes =
      baselineSummary.data.staffSummaries[0]?.totalOvertimeMinutes ?? 0;

    // 2. Create & assign a 10.5h gross (10h net with 30m break) shift for Ananya
    const shiftStart = '2026-12-22T09:00:00.000Z';
    const shiftEnd = '2026-12-22T19:30:00.000Z';

    const createShiftRes = await request.post('/api/shifts', {
      headers: { Authorization: `Bearer ${managerToken}` },
      data: {
        staffId: staffUser.id,
        storeId: staffUser.storeId,
        startTime: shiftStart,
        endTime: shiftEnd,
        breakMinutes: 30,
        roleDepartment: 'STORE',
        notes: 'Year-end bridal trunk show floor shift',
      },
    });
    expect(createShiftRes.status()).toBe(201);
    const createdShiftBody = await createShiftRes.json();
    const shift = createdShiftBody.data.shift;
    expect(shift.netMinutes).toBe(600);

    // 3. Verify overlap rejection for an overlapping overnight shift on the same staff
    const overlappingShiftRes = await request.post('/api/shifts', {
      headers: { Authorization: `Bearer ${managerToken}` },
      data: {
        staffId: staffUser.id,
        storeId: staffUser.storeId,
        startTime: '2026-12-22T18:00:00.000Z',
        endTime: '2026-12-23T02:00:00.000Z',
        breakMinutes: 30,
        roleDepartment: 'STORE',
      },
    });
    expect(overlappingShiftRes.status()).toBe(409);
    const overlapBody = await overlappingShiftRes.json();
    expect(overlapBody.error.code).toBe('SHIFT_OVERLAP');
    expect(overlapBody.error.details.conflictingShiftId).toBe(shift.id);

    // 4. Check in & Check out for the assigned shift (10h net worked)
    const checkInRes = await request.post('/api/attendance/check-in', {
      headers: { Authorization: `Bearer ${managerToken}` },
      data: {
        staffId: staffUser.id,
        shiftId: shift.id,
        checkInTime: shiftStart,
        notes: 'Checked in on time for trunk show',
      },
    });
    expect(checkInRes.status()).toBe(201);
    const checkInBody = await checkInRes.json();
    const recordId = checkInBody.data.record.id;
    expect(checkInBody.data.record.status).toBe('CHECKED_IN');

    const checkOutRes = await request.post('/api/attendance/check-out', {
      headers: { Authorization: `Bearer ${managerToken}` },
      data: {
        recordId,
        checkOutTime: shiftEnd,
        breakMinutes: 30,
      },
    });
    expect(checkOutRes.status()).toBe(200);
    const checkOutBody = await checkOutRes.json();
    const completedRecord = checkOutBody.data.record;

    // 5. Verify overtime calculation (8h regular = 480m, 2h overtime = 120m)
    expect(completedRecord.status).toBe('COMPLETED');
    expect(completedRecord.regularMinutes).toBe(480);
    expect(completedRecord.overtimeMinutes).toBe(120);
    expect(completedRecord.regularHours).toBe(8);
    expect(completedRecord.overtimeHours).toBe(2);

    const updatedSummaryRes = await request.get(
      `/api/overtime/summary?month=2026-12&staffId=${staffUser.id}`,
      {
        headers: { Authorization: `Bearer ${staffToken}` },
      }
    );
    expect(updatedSummaryRes.status()).toBe(200);
    const updatedSummary = await updatedSummaryRes.json();
    expect(updatedSummary.data.staffSummaries[0].totalOvertimeMinutes).toBe(
      baselineOtMinutes + 120
    );

    // 6. Download monthly CSV export and verify contents
    const csvRes = await request.get('/api/attendance/export?month=2026-12&format=csv', {
      headers: { Authorization: `Bearer ${managerToken}` },
    });
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()['content-type']).toContain('text/csv');
    expect(csvRes.headers()['content-disposition']).toBe(
      'attachment; filename="attendance-2026-12.csv"'
    );

    const csvText = await csvRes.text();
    const lines = csvText.trim().split(/\r?\n/);
    expect(lines[0]).toBe(
      'Record ID,Staff Name,Staff Email,Department,Store Code,Store Name,Shift ID,Check In (UTC),Check Out (UTC),Break Minutes,Net Worked Hours,Regular Hours,Overtime Hours,Status,Notes'
    );

    const exportedRow = lines.find((line) => line.includes(recordId));
    expect(exportedRow).toBeTruthy();
    expect(exportedRow).toContain('Ananya Nair');
    expect(exportedRow).toContain('10.00,8.00,2.00,COMPLETED');
  });
});
