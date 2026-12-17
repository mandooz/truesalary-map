import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const CITIES_PATH = path.join(ROOT, 'src', 'data', 'cities.json');
const FX_PATH = path.join(ROOT, 'src', 'data', 'fx-rates.json');
const PAIRS_PATH = path.join(ROOT, 'src', 'data', 'featured-pairs.json');

const VALID_REGIONS = new Set([
  'MENA',
  'Europe',
  'North America',
  'Asia-Pacific',
  'Latin America',
]);

const errors = [];

function fail(msg) {
  errors.push(msg);
}

function assertPositiveNumber(val, label) {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) {
    fail(`${label} must be a positive finite number (got ${val})`);
  }
}

function assertNonNegativeNumber(val, label) {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
    fail(`${label} must be a non-negative finite number (got ${val})`);
  }
}

function main() {
  const cities = JSON.parse(fs.readFileSync(CITIES_PATH, 'utf8'));
  const fx = JSON.parse(fs.readFileSync(FX_PATH, 'utf8'));
  const pairs = JSON.parse(fs.readFileSync(PAIRS_PATH, 'utf8'));

  if (!Array.isArray(cities) || cities.length < 32) {
    fail(`Expected at least 32 cities in cities.json, found ${cities?.length ?? 0}`);
  }

  // Validate FX file
  if (fx.base !== 'USD') {
    fail(`fx-rates.json base must be "USD" (got ${fx.base})`);
  }
  if (!fx.updatedAt || Number.isNaN(new Date(fx.updatedAt).getTime())) {
    fail(`fx-rates.json updatedAt is missing or invalid ISO date`);
  }
  if (!fx.rates || fx.rates.USD !== 1) {
    fail(`fx-rates.json must include rates.USD === 1`);
  }

  const citySlugs = new Set();

  for (const city of cities) {
    const tag = `City[${city.slug || 'UNKNOWN'}]`;
    if (!city.slug || !/^[a-z0-9-]+$/.test(city.slug)) {
      fail(`${tag}: invalid slug`);
    } else if (citySlugs.has(city.slug)) {
      fail(`${tag}: duplicate slug`);
    }
    citySlugs.add(city.slug);

    for (const field of ['name', 'country', 'currency', 'currencySymbol', 'visaEaseNote']) {
      if (typeof city[field] !== 'string' || city[field].trim().length === 0) {
        fail(`${tag}: missing required string field "${field}"`);
      }
    }

    if (!VALID_REGIONS.has(city.region)) {
      fail(`${tag}: invalid region "${city.region}"`);
    }

    assertPositiveNumber(city.benchmarkAnnualLocal, `${tag}.benchmarkAnnualLocal`);
    assertNonNegativeNumber(city.socialRatePct, `${tag}.socialRatePct`);
    assertNonNegativeNumber(city.socialCapAnnualLocal, `${tag}.socialCapAnnualLocal`);
    assertPositiveNumber(city.rent1brCenterLocal, `${tag}.rent1brCenterLocal`);
    assertPositiveNumber(city.rent1brSuburbLocal, `${tag}.rent1brSuburbLocal`);
    assertPositiveNumber(city.rent3brFamilyLocal, `${tag}.rent3brFamilyLocal`);
    assertPositiveNumber(city.monthlyFoodTransportSingleLocal, `${tag}.monthlyFoodTransportSingleLocal`);
    assertPositiveNumber(city.monthlyHealthcareSingleLocal, `${tag}.monthlyHealthcareSingleLocal`);
    assertNonNegativeNumber(city.inflationPct, `${tag}.inflationPct`);

    if (
      typeof city.remoteFriendlyScore !== 'number' ||
      city.remoteFriendlyScore < 1 ||
      city.remoteFriendlyScore > 100
    ) {
      fail(`${tag}: remoteFriendlyScore must be 1..100 (got ${city.remoteFriendlyScore})`);
    }

    if (!Array.isArray(city.highlights) || city.highlights.length !== 3) {
      fail(`${tag}: highlights must contain exactly 3 strings`);
    } else {
      city.highlights.forEach((h, i) => {
        if (typeof h !== 'string' || h.trim().length < 10) {
          fail(`${tag}: highlights[${i}] is too short or invalid`);
        }
      });
    }

    // Validate tax brackets
    if (!Array.isArray(city.taxBrackets) || city.taxBrackets.length === 0) {
      fail(`${tag}: taxBrackets must be a non-empty array`);
    } else {
      let prevUpper = 0;
      city.taxBrackets.forEach((b, idx) => {
        if (typeof b.rate !== 'number' || !Number.isFinite(b.rate) || b.rate < 0 || b.rate > 0.75) {
          fail(`${tag}.taxBrackets[${idx}].rate out of bounds (${b.rate})`);
        }
        const isLast = idx === city.taxBrackets.length - 1;
        if (isLast) {
          if (b.upToAnnualLocal !== null) {
            fail(`${tag}.taxBrackets[${idx}]: final bracket must have upToAnnualLocal: null`);
          }
        } else {
          if (typeof b.upToAnnualLocal !== 'number' || b.upToAnnualLocal <= prevUpper) {
            fail(`${tag}.taxBrackets[${idx}]: upToAnnualLocal (${b.upToAnnualLocal}) must exceed previous (${prevUpper})`);
          }
          prevUpper = b.upToAnnualLocal;
        }
      });
    }

    // Validate FX currency presence
    const fxVal = fx.rates[city.currency];
    if (typeof fxVal !== 'number' || !Number.isFinite(fxVal) || fxVal <= 0) {
      fail(`${tag}: currency "${city.currency}" missing or invalid in fx-rates.json`);
    }

    // Rent hierarchy sanity check
    if (city.rent1brSuburbLocal > city.rent1brCenterLocal) {
      fail(`${tag}: rent1brSuburbLocal (${city.rent1brSuburbLocal}) exceeds rent1brCenterLocal (${city.rent1brCenterLocal})`);
    }
    if (city.rent3brFamilyLocal < city.rent1brCenterLocal) {
      fail(`${tag}: rent3brFamilyLocal (${city.rent3brFamilyLocal}) is less than rent1brCenterLocal (${city.rent1brCenterLocal})`);
    }
  }

  // Validate featured pairs
  if (!Array.isArray(pairs) || pairs.length < 24) {
    fail(`Expected at least 24 featured pairs, found ${pairs?.length ?? 0}`);
  }

  const pairSlugs = new Set();
  for (const pair of pairs) {
    const tag = `Pair[${pair.slug || 'UNKNOWN'}]`;
    if (!pair.slug || !/^[a-z0-9-]+$/.test(pair.slug)) {
      fail(`${tag}: invalid slug`);
    } else if (pairSlugs.has(pair.slug)) {
      fail(`${tag}: duplicate pair slug`);
    }
    pairSlugs.add(pair.slug);

    if (!citySlugs.has(pair.cityA)) {
      fail(`${tag}: cityA "${pair.cityA}" not found in cities.json`);
    }
    if (!citySlugs.has(pair.cityB)) {
      fail(`${tag}: cityB "${pair.cityB}" not found in cities.json`);
    }
    if (pair.cityA === pair.cityB) {
      fail(`${tag}: cityA and cityB cannot be the same city`);
    }
    assertPositiveNumber(pair.defaultSalaryA, `${tag}.defaultSalaryA`);
    assertPositiveNumber(pair.defaultSalaryB, `${tag}.defaultSalaryB`);
    if (!pair.headline || pair.headline.trim().length < 10) {
      fail(`${tag}: headline missing or too short`);
    }
    if (!pair.angle || pair.angle.trim().length < 15) {
      fail(`${tag}: angle missing or too short`);
    }
  }

  if (errors.length > 0) {
    console.error(`[verify-health] FAILED with ${errors.length} error(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `[verify-health] PASS: ${cities.length} cities, ${Object.keys(fx.rates).length} FX rates (updated ${fx.updatedAt}), and ${pairs.length} featured pairs verified.`
  );
}

main();
