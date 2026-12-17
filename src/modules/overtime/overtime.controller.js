import * as overtimeService from './overtime.service.js';

export async function listRules(_req, res) {
  const rules = await overtimeService.listOvertimeRules();
  res.status(200).json({ success: true, data: { rules } });
}

export async function createRule(req, res) {
  const rule = await overtimeService.createOvertimeRule(req.body);
  res.status(201).json({ success: true, data: { rule } });
}

export async function updateRule(req, res) {
  const rule = await overtimeService.updateOvertimeRule(req.validated.params.id, req.body);
  res.status(200).json({ success: true, data: { rule } });
}

export async function getSummary(req, res) {
  const summary = await overtimeService.getOvertimeSummary(
    req.validated?.query || {},
    req.user
  );
  res.status(200).json({ success: true, data: summary });
}
