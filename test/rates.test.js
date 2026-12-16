import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addChange, convert, previousDay, selectRates } from '../src/rates.js';

const rates = [
  { cc: 'USD', txt: 'Долар США', rate: 40, exchangedate: '01.12.2026' },
  { cc: 'EUR', txt: 'Євро', rate: 50, exchangedate: '01.12.2026' },
];

test('selectRates зберігає порядок кодів і додає гривню', () => {
  const rows = selectRates(rates, ['EUR', 'UAH']);

  assert.deepEqual(rows.map((row) => [row.code, row.rate]), [['EUR', 50], ['UAH', 1]]);
  assert.equal(selectRates(rates, null).length, 3);
});

test('selectRates відхиляє невідомий код', () => {
  assert.throws(() => selectRates(rates, ['XXX']), /XXX/);
});

test('addChange рахує різницю або повертає null', () => {
  const rows = addChange(selectRates(rates, ['USD', 'EUR']), [{ cc: 'USD', rate: 39.5 }]);

  assert.deepEqual(rows.map((row) => row.change), [0.5, null]);
});

test('convert між валютами та з гривнею', () => {
  assert.equal(convert(rates, 100, 'USD', 'EUR').result, 80);
  assert.equal(convert(rates, 100, 'UAH', 'USD').result, 2.5);
});

test('previousDay переходить через межу місяця та року', () => {
  assert.equal(previousDay('01.12.2026'), '2026-11-30');
  assert.equal(previousDay('01.01.2027'), '2026-12-31');
});
