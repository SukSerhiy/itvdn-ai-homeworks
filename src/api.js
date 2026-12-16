const API_URL = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchangenew?json';
const TIMEOUT_MS = 10_000;

/**
 * Отримує курси НБУ. Без дати повертає останні опубліковані.
 * @param {string} [date] дата у форматі РРРР-ММ-ДД
 * @returns {Promise<object[]>} порожній масив, якщо даних на дату немає
 */
export async function fetchRates(date) {
  const url = date ? `${API_URL}&date=${date.replaceAll('-', '')}` : API_URL;
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });

  // fetch не кидає помилку для статусів 4xx/5xx, тому перевіряємо їх самі
  if (!response.ok) {
    throw new Error(`НБУ відповів зі статусом ${response.status}`);
  }

  return response.json();
}
