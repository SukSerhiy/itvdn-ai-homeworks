import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCli } from '../src/cli.js';

test('без аргументів показує UAH, USD, EUR', () => {
  assert.deepEqual(parseCli([]), { command: 'rates', codes: ['UAH', 'USD', 'EUR'], date: undefined });
});

test('коди не залежать від регістру, дата передається далі', () => {
  assert.deepEqual(parseCli(['pln', 'Gbp', '--date', '2026-12-01']), {
    command: 'rates',
    codes: ['PLN', 'GBP'],
    date: '2026-12-01',
  });
});

test('--list та --help', () => {
  assert.equal(parseCli(['--list']).codes, null);
  assert.deepEqual(parseCli(['--help']), { command: 'help' });
});

test('convert', () => {
  assert.deepEqual(parseCli(['convert', '100.5', 'usd', 'eur']), {
    command: 'convert',
    amount: 100.5,
    from: 'USD',
    to: 'EUR',
    date: undefined,
  });
});

test('некоректні аргументи', () => {
  const invalid = [
    ['--date', '2026-02-30'],
    ['--date', '01.12.2026'],
    ['--date'],
    ['--unknown'],
    ['--list', 'usd'],
    ['dollar'],
    ['convert', '100', 'usd'],
    ['convert', 'abc', 'usd', 'eur'],
    ['convert', '0', 'usd', 'eur'],
    ['convert', '-5', 'usd', 'eur'],
  ];

  for (const argv of invalid) {
    assert.throws(() => parseCli(argv), Error, argv.join(' '));
  }
});
