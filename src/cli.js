import { parseArgs } from 'node:util';

const DEFAULT_CODES = ['UAH', 'USD', 'EUR'];

export const HELP = `Курс валют НБУ

Використання:
  node index.js                       UAH, USD, EUR
  node index.js usd pln gbp           обрані валюти
  node index.js --list                усі валюти
  node index.js convert 100 usd eur   конвертер

Опції:
  --date РРРР-ММ-ДД   курс на вказану дату
  --list              показати всі валюти
  --help              ця довідка`;

function parseDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  const isValid =
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    // new Date мовчки перетворює 30 лютого на березень, тому порівнюємо з вхідним рядком
    date.toISOString().startsWith(value);

  if (!isValid) {
    throw new Error(`Некоректна дата: ${value}. Очікується формат РРРР-ММ-ДД`);
  }

  return value;
}

function parseCode(value) {
  if (!/^[a-z]{3}$/i.test(value)) {
    throw new Error(`Некоректний код валюти: ${value}`);
  }

  return value.toUpperCase();
}

function parseAmount(value) {
  const amount = Number(value);

  if (!/^\d+(\.\d+)?$/.test(value) || !(amount > 0) || !Number.isFinite(amount)) {
    throw new Error(`Сума має бути додатним числом, отримано: ${value}`);
  }

  return amount;
}

export function parseCli(argv) {
  let parsed;

  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        date: { type: 'string' },
        list: { type: 'boolean' },
        help: { type: 'boolean' },
      },
    });
  } catch {
    throw new Error('Невідома опція або пропущене значення. Довідка: node index.js --help');
  }

  const { values, positionals } = parsed;

  if (values.help) {
    return { command: 'help' };
  }

  const date = values.date === undefined ? undefined : parseDate(values.date);

  if (values.list) {
    if (positionals.length > 0) {
      throw new Error('--list не поєднується з іншими аргументами, крім --date');
    }

    return { command: 'rates', codes: null, date };
  }

  if (positionals[0]?.toLowerCase() === 'convert') {
    if (positionals.length !== 4) {
      throw new Error('Формат конвертера: node index.js convert 100 usd eur');
    }

    const [, amount, from, to] = positionals;

    return { command: 'convert', amount: parseAmount(amount), from: parseCode(from), to: parseCode(to), date };
  }

  const codes = positionals.length > 0 ? positionals.map(parseCode) : DEFAULT_CODES;

  return { command: 'rates', codes, date };
}
