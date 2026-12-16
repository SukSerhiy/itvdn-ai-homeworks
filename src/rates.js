export const BASE_CODE = 'UAH';

// Гривні немає у відповіді API: це базова валюта, відносно якої задано всі курси
function withHryvnia(rates) {
  const hryvnia = { cc: BASE_CODE, txt: 'Українська гривня', rate: 1, exchangedate: rates[0].exchangedate };

  return [hryvnia, ...rates];
}

function findCurrency(rates, code) {
  const currency = rates.find((item) => item.cc === code);

  if (!currency) {
    throw new Error(`Невідомий код валюти: ${code}. Список кодів: node index.js --list`);
  }

  return currency;
}

/** Повертає рядки для вибраних кодів; без кодів — усі валюти. */
export function selectRates(rates, codes) {
  const all = withHryvnia(rates);
  const selected = codes ? codes.map((code) => findCurrency(all, code)) : all;

  return selected.map(({ cc, txt, rate, exchangedate }) => ({ code: cc, name: txt, rate, date: exchangedate }));
}

/** Додає поле change: різницю з попереднім курсом або null, якщо порівнювати немає з чим. */
export function addChange(rows, previousRates) {
  return rows.map((row) => {
    const previous = previousRates.find((item) => item.cc === row.code);

    return { ...row, change: previous ? row.rate - previous.rate : null };
  });
}

/** Перераховує суму з однієї валюти в іншу через гривню. */
export function convert(rates, amount, from, to) {
  const all = withHryvnia(rates);
  const source = findCurrency(all, from);
  const target = findCurrency(all, to);

  return { result: (amount * source.rate) / target.rate, date: rates[0].exchangedate };
}

/** '01.12.2026' (формат НБУ) -> '2026-11-30' */
export function previousDay(exchangeDate) {
  const [day, month, year] = exchangeDate.split('.').map(Number);

  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}
