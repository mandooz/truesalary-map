export interface TaxBracket {
  upToAnnualLocal: number | null;
  rate: number;
}

export type RegionName =
  | 'MENA'
  | 'Europe'
  | 'North America'
  | 'Asia-Pacific'
  | 'Latin America';

export interface CityData {
  slug: string;
  name: string;
  country: string;
  region: RegionName;
  currency: string;
  currencySymbol: string;
  benchmarkAnnualLocal: number;
  taxBrackets: TaxBracket[];
  socialRatePct: number;
  socialCapAnnualLocal: number;
  rent1brCenterLocal: number;
  rent1brSuburbLocal: number;
  rent3brFamilyLocal: number;
  monthlyFoodTransportSingleLocal: number;
  monthlyHealthcareSingleLocal: number;
  inflationPct: number;
  visaEaseNote: string;
  remoteFriendlyScore: number;
  highlights: [string, string, string];
}

export interface FxRatesData {
  base: 'USD';
  source: string;
  updatedAt: string;
  rates: Record<string, number>;
}

export interface FeaturedPair {
  slug: string;
  cityA: string;
  cityB: string;
  defaultSalaryA: number;
  defaultSalaryB: number;
  headline: string;
  angle: string;
}

export type PayPeriod = 'annual' | 'monthly';
export type HousingTier = '1br_center' | '1br_suburb' | '3br_family';
export type HouseholdSize = 'single' | 'couple' | 'family_2_kids';
export type LifestyleTier = 'frugal' | 'balanced' | 'comfortable';

export interface OfferInput {
  id: string;
  label: string;
  citySlug: string;
  grossAmount: number;
  offerCurrency: string;
  payPeriod: PayPeriod;
  housing: HousingTier;
  household: HouseholdSize;
  lifestyle: LifestyleTier;
  isRemoteForeign: boolean;
}

export interface OfferCalculationResult {
  input: OfferInput;
  city: CityData;
  fxRateOfferToUsd: number;
  fxRateCityToUsd: number;
  annualGrossOfferCurrency: number;
  annualGrossLocal: number;
  annualGrossUsd: number;
  monthlyGrossLocal: number;
  monthlyGrossUsd: number;
  annualIncomeTaxLocal: number;
  annualSocialLocal: number;
  annualTotalDeductionsLocal: number;
  effectiveTaxPct: number;
  effectiveSocialPct: number;
  effectiveTotalDeductionPct: number;
  annualNetLocal: number;
  monthlyNetLocal: number;
  monthlyNetUsd: number;
  monthlyRentLocal: number;
  monthlyRentUsd: number;
  monthlyLivingLocal: number;
  monthlyLivingUsd: number;
  monthlyHealthLocal: number;
  monthlyHealthUsd: number;
  monthlyTotalCostLocal: number;
  monthlyTotalCostUsd: number;
  monthlySavingsLocal: number;
  monthlySavingsUsd: number;
  annualSavingsLocal: number;
  annualSavingsUsd: number;
  savingsRatePct: number;
  fiveYearPrincipalUsd: number;
  fiveYearProjectedUsd: number;
  fiveYearGrowthUsd: number;
}
