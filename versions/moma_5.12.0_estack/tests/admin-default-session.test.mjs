import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminSeed, loadAdminState, serializeAdminState, STORAGE_KEY } from '../src/admin-v2/store.js';

function storageFor(state) {
  const records = new Map([[STORAGE_KEY, serializeAdminState(state)]]);
  return { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
}

test('restoring local selection never promotes a disabled or missing account to administrator', () => {
  for (const [accountId, disabled] of [['admin-002', false], ['admin-002', true], ['missing-admin', false]]) {
    const state = createAdminSeed();
    state.adminSession = { accountId };
    state.currentRole = '运维人员';
    if (disabled) state.admins.find(row => row.id === accountId).status = '已停用';
    const loaded = loadAdminState(storageFor(state));
    assert.deepEqual(loaded.adminSession, state.adminSession);
    assert.equal(loaded.currentRole, '运维人员');
  }
});

test('a failed default-session save preserves the original stored state and exposes the error', () => {
  const storage = storageFor(createAdminSeed()), raw = storage.getItem(STORAGE_KEY);
  storage.setItem = () => { throw new Error('quota'); };
  const loaded = loadAdminState(storage);
  assert.equal(loaded.storageError, 'quota');
  assert.equal(loaded.adminSession, undefined);
  assert.equal(storage.getItem(STORAGE_KEY), raw);
});
