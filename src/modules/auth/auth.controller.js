import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import * as authService from './auth.service.js';

/**
 * Optional authentication helper for registration so an authenticated ADMIN
 * can create MANAGER/ADMIN users while public registration stays restricted to STAFF.
 */
async function resolveOptionalUser(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(authHeader.slice(7).trim(), env.jwtSecret);
    return await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, isActive: true },
    });
  } catch {
    return null;
  }
}

export async function register(req, res) {
  const requester = await resolveOptionalUser(req);
  const result = await authService.registerUser(req.body, requester);
  res.status(201).json({ success: true, data: result });
}

export async function login(req, res) {
  const result = await authService.loginUser(req.body);
  res.status(200).json({ success: true, data: result });
}

export async function me(req, res) {
  const user = await authService.getUserProfile(req.user.id);
  res.status(200).json({ success: true, data: { user } });
}

export async function listUsers(req, res) {
  const users = await authService.listUsers(req.validated?.query || {});
  res.status(200).json({ success: true, data: { users } });
}
