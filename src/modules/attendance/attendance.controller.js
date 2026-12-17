import * as attendanceService from './attendance.service.js';

export async function checkIn(req, res) {
  const record = await attendanceService.checkIn(req.body, req.user);
  res.status(201).json({ success: true, data: { record } });
}

export async function checkOut(req, res) {
  const record = await attendanceService.checkOut(req.body, req.user);
  res.status(200).json({ success: true, data: { record } });
}

export async function listAttendance(req, res) {
  const records = await attendanceService.listAttendance(req.validated?.query || {}, req.user);
  res.status(200).json({ success: true, data: { records } });
}

export async function exportAttendance(req, res) {
  const { filename, csv } = await attendanceService.exportMonthlyCsv(
    req.validated.query,
    req.user
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csv);
}
