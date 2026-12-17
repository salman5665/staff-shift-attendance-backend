import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';

export async function listStores() {
  return prisma.store.findMany({
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  });
}

export async function getStoreById(id) {
  const store = await prisma.store.findUnique({ where: { id } });
  if (!store) {
    throw new AppError('Store not found', 404, 'STORE_NOT_FOUND');
  }
  return store;
}

export async function createStore(data) {
  return prisma.store.create({ data });
}

export async function updateStore(id, data) {
  await getStoreById(id);
  return prisma.store.update({ where: { id }, data });
}
