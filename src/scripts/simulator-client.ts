import {
  HOUSING_LABELS,
  HOUSEHOLD_LABELS,
  LIFESTYLE_LABELS,
  calculateOffer,
  findWinner,
  getFxRate,
} from '../lib/calculator';
import {
  formatLocalCurrency,
  formatPercent,
  formatUsd,
} from '../lib/format';
import type {
  CityData,
  FxRatesData,
  HouseholdSize,
  HousingTier,
  LifestyleTier,
  OfferCalculationResult,
  OfferInput,
  PayPeriod,
  RegionName,
} from '../lib/types';
import { downloadComparisonCardPng } from './canvas-card';

export interface SimulatorPayload {
  cities: CityData[];
  fx: FxRatesData;
  currencies: string[];
  initialOffers: OfferInput[];
  presets?: Array<{
    label: string;
    offers: OfferInput[];
  }>;
}

const REGION_ORDER: RegionName[] = [
  'MENA',
  'Europe',
  'North America',
  'Asia-Pacific',
  'Latin America',
];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCityOptionsHtml(cities: CityData[], selectedSlug: string): string {
  return REGION_ORDER.map((region) => {
    const group = cities.filter((c) => c.region === region);
    if (group.length === 0) return '';
    const options = group
      .map(
        (c) =>
          `<option value="${escapeHtml(c.slug)}"${c.slug === selectedSlug ? ' selected' : ''}>${escapeHtml(c.name)}, ${escapeHtml(c.country)} (${escapeHtml(c.currency)})</option>`
      )
      .join('');
    return `<optgroup label="${escapeHtml(region)}">${options}</optgroup>`;
  }).join('');
}

function buildCurrencyOptionsHtml(
  currencies: string[],
  selectedCurrency: string
): string {
  return currencies
    .map(
      (cur) =>
        `<option value="${escapeHtml(cur)}"${cur === selectedCurrency ? ' selected' : ''}>${escapeHtml(cur)}</option>`
    )
    .join('');
}

export function initSimulators(): void {
  const roots = document.querySelectorAll<HTMLElement>('[data-tsm-simulator]');

  roots.forEach((root) => {
    const dataScript = root.querySelector<HTMLScriptElement>(
      'script[data-tsm-payload]'
    );
    if (!dataScript || !dataScript.textContent) return;

    const payload = JSON.parse(dataScript.textContent) as SimulatorPayload;
    const cityMap = new Map<string, CityData>(
      payload.cities.map((c) => [c.slug, c])
    );

    let offers: OfferInput[] = payload.initialOffers.map((o) => ({ ...o }));
    let latestResults: OfferCalculationResult[] = [];

    const offersGrid = root.querySelector<HTMLElement>('[data-sim-offers]');
    const winnerSlot = root.querySelector<HTMLElement>('[data-sim-winner]');
    const chartSlot = root.querySelector<HTMLElement>('[data-sim-chart]');
    const tableSlot = root.querySelector<HTMLElement>('[data-sim-table]');
    const addBtn = root.querySelector<HTMLButtonElement>('[data-sim-add]');
    const syncBtn = root.querySelector<HTMLButtonElement>('[data-sim-sync]');
    const downloadBtn = root.querySelector<HTMLButtonElement>('[data-sim-download]');
    const copyBtn = root.querySelector<HTMLButtonElement>('[data-sim-copy]');
    const presetButtons = root.querySelectorAll<HTMLButtonElement>('[data-sim-preset]');

    function computeAll(): OfferCalculationResult[] {
      return offers.map((offer) => {
        const city = cityMap.get(offer.citySlug) ?? payload.cities[0];
        return calculateOffer(offer, city, payload.fx);
      });
    }

    function renderOutputsOnly(): void {
      latestResults = computeAll();
      const { winner, runnerUp, annualDeltaUsd, fiveYearDeltaUsd, isTie } =
        findWinner(latestResults);

      // Update per-card KPI strips & winner highlight
      if (offersGrid) {
        offersGrid.dataset.count = String(offers.length);
        latestResults.forEach((res) => {
          const card = offersGrid.querySelector<HTMLElement>(
            `[data-offer-id="${res.input.id}"]`
          );
          if (!card) return;
          const isWin =
            latestResults.length > 1 &&
            !isTie &&
            res.input.id === winner.input.id;
          card.classList.toggle('is-winner', isWin);

          const winBadge = card.querySelector<HTMLElement>('[data-card-winner]');
          if (winBadge) {
            winBadge.hidden = !isWin;
          }

          const netEl = card.querySelector<HTMLElement>('[data-card-net]');
          const netSubEl = card.querySelector<HTMLElement>('[data-card-net-sub]');
          const saveEl = card.querySelector<HTMLElement>('[data-card-save]');
          const saveSubEl = card.querySelector<HTMLElement>('[data-card-save-sub]');

          if (netEl) netEl.textContent = `${formatUsd(res.monthlyNetUsd)}/mo`;
          if (netSubEl) {
            netSubEl.textContent = `${formatLocalCurrency(res.monthlyNetLocal, res.city.currency)} • ${formatPercent(res.effectiveTotalDeductionPct)} tax`;
          }
          if (saveEl) {
            saveEl.textContent = `${formatUsd(res.monthlySavingsUsd)}/mo`;
            saveEl.className = `mini-kpi-val ${res.monthlySavingsUsd >= 0 ? 'text-positive' : 'text-negative'}`;
          }
          if (saveSubEl) {
            saveSubEl.textContent = `${formatLocalCurrency(res.monthlySavingsLocal, res.city.currency)}/mo • 5yr: ${formatUsd(res.fiveYearProjectedUsd)}`;
          }
        });
      }

      // Winner Banner
      if (winnerSlot) {
        if (latestResults.length === 1) {
          const single = latestResults[0];
          const cls = single.monthlySavingsUsd >= 0 ? 'badge-positive' : 'badge-negative';
          winnerSlot.innerHTML = `
            <div>
              <span class="badge ${cls}">Offer Reality Snapshot</span>
              <div class="winner-title">${escapeHtml(single.city.name)}: ${formatUsd(single.monthlySavingsUsd)}/mo true savings (${formatUsd(single.annualSavingsUsd)}/yr)</div>
              <div class="winner-sub">
                Invested at 7% annual return, your 5-year portfolio reaches <strong>${formatUsd(single.fiveYearProjectedUsd)}</strong> (${formatUsd(single.fiveYearGrowthUsd)} compound growth).
              </div>
            </div>
          `;
        } else if (runnerUp) {
          const badgeText = isTie
            ? 'Virtual Tie'
            : `Winner • Saves +${formatUsd(annualDeltaUsd)}/yr more`;
          const titleText = isTie
            ? `${winner.city.name} and ${runnerUp.city.name} deliver nearly identical monthly savings`
            : `${winner.input.label} (${winner.city.name}) wins by +${formatUsd(annualDeltaUsd)}/yr`;
          const subText = isTie
            ? `Difference is under $50/yr. Compare visa flexibility, career ceiling, and family benefits below.`
            : `That's +${formatUsd(annualDeltaUsd / 12)}/mo extra cash flow — compounding to a <strong>+${formatUsd(fiveYearDeltaUsd)}</strong> 5-year wealth lead at 7% annual return.`;

          winnerSlot.innerHTML = `
            <div>
              <span class="badge badge-positive">${escapeHtml(badgeText)}</span>
              <div class="winner-title">${escapeHtml(titleText)}</div>
              <div class="winner-sub">${subText}</div>
            </div>
          `;
        }
      }

      // Stacked Cash-Flow Visual Bars
      if (chartSlot) {
        const maxMonthlyGrossUsd = Math.max(
          ...latestResults.map((r) => Math.max(r.monthlyGrossUsd, r.monthlyTotalCostUsd)),
          1
        );

        const barsHtml = latestResults
          .map((res) => {
            const grossUsd = res.monthlyGrossUsd;
            const taxSocialUsd = grossUsd - res.monthlyNetUsd;
            const costUsd = res.monthlyTotalCostUsd;
            const saveUsd = Math.max(0, res.monthlySavingsUsd);
            const deficitUsd = Math.max(0, -res.monthlySavingsUsd);

            const denom = Math.max(maxMonthlyGrossUsd, 1);
            const taxPct = Math.max(0, (taxSocialUsd / denom) * 100);
            const costPct = Math.max(0, (costUsd / denom) * 100);
            const savePct = Math.max(0, (saveUsd / denom) * 100);
            const defPct = Math.max(0, (deficitUsd / denom) * 100);

            return `
              <div class="bar-row">
                <div class="bar-row-top">
                  <span>${escapeHtml(res.input.label)} — ${escapeHtml(res.city.name)}${res.input.isRemoteForeign ? ` <span class="badge badge-teal" style="margin-left:6px;">Remote ${escapeHtml(res.input.offerCurrency)}</span>` : ''}</span>
                  <span class="num ${res.monthlySavingsUsd >= 0 ? 'text-positive' : 'text-negative'}">
                    ${res.monthlySavingsUsd >= 0 ? 'Saves' : 'Deficit'} ${formatUsd(res.monthlySavingsUsd)}/mo
                    <span class="text-muted" style="font-weight:500;">(of ${formatUsd(grossUsd)} gross)</span>
                  </span>
                </div>
                <div class="stacked-bar" role="img" aria-label="${escapeHtml(res.city.name)} cash flow breakdown">
                  ${taxPct > 0 ? `<div class="seg-tax" style="width:${taxPct.toFixed(2)}%" title="Tax & Social: ${formatUsd(taxSocialUsd)}/mo"></div>` : ''}
                  ${costPct > 0 ? `<div class="seg-cost" style="width:${costPct.toFixed(2)}%" title="Living Costs: ${formatUsd(costUsd)}/mo"></div>` : ''}
                  ${savePct > 0 ? `<div class="seg-save" style="width:${savePct.toFixed(2)}%" title="Net Savings: ${formatUsd(saveUsd)}/mo"></div>` : ''}
                  ${defPct > 0 ? `<div class="seg-deficit" style="width:${defPct.toFixed(2)}%" title="Monthly Deficit: -${formatUsd(deficitUsd)}/mo"></div>` : ''}
                </div>
              </div>
            `;
          })
          .join('');

        chartSlot.innerHTML = `
          <div class="chart-grid">${barsHtml}</div>
          <div class="chart-legend">
            <span class="legend-item"><span class="legend-dot seg-tax"></span>Income Tax &amp; Social</span>
            <span class="legend-item"><span class="legend-dot seg-cost"></span>Rent, Living &amp; Health</span>
            <span class="legend-item"><span class="legend-dot seg-save"></span>True Net Monthly Savings</span>
            <span class="legend-item"><span class="legend-dot seg-deficit"></span>Monthly Shortfall</span>
          </div>
        `;
      }

      // Full Side-by-Side Comparison Table
      if (tableSlot) {
        const headers = latestResults
          .map(
            (r) =>
              `<th class="text-right">${escapeHtml(r.input.label)}<br><span style="color:var(--text);font-size:0.84rem;text-transform:none;">${escapeHtml(r.city.name)}</span></th>`
          )
          .join('');

        const makeRow = (
          label: string,
          cells: string[],
          highlight = false
        ): string =>
          `<tr${highlight ? ' style="background:var(--accent-soft);font-weight:800;"' : ''}><td>${label}</td>${cells
            .map((c) => `<td class="text-right num">${c}</td>`)
            .join('')}</tr>`;

        const rowsHtml = [
          makeRow(
            'Annual Gross Salary',
            latestResults.map(
              (r) =>
                `<strong>${formatUsd(r.annualGrossUsd)}</strong><div class="text-muted" style="font-size:0.78rem;">${formatLocalCurrency(r.annualGrossOfferCurrency, r.input.offerCurrency)}</div>`
            )
          ),
          makeRow(
            'Income Tax (Annual)',
            latestResults.map(
              (r) =>
                `<span style="color:var(--warning);">${formatUsd(-r.annualIncomeTaxLocal / r.fxRateCityToUsd)}</span><div class="text-muted" style="font-size:0.78rem;">${formatPercent(r.effectiveTaxPct)} eff.</div>`
            )
          ),
          makeRow(
            'Social Security / Payroll (Annual)',
            latestResults.map(
              (r) =>
                `<span style="color:var(--warning);">${formatUsd(-r.annualSocialLocal / r.fxRateCityToUsd)}</span><div class="text-muted" style="font-size:0.78rem;">${formatPercent(r.effectiveSocialPct)} eff.</div>`
            )
          ),
          makeRow(
            '<strong>Net Take-Home / Month</strong>',
            latestResults.map(
              (r) =>
                `<strong>${formatUsd(r.monthlyNetUsd)}</strong><div class="text-muted" style="font-size:0.78rem;">${formatLocalCurrency(r.monthlyNetLocal, r.city.currency)}</div>`
            )
          ),
          makeRow(
            'Monthly Rent',
            latestResults.map(
              (r) =>
                `-${formatUsd(r.monthlyRentUsd)}<div class="text-muted" style="font-size:0.78rem;">${HOUSING_LABELS[r.input.housing]} • ${formatLocalCurrency(r.monthlyRentLocal, r.city.currency)}</div>`
            )
          ),
          makeRow(
            'Food, Utilities &amp; Transport',
            latestResults.map(
              (r) =>
                `-${formatUsd(r.monthlyLivingUsd)}<div class="text-muted" style="font-size:0.78rem;">${HOUSEHOLD_LABELS[r.input.household]} • ${LIFESTYLE_LABELS[r.input.lifestyle]}</div>`
            )
          ),
          makeRow(
            'Monthly Healthcare',
            latestResults.map(
              (r) =>
                `-${formatUsd(r.monthlyHealthUsd)}<div class="text-muted" style="font-size:0.78rem;">${formatLocalCurrency(r.monthlyHealthLocal, r.city.currency)}</div>`
            )
          ),
          makeRow(
            '<strong>TRUE Net Monthly Savings</strong>',
            latestResults.map(
              (r) =>
                `<span class="${r.monthlySavingsUsd >= 0 ? 'text-positive' : 'text-negative'}" style="font-size:1.05rem;">${formatUsd(r.monthlySavingsUsd, true)}/mo</span><div class="text-muted" style="font-size:0.78rem;">${formatLocalCurrency(r.monthlySavingsLocal, r.city.currency)} • ${formatPercent(r.savingsRatePct)} of net</div>`
            ),
            true
          ),
          makeRow(
            'Annual Net Savings (USD)',
            latestResults.map(
              (r) =>
                `<strong class="${r.annualSavingsUsd >= 0 ? 'text-positive' : 'text-negative'}">${formatUsd(r.annualSavingsUsd, true)}/yr</strong>`
            )
          ),
          makeRow(
            '<strong>5-Year Invested Savings (@ 7% CAGR)</strong>',
            latestResults.map(
              (r) =>
                `<strong class="${r.fiveYearProjectedUsd >= 0 ? 'text-positive' : 'text-negative'}" style="font-size:1.02rem;">${formatUsd(r.fiveYearProjectedUsd)}</strong><div class="text-muted" style="font-size:0.78rem;">Principal ${formatUsd(r.fiveYearPrincipalUsd)} + ${formatUsd(r.fiveYearGrowthUsd)} growth</div>`
            )
          ),
        ].join('');

        tableSlot.innerHTML = `
          <table>
            <thead>
              <tr>
                <th>Cash-Flow Metric</th>
                ${headers}
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        `;
      }

      if (addBtn) {
        addBtn.hidden = offers.length >= 3;
        addBtn.textContent =
          offers.length === 1
            ? '+ Compare Against 2nd City'
            : '+ Add 3rd Offer';
      }
      if (syncBtn) {
        syncBtn.hidden = offers.length < 2;
      }
    }

    function renderOfferCards(): void {
      if (!offersGrid) return;
      offersGrid.dataset.count = String(offers.length);

      offersGrid.innerHTML = offers
        .map((offer, idx) => {
          const city = cityMap.get(offer.citySlug) ?? payload.cities[0];
          const canRemove = offers.length > 1;
          return `
            <div class="offer-card" data-offer-id="${escapeHtml(offer.id)}" data-offer-idx="${idx}">
              <div class="offer-card-head">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="offer-tag">${escapeHtml(offer.label)}</span>
                  <span class="badge badge-positive" data-card-winner hidden>★ Winner</span>
                </div>
                ${
                  canRemove
                    ? `<button type="button" class="btn btn-ghost btn-sm" data-remove-offer="${idx}" aria-label="Remove ${escapeHtml(offer.label)}">Remove</button>`
                    : ''
                }
              </div>

              <div class="field">
                <label for="city-${root.id}-${idx}">Living City</label>
                <select id="city-${root.id}-${idx}" class="select" data-field="citySlug">
                  ${buildCityOptionsHtml(payload.cities, offer.citySlug)}
                </select>
              </div>

              <label class="remote-toggle-box${offer.isRemoteForeign ? ' is-on' : ''}">
                <div>
                  <div class="remote-toggle-title">Remote Job in USD/EUR while living in ${escapeHtml(city.name)}</div>
                  <div class="remote-toggle-sub">Earn hard currency, pay ${escapeHtml(city.name)} living costs &amp; local tax</div>
                </div>
                <input type="checkbox" class="switch-input" data-field="isRemoteForeign"${offer.isRemoteForeign ? ' checked' : ''} />
              </label>

              <div class="field">
                <label for="gross-${root.id}-${idx}">Gross Offer Amount</label>
                <div class="input-row">
                  <input
                    id="gross-${root.id}-${idx}"
                    type="number"
                    min="0"
                    step="500"
                    class="input num"
                    data-field="grossAmount"
                    value="${Math.round(offer.grossAmount)}"
                  />
                  <select class="select" style="width:94px;" data-field="offerCurrency" aria-label="Offer Currency">
                    ${buildCurrencyOptionsHtml(payload.currencies, offer.offerCurrency)}
                  </select>
                </div>
              </div>

              <div class="offer-grid-2">
                <div class="field">
                  <label for="period-${root.id}-${idx}">Pay Period</label>
                  <select id="period-${root.id}-${idx}" class="select" data-field="payPeriod">
                    <option value="annual"${offer.payPeriod === 'annual' ? ' selected' : ''}>Annual</option>
                    <option value="monthly"${offer.payPeriod === 'monthly' ? ' selected' : ''}>Monthly</option>
                  </select>
                </div>
                <div class="field">
                  <label for="housing-${root.id}-${idx}">Housing</label>
                  <select id="housing-${root.id}-${idx}" class="select" data-field="housing">
                    <option value="1br_center"${offer.housing === '1br_center' ? ' selected' : ''}>1BR City Center</option>
                    <option value="1br_suburb"${offer.housing === '1br_suburb' ? ' selected' : ''}>1BR Outside Center</option>
                    <option value="3br_family"${offer.housing === '3br_family' ? ' selected' : ''}>3BR Family</option>
                  </select>
                </div>
              </div>

              <div class="offer-grid-2">
                <div class="field">
                  <label for="household-${root.id}-${idx}">Household</label>
                  <select id="household-${root.id}-${idx}" class="select" data-field="household">
                    <option value="single"${offer.household === 'single' ? ' selected' : ''}>Single</option>
                    <option value="couple"${offer.household === 'couple' ? ' selected' : ''}>Couple</option>
                    <option value="family_2_kids"${offer.household === 'family_2_kids' ? ' selected' : ''}>Family + 2 Kids</option>
                  </select>
                </div>
                <div class="field">
                  <label for="lifestyle-${root.id}-${idx}">Lifestyle</label>
                  <select id="lifestyle-${root.id}-${idx}" class="select" data-field="lifestyle">
                    <option value="frugal"${offer.lifestyle === 'frugal' ? ' selected' : ''}>Frugal (0.8x)</option>
                    <option value="balanced"${offer.lifestyle === 'balanced' ? ' selected' : ''}>Balanced (1.0x)</option>
                    <option value="comfortable"${offer.lifestyle === 'comfortable' ? ' selected' : ''}>Comfortable (1.3x)</option>
                  </select>
                </div>
              </div>

              <div class="offer-metrics-strip">
                <div class="mini-kpi">
                  <div class="mini-kpi-label">Net Take-Home</div>
                  <div class="mini-kpi-val" data-card-net>--</div>
                  <div class="mini-kpi-sub" data-card-net-sub>--</div>
                </div>
                <div class="mini-kpi">
                  <div class="mini-kpi-label">True Net Savings</div>
                  <div class="mini-kpi-val" data-card-save>--</div>
                  <div class="mini-kpi-sub" data-card-save-sub>--</div>
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      // Attach listeners
      offersGrid.querySelectorAll<HTMLElement>('.offer-card').forEach((card) => {
        const idx = Number(card.dataset.offerIdx);
        card
          .querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-field]')
          .forEach((control) => {
            const eventName = control.tagName === 'INPUT' && control.type === 'number' ? 'input' : 'change';
            control.addEventListener(eventName, () => {
              const field = control.dataset.field as keyof OfferInput;
              const current = offers[idx];
              if (!current) return;

              if (field === 'citySlug') {
                const nextCity = cityMap.get(control.value);
                if (!nextCity) return;
                current.citySlug = nextCity.slug;
                if (!current.isRemoteForeign) {
                  current.offerCurrency = nextCity.currency;
                  current.grossAmount =
                    current.payPeriod === 'monthly'
                      ? Math.round(nextCity.benchmarkAnnualLocal / 12)
                      : nextCity.benchmarkAnnualLocal;
                }
                renderOfferCards();
                return;
              }

              if (field === 'isRemoteForeign' && control instanceof HTMLInputElement) {
                const city = cityMap.get(current.citySlug) ?? payload.cities[0];
                current.isRemoteForeign = control.checked;
                if (control.checked) {
                  const prevRate = getFxRate(payload.fx, current.offerCurrency);
                  const usdEquiv = current.grossAmount / prevRate;
                  current.offerCurrency =
                    current.offerCurrency === 'EUR' ? 'EUR' : 'USD';
                  const defaultRemote =
                    current.payPeriod === 'monthly' ? 6500 : 80000;
                  current.grossAmount =
                    usdEquiv >= (current.payPeriod === 'monthly' ? 2500 : 30000)
                      ? Math.round(usdEquiv / 500) * 500
                      : defaultRemote;
                } else {
                  current.offerCurrency = city.currency;
                  current.grossAmount =
                    current.payPeriod === 'monthly'
                      ? Math.round(city.benchmarkAnnualLocal / 12)
                      : city.benchmarkAnnualLocal;
                }
                renderOfferCards();
                return;
              }

              if (field === 'grossAmount') {
                const parsed = Number.parseFloat(control.value);
                current.grossAmount = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
                renderOutputsOnly();
                return;
              }

              if (field === 'offerCurrency') {
                current.offerCurrency = control.value;
                const city = cityMap.get(current.citySlug) ?? payload.cities[0];
                current.isRemoteForeign =
                  control.value !== city.currency &&
                  (control.value === 'USD' || control.value === 'EUR');
                renderOfferCards();
                return;
              }

              if (field === 'payPeriod') {
                const nextPeriod = control.value as PayPeriod;
                if (nextPeriod !== current.payPeriod) {
                  current.grossAmount =
                    nextPeriod === 'monthly'
                      ? Math.round(current.grossAmount / 12)
                      : Math.round(current.grossAmount * 12);
                  current.payPeriod = nextPeriod;
                  renderOfferCards();
                  return;
                }
              }

              if (field === 'housing') {
                current.housing = control.value as HousingTier;
                renderOutputsOnly();
                return;
              }

              if (field === 'household') {
                current.household = control.value as HouseholdSize;
                renderOutputsOnly();
                return;
              }

              if (field === 'lifestyle') {
                current.lifestyle = control.value as LifestyleTier;
                renderOutputsOnly();
              }
            });
          });

        const removeBtn = card.querySelector<HTMLButtonElement>('[data-remove-offer]');
        removeBtn?.addEventListener('click', () => {
          if (offers.length <= 1) return;
          offers.splice(idx, 1);
          offers = offers.map((o, i) => ({
            ...o,
            id: `offer-${i + 1}`,
            label: `Offer ${String.fromCharCode(65 + i)}`,
          }));
          renderOfferCards();
        });
      });

      renderOutputsOnly();
    }

    // Add 2nd or 3rd offer
    addBtn?.addEventListener('click', () => {
      if (offers.length >= 3) return;
      const usedSlugs = new Set(offers.map((o) => o.citySlug));
      const candidates = ['zurich', 'dubai', 'london', 'austin', 'singapore', 'berlin'];
      const nextSlug =
        candidates.find((s) => !usedSlugs.has(s)) ??
        payload.cities.find((c) => !usedSlugs.has(c.slug))?.slug ??
        'dubai';
      const nextCity = cityMap.get(nextSlug) ?? payload.cities[0];
      const base = offers[0];
      const nextIdx = offers.length;
      offers.push({
        id: `offer-${nextIdx + 1}`,
        label: `Offer ${String.fromCharCode(65 + nextIdx)}`,
        citySlug: nextCity.slug,
        grossAmount: nextCity.benchmarkAnnualLocal,
        offerCurrency: nextCity.currency,
        payPeriod: 'annual',
        housing: base?.housing ?? '1br_center',
        household: base?.household ?? 'single',
        lifestyle: base?.lifestyle ?? 'balanced',
        isRemoteForeign: false,
      });
      renderOfferCards();
    });

    // Match lifestyle settings from Offer A across all offers
    syncBtn?.addEventListener('click', () => {
      if (offers.length < 2) return;
      const base = offers[0];
      offers = offers.map((o) => ({
        ...o,
        housing: base.housing,
        household: base.household,
        lifestyle: base.lifestyle,
      }));
      renderOfferCards();
    });

    // Download PNG Share Card
    downloadBtn?.addEventListener('click', () => {
      downloadComparisonCardPng(latestResults, payload.fx.updatedAt);
    });

    // Copy crisp text summary
    copyBtn?.addEventListener('click', async () => {
      if (latestResults.length === 0) return;
      const { winner, runnerUp, annualDeltaUsd, fiveYearDeltaUsd } =
        findWinner(latestResults);
      const lines = latestResults.map(
        (r) =>
          `${r.input.label} (${r.city.name}${r.input.isRemoteForeign ? ` - Remote ${r.input.offerCurrency}` : ''}): Gross ${formatLocalCurrency(r.annualGrossOfferCurrency, r.input.offerCurrency)}/yr → Net ${formatUsd(r.monthlyNetUsd)}/mo → Living -${formatUsd(r.monthlyTotalCostUsd)}/mo → TRUE SAVINGS ${formatUsd(r.monthlySavingsUsd)}/mo (${formatUsd(r.fiveYearProjectedUsd)} in 5 yrs @ 7%)`
      );
      if (runnerUp) {
        lines.push(
          `Winner: ${winner.city.name} (+${formatUsd(annualDeltaUsd)}/yr, +${formatUsd(fiveYearDeltaUsd)} over 5 yrs @ 7%)`
        );
      }
      lines.push('Calculated on https://truesalarymap.com');
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        const orig = copyBtn.textContent;
        copyBtn.textContent = 'Copied Summary ✓';
        setTimeout(() => {
          copyBtn.textContent = orig;
        }, 1800);
      } catch {
        // Fallback silently if clipboard unavailable
      }
    });

    // Quick presets
    presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const presetIdx = Number(btn.dataset.simPreset);
        const preset = payload.presets?.[presetIdx];
        if (!preset) return;
        presetButtons.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        offers = preset.offers.map((o) => ({ ...o }));
        renderOfferCards();
      });
    });

    renderOfferCards();
  });
}
