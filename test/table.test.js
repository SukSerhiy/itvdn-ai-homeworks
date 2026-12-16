import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatTable } from '../src/table.js';

test('вирівнює стовпці за найдовшим значенням', () => {
  const table = formatTable(
    [{ key: 'code', title: 'Код' }, { key: 'rate', title: 'Курс', align: 'right' }],
    [{ code: 'USD', rate: '45.3275' }],
  );

  assert.equal(
    table,
    [
      '┌─────┬─────────┐',
      '│ Код │    Курс │',
      '├─────┼─────────┤',
      '│ USD │ 45.3275 │',
      '└─────┴─────────┘',
    ].join('\n'),
  );
});
