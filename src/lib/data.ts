import citiesRaw from '../data/cities.json';
import fxRatesRaw from '../data/fx-rates.json';
import featuredPairsRaw from '../data/featured-pairs.json';
import type { CityData, FeaturedPair, FxRatesData, RegionName } from './types';

export const CITIES: CityData[] = citiesRaw as CityData[];
export const FX_RATES: FxRatesData = fxRatesRaw as FxRatesData;
export const FEATURED_PAIRS: FeaturedPair[] = featuredPairsRaw as FeaturedPair[];

export const CITY_MAP: Record<string, CityData> = Object.fromEntries(
  CITIES.map((city) => [city.slug, city])
);

export const REGIONS: RegionName[] = [
  'MENA',
  'Europe',
  'North America',
  'Asia-Pacific',
  'Latin America',
];

export function getCityBySlug(slug: string): CityData {
  const city = CITY_MAP[slug];
  if (!city) {
    throw new Error(`Unknown city slug: ${slug}`);
  }
  return city;
}

export function getPairsForCity(citySlug: string): FeaturedPair[] {
  return FEATURED_PAIRS.filter(
    (pair) => pair.cityA === citySlug || pair.cityB === citySlug
  );
}

export function getAllCurrencies(): string[] {
  const set = new Set<string>(['USD', 'EUR', 'GBP']);
  for (const city of CITIES) {
    set.add(city.currency);
  }
  return Array.from(set);
}
