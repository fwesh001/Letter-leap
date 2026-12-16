import assert from 'node:assert/strict';
import test from 'node:test';
import { createBestStore, mergeBests } from '../src/progress/bests.ts';

test('existing guest scores survive and do not bleed into other accounts', () => {
  const persisted = new Map([['letter-leap-preview.classic-best.easy', '42'], ['letter-leap-preview.survival-best.v2', '6']]);
  const storage = { getItem: (key: string) => persisted.get(key) ?? null, setItem: (key: string, value: string) => persisted.set(key, value) };
  const store = createBestStore(storage);
  assert.deepEqual(store.read('guest'), { 'classic.easy': 42, 'survival.floor': 6 });
  assert.deepEqual(store.read('player-one'), {});
  store.save('player-one', { 'classic.easy': 10 });
  store.save('player-one', { 'classic.easy': 5 });
  store.save('player-two', { 'survival.floor': 4 });
  assert.deepEqual(createBestStore(storage).read('player-one'), { 'classic.easy': 10 });
  assert.deepEqual(store.read('player-two'), { 'survival.floor': 4 });
  assert.equal(store.read('guest')['classic.easy'], 42);
});

test('sync keeps the highest valid value per metric and ignores invalid numbers', () => {
  assert.deepEqual(mergeBests(
    { 'classic.easy': 25, 'classic.medium': NaN, 'survival.floor': 6 },
    { 'classic.easy': 12, 'classic.medium': 40, 'classic.hard': 7.5, 'survival.floor': 8 },
  ), { 'classic.easy': 25, 'classic.medium': 40, 'survival.floor': 8 });
});

test('blocked storage does not stop gameplay progress in the current session', () => {
  const unavailable = () => { throw new Error('Storage disabled'); };
  const store = createBestStore({ getItem: unavailable, setItem: unavailable });
  store.save('guest', { 'classic.hard': 12 });
  assert.equal(store.read('guest')['classic.hard'], 12);
});
