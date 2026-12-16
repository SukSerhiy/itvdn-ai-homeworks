import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchRates } from '../src/api.js';

test('додає дату в URL і повертає JSON', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json([]));

  assert.deepEqual(await fetchRates('2026-12-01'), []);
  assert.match(fetchMock.mock.calls[0].arguments[0], /&date=20261201$/);
});

test('помилковий статус стає винятком', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));

  await assert.rejects(fetchRates(), /503/);
});
