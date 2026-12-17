import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      department: user.department,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: true,
  storeId: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  store: {
    select: { id: true, name: true, code: true, type: true, city: true },
  },
};

export async function registerUser(input, requester = null) {
  const requestedRole = input.role || 'STAFF';

  if (requestedRole !== 'STAFF' && requester?.role !== 'ADMIN') {
    throw new AppError(
      'Only an ADMIN can assign ADMIN or MANAGER roles during registration',
      403,
      'ROLE_ESCALATION_DENIED'
    );
  }

  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  if (input.storeId) {
    const store = await prisma.store.findUnique({ where: { id: input.storeId } });
    if (!store) {
      throw new AppError('Assigned store was not found', 404, 'STORE_NOT_FOUND');
    }
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      role: requestedRole,
      department: input.department || 'STORE',
      storeId: input.storeId || null,
    },
    select: publicUserSelect,
  });

  const token = signToken(user);
  return { token, user };
}

export async function loginUser({ email, password }) {
  const userRecord = await prisma.user.findUnique({
    where: { email },
    include: {
      store: {
        select: { id: true, name: true, code: true, type: true, city: true },
      },
    },
  });

  if (!userRecord || !userRecord.isActive) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await bcrypt.compare(password, userRecord.passwordHash);
  if (!passwordMatches) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const { passwordHash: _removed, ...user } = userRecord;
  const token = signToken(user);
  return { token, user };
}

export async function getUserProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  return user;
}

export async function listUsers(filters = {}) {
  return prisma.user.findMany({
    where: {
      ...(filters.role ? { role: filters.role } : {}),
      ...(filters.department ? { department: filters.department } : {}),
      ...(filters.storeId ? { storeId: filters.storeId } : {}),
    },
    select: publicUserSelect,
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  });
}
