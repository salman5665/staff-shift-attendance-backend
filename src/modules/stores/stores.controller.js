import * as storesService from './stores.service.js';

export async function listStores(_req, res) {
  const stores = await storesService.listStores();
  res.status(200).json({ success: true, data: { stores } });
}

export async function getStore(req, res) {
  const store = await storesService.getStoreById(req.validated.params.id);
  res.status(200).json({ success: true, data: { store } });
}

export async function createStore(req, res) {
  const store = await storesService.createStore(req.body);
  res.status(201).json({ success: true, data: { store } });
}

export async function updateStore(req, res) {
  const store = await storesService.updateStore(req.validated.params.id, req.body);
  res.status(200).json({ success: true, data: { store } });
}
