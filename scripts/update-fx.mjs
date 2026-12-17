import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const CITIES_PATH = path.join(ROOT, 'src', 'data', 'cities.json');
const FX_PATH = path.join(ROOT, 'src', 'data', 'fx-rates.json');
const FX_API_URL = 'https://open.er-api.com/v6/latest/USD';

async function main() {
  const cities = JSON.parse(fs.readFileSync(CITIES_PATH, 'utf8'));
  const requiredCurrencies = new Set(['USD', 'EUR', 'GBP']);
  for (const city of cities) {
    requiredCurrencies.add(city.currency);
  }

  console.log(`Fetching live FX rates from ${FX_API_URL}...`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  let response;
  try {
    response = await fetch(FX_API_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(`FX API HTTP error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  if (data.result !== 'success' || !data.rates || typeof data.rates !== 'object') {
    throw new Error(`Unexpected FX API response payload: ${JSON.stringify(data).slice(0, 200)}`);
  }

  const missing = [];
  const filteredRates = {};
  const sortedCodes = Array.from(requiredCurrencies).sort();

  for (const code of sortedCodes) {
    const val = data.rates[code];
    if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) {
      missing.push(code);
    } else {
      filteredRates[code] = Number(val.toFixed(6));
    }
  }

  if (missing.length > 0) {
    throw new Error(`Missing or invalid FX rates for currencies: ${missing.join(', ')}`);
  }

  const output = {
    base: 'USD',
    source: FX_API_URL,
    updatedAt: new Date().toISOString(),
    rates: filteredRates,
  };

  fs.writeFileSync(FX_PATH, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(
    `Updated ${Object.keys(filteredRates).length} currencies in src/data/fx-rates.json (updatedAt=${output.updatedAt}).`
  );
  console.log(
    `Sample rates (1 USD): EUR=${filteredRates.EUR}, GBP=${filteredRates.GBP}, AED=${filteredRates.AED}, SAR=${filteredRates.SAR}, EGP=${filteredRates.EGP}, CHF=${filteredRates.CHF}, SGD=${filteredRates.SGD}`
  );
}

main().catch((err) => {
  console.error('[update-fx] FAILED:', err.message);
  process.exit(1);
});
