import type {
  CityData,
  FxRatesData,
  HouseholdSize,
  HousingTier,
  LifestyleTier,
  OfferCalculationResult,
  OfferInput,
} from './types';

export const LIFESTYLE_MULTIPLIERS: Record<LifestyleTier, number> = {
  frugal: 0.8,
  balanced: 1.0,
  comfortable: 1.3,
};

export const HOUSEHOLD_LIVING_MULTIPLIERS: Record<HouseholdSize, number> = {
  single: 1.0,
  couple: 1.65,
  family_2_kids: 2.35,
};

export const HOUSEHOLD_HEALTH_MULTIPLIERS: Record<HouseholdSize, number> = {
  single: 1.0,
  couple: 1.85,
  family_2_kids: 2.6,
};

export const HOUSING_LABELS: Record<HousingTier, string> = {
  '1br_center': '1BR City Center',
  '1br_suburb': '1BR Outside Center',
  '3br_family': '3BR Family',
};

export const HOUSEHOLD_LABELS: Record<HouseholdSize, string> = {
  single: 'Single',
  couple: 'Couple',
  family_2_kids: 'Family + 2 Kids',
};

export const LIFESTYLE_LABELS: Record<LifestyleTier, string> = {
  frugal: 'Frugal (0.8x)',
  balanced: 'Balanced (1.0x)',
  comfortable: 'Comfortable (1.3x)',
};

export function getFxRate(fx: FxRatesData, currency: string): number {
  const rate = fx.rates[currency];
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
    return 1;
  }
  return rate;
}

export function calculateProgressiveTax(
  annualGrossLocal: number,
  city: CityData
): number {
  if (annualGrossLocal <= 0) return 0;
  let totalTax = 0;
  let previousUpper = 0;

  for (const bracket of city.taxBrackets) {
    const upper = bracket.upToAnnualLocal ?? Number.POSITIVE_INFINITY;
    if (annualGrossLocal <= previousUpper) break;
    const taxableSlice = Math.min(annualGrossLocal, upper) - previousUpper;
    if (taxableSlice > 0) {
      totalTax += taxableSlice * bracket.rate;
    }
    previousUpper = upper;
  }

  return Math.max(0, totalTax);
}

export function calculateSocialSecurity(
  annualGrossLocal: number,
  city: CityData
): number {
  if (annualGrossLocal <= 0 || city.socialRatePct <= 0) return 0;
  const taxableBase =
    city.socialCapAnnualLocal > 0
      ? Math.min(annualGrossLocal, city.socialCapAnnualLocal)
      : annualGrossLocal;
  return Math.max(0, taxableBase * (city.socialRatePct / 100));
}

export function getMonthlyRentLocal(city: CityData, housing: HousingTier): number {
  switch (housing) {
    case '1br_suburb':
      return city.rent1brSuburbLocal;
    case '3br_family':
      return city.rent3brFamilyLocal;
    case '1br_center':
    default:
      return city.rent1brCenterLocal;
  }
}

export function projectInvestedSavingsUsd(
  monthlySavingsUsd: number,
  years = 5,
  annualReturnRate = 0.07
): { principalUsd: number; projectedUsd: number; growthUsd: number } {
  const months = years * 12;
  const principalUsd = monthlySavingsUsd * months;

  if (monthlySavingsUsd <= 0) {
    return {
      principalUsd,
      projectedUsd: principalUsd,
      growthUsd: 0,
    };
  }

  const monthlyRate = annualReturnRate / 12;
  const futureValue =
    monthlySavingsUsd * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate);

  return {
    principalUsd,
    projectedUsd: futureValue,
    growthUsd: futureValue - principalUsd,
  };
}

export function calculateOffer(
  input: OfferInput,
  city: CityData,
  fx: FxRatesData
): OfferCalculationResult {
  const safeGross = Number.isFinite(input.grossAmount) && input.grossAmount > 0 ? input.grossAmount : 0;
  const annualGrossOfferCurrency =
    input.payPeriod === 'monthly' ? safeGross * 12 : safeGross;

  const fxRateOfferToUsd = getFxRate(fx, input.offerCurrency);
  const fxRateCityToUsd = getFxRate(fx, city.currency);

  const annualGrossUsd = annualGrossOfferCurrency / fxRateOfferToUsd;
  const annualGrossLocal = annualGrossUsd * fxRateCityToUsd;
  const monthlyGrossLocal = annualGrossLocal / 12;
  const monthlyGrossUsd = annualGrossUsd / 12;

  const annualIncomeTaxLocal = calculateProgressiveTax(annualGrossLocal, city);
  const annualSocialLocal = calculateSocialSecurity(annualGrossLocal, city);
  const annualTotalDeductionsLocal = annualIncomeTaxLocal + annualSocialLocal;

  const effectiveTaxPct =
    annualGrossLocal > 0 ? (annualIncomeTaxLocal / annualGrossLocal) * 100 : 0;
  const effectiveSocialPct =
    annualGrossLocal > 0 ? (annualSocialLocal / annualGrossLocal) * 100 : 0;
  const effectiveTotalDeductionPct =
    annualGrossLocal > 0 ? (annualTotalDeductionsLocal / annualGrossLocal) * 100 : 0;

  const annualNetLocal = Math.max(0, annualGrossLocal - annualTotalDeductionsLocal);
  const monthlyNetLocal = annualNetLocal / 12;
  const monthlyNetUsd = monthlyNetLocal / fxRateCityToUsd;

  const monthlyRentLocal = getMonthlyRentLocal(city, input.housing);
  const livingMultiplier =
    HOUSEHOLD_LIVING_MULTIPLIERS[input.household] *
    LIFESTYLE_MULTIPLIERS[input.lifestyle];
  const healthMultiplier = HOUSEHOLD_HEALTH_MULTIPLIERS[input.household];

  const monthlyLivingLocal =
    city.monthlyFoodTransportSingleLocal * livingMultiplier;
  const monthlyHealthLocal =
    city.monthlyHealthcareSingleLocal * healthMultiplier;
  const monthlyTotalCostLocal =
    monthlyRentLocal + monthlyLivingLocal + monthlyHealthLocal;

  const monthlyRentUsd = monthlyRentLocal / fxRateCityToUsd;
  const monthlyLivingUsd = monthlyLivingLocal / fxRateCityToUsd;
  const monthlyHealthUsd = monthlyHealthLocal / fxRateCityToUsd;
  const monthlyTotalCostUsd = monthlyTotalCostLocal / fxRateCityToUsd;

  const monthlySavingsLocal = monthlyNetLocal - monthlyTotalCostLocal;
  const monthlySavingsUsd = monthlySavingsLocal / fxRateCityToUsd;
  const annualSavingsLocal = monthlySavingsLocal * 12;
  const annualSavingsUsd = monthlySavingsUsd * 12;

  const savingsRatePct =
    monthlyNetLocal > 0 ? (monthlySavingsLocal / monthlyNetLocal) * 100 : 0;

  const projection = projectInvestedSavingsUsd(monthlySavingsUsd, 5, 0.07);

  return {
    input,
    city,
    fxRateOfferToUsd,
    fxRateCityToUsd,
    annualGrossOfferCurrency,
    annualGrossLocal,
    annualGrossUsd,
    monthlyGrossLocal,
    monthlyGrossUsd,
    annualIncomeTaxLocal,
    annualSocialLocal,
    annualTotalDeductionsLocal,
    effectiveTaxPct,
    effectiveSocialPct,
    effectiveTotalDeductionPct,
    annualNetLocal,
    monthlyNetLocal,
    monthlyNetUsd,
    monthlyRentLocal,
    monthlyRentUsd,
    monthlyLivingLocal,
    monthlyLivingUsd,
    monthlyHealthLocal,
    monthlyHealthUsd,
    monthlyTotalCostLocal,
    monthlyTotalCostUsd,
    monthlySavingsLocal,
    monthlySavingsUsd,
    annualSavingsLocal,
    annualSavingsUsd,
    savingsRatePct,
    fiveYearPrincipalUsd: projection.principalUsd,
    fiveYearProjectedUsd: projection.projectedUsd,
    fiveYearGrowthUsd: projection.growthUsd,
  };
}

export function findWinner(results: OfferCalculationResult[]): {
  winner: OfferCalculationResult;
  runnerUp: OfferCalculationResult | null;
  annualDeltaUsd: number;
  fiveYearDeltaUsd: number;
  isTie: boolean;
} {
  const sorted = [...results].sort(
    (a, b) => b.monthlySavingsUsd - a.monthlySavingsUsd
  );
  const winner = sorted[0];
  const runnerUp = sorted.length > 1 ? sorted[1] : null;
  const annualDeltaUsd = runnerUp
    ? winner.annualSavingsUsd - runnerUp.annualSavingsUsd
    : 0;
  const fiveYearDeltaUsd = runnerUp
    ? winner.fiveYearProjectedUsd - runnerUp.fiveYearProjectedUsd
    : 0;
  const isTie = runnerUp !== null && Math.abs(annualDeltaUsd) < 50;

  return { winner, runnerUp, annualDeltaUsd, fiveYearDeltaUsd, isTie };
}
