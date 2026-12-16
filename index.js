import { fetchRates } from './src/api.js';
import { HELP, parseCli } from './src/cli.js';
import { addChange, BASE_CODE, convert, previousDay, selectRates } from './src/rates.js';
import { formatTable } from './src/table.js';

const COLUMNS = [
  { key: 'code', title: 'Код' },
  { key: 'name', title: 'Валюта' },
  { key: 'rate', title: 'Курс, грн', align: 'right' },
  { key: 'change', title: 'Зміна', align: 'right' },
  { key: 'date', title: 'Дата' },
];

function formatChange(change) {
  if (change === null) {
    return '—';
  }

  const text = change.toFixed(4);

  // дуже мала різниця не повинна виглядати як «-0.0000» чи «+0.0000»
  if (Number(text) === 0) {
    return '0.0000';
  }

  return change > 0 ? `+${text}` : text;
}

async function loadRates(date) {
  const rates = await fetchRates(date);

  if (rates.length === 0) {
    throw new Error(date ? `НБУ не має даних на дату ${date}` : 'НБУ повернув порожню відповідь');
  }

  return rates;
}

async function showRates({ codes, date }) {
  const rates = await loadRates(date);
  const rows = selectRates(rates, codes);
  const previousRates = await fetchRates(previousDay(rates[0].exchangedate));

  const tableRows = addChange(rows, previousRates).map((row) => ({
    ...row,
    rate: row.rate.toFixed(4),
    // гривня — база, тому зміни в неї не буває
    change: formatChange(row.code === BASE_CODE ? null : row.change),
  }));

  console.log('Офіційний курс НБУ');
  console.log(formatTable(COLUMNS, tableRows));
}

async function showConversion({ amount, from, to, date }) {
  const { result, date: rateDate } = convert(await loadRates(date), amount, from, to);

  console.log(`${amount} ${from} = ${result.toFixed(4)} ${to} (курс НБУ на ${rateDate})`);
}

try {
  const options = parseCli(process.argv.slice(2));

  if (options.command === 'help') {
    console.log(HELP);
  } else if (options.command === 'convert') {
    await showConversion(options);
  } else {
    await showRates(options);
  }
} catch (error) {
  console.error(`Помилка: ${error.message}`);
  process.exitCode = 1;
}
