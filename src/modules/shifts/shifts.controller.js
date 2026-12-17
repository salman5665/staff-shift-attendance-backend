import * as shiftsService from './shifts.service.js';

export async function createShift(req, res) {
  const shift = await shiftsService.createShift(req.body, req.user.id);
  res.status(201).json({ success: true, data: { shift } });
}

export async function listShifts(req, res) {
  const shifts = await shiftsService.listShifts(req.validated?.query || {}, req.user);
  res.status(200).json({ success: true, data: { shifts } });
}

export async function getShift(req, res) {
  const shift = await shiftsService.getShiftById(req.validated.params.id, req.user);
  res.status(200).json({ success: true, data: { shift } });
}

export async function updateShift(req, res) {
  const shift = await shiftsService.updateShift(req.validated.params.id, req.body);
  res.status(200).json({ success: true, data: { shift } });
}

export async function deleteShift(req, res) {
  const result = await shiftsService.deleteShift(req.validated.params.id);
  res.status(200).json({ success: true, data: result });
}
