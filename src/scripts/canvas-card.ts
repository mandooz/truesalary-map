import {
  HOUSING_LABELS,
  HOUSEHOLD_LABELS,
  LIFESTYLE_LABELS,
  findWinner,
} from '../lib/calculator';
import {
  formatDateShort,
  formatLocalCurrency,
  formatPercent,
  formatUsd,
} from '../lib/format';
import type { OfferCalculationResult } from '../lib/types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 3 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

export function downloadComparisonCardPng(
  results: OfferCalculationResult[],
  fxUpdatedAt: string
): void {
  if (results.length === 0) return;

  const width = 1200;
  const height = 675;
  const dpr = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#061020');
  bgGrad.addColorStop(0.55, '#0b1b35');
  bgGrad.addColorStop(1, '#081529');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient glow circles
  const tealGlow = ctx.createRadialGradient(180, 70, 10, 180, 70, 360);
  tealGlow.addColorStop(0, 'rgba(20, 184, 166, 0.22)');
  tealGlow.addColorStop(1, 'rgba(20, 184, 166, 0)');
  ctx.fillStyle = tealGlow;
  ctx.fillRect(0, 0, width, height);

  const blueGlow = ctx.createRadialGradient(1040, 100, 10, 1040, 100, 340);
  blueGlow.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
  blueGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = blueGlow;
  ctx.fillRect(0, 0, width, height);

  // Outer subtle border
  drawRoundedRect(ctx, 18, 18, width - 36, height - 36, 20);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header
  ctx.fillStyle = '#2dd4bf';
  drawRoundedRect(ctx, 44, 40, 34, 34, 9);
  ctx.fill();

  // Mini chart icon in logo mark
  ctx.strokeStyle = '#04121f';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(52, 65);
  ctx.lineTo(59, 55);
  ctx.lineTo(64, 59);
  ctx.lineTo(71, 49);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 24px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('TrueSalary', 90, 65);
  const tsWidth = ctx.measureText('TrueSalary').width;
  ctx.fillStyle = '#2dd4bf';
  ctx.fillText('Map.com', 90 + tsWidth, 65);

  // Header right pill
  const pillText = `OFFER REALITY CHECK • FX ${formatDateShort(fxUpdatedAt).toUpperCase()}`;
  ctx.font = '700 12px Inter, system-ui, -apple-system, sans-serif';
  const pillW = ctx.measureText(pillText).width + 28;
  drawRoundedRect(ctx, width - 44 - pillW, 43, pillW, 28, 14);
  ctx.fillStyle = 'rgba(20, 184, 166, 0.15)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#5eead4';
  ctx.fillText(pillText, width - 44 - pillW + 14, 61);

  // Subtitle
  const titleCities = results.map((r) => r.city.name).join(' vs ');
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '800 28px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    truncateText(ctx, `${titleCities} — True Net Monthly Savings`, width - 88),
    44,
    114
  );

  const { winner, runnerUp, annualDeltaUsd, fiveYearDeltaUsd, isTie } =
    findWinner(results);

  // Cards layout
  const count = results.length;
  const padX = 44;
  const gap = 20;
  const cardY = 136;
  const cardH = 386;
  const totalW = width - padX * 2;
  const cardW = (totalW - gap * (count - 1)) / count;

  results.forEach((res, idx) => {
    const x = padX + idx * (cardW + gap);
    const isCardWinner = count > 1 && !isTie && res.input.id === winner.input.id;

    drawRoundedRect(ctx, x, cardY, cardW, cardH, 16);
    ctx.fillStyle = isCardWinner
      ? 'rgba(16, 36, 62, 0.96)'
      : 'rgba(14, 28, 50, 0.88)';
    ctx.fill();
    ctx.strokeStyle = isCardWinner
      ? 'rgba(45, 212, 191, 0.78)'
      : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = isCardWinner ? 2.2 : 1.2;
    ctx.stroke();

    const innerX = x + 22;
    const innerW = cardW - 44;

    // Top badges row
    ctx.font = '800 12px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#2dd4bf';
    ctx.fillText(res.input.label.toUpperCase(), innerX, cardY + 28);

    if (isCardWinner) {
      const winLabel = '★ HIGHER SAVINGS';
      const wW = ctx.measureText(winLabel).width + 16;
      drawRoundedRect(ctx, x + cardW - 22 - wW, cardY + 14, wW, 22, 11);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.18)';
      ctx.fill();
      ctx.fillStyle = '#34d399';
      ctx.fillText(winLabel, x + cardW - 22 - wW + 8, cardY + 29);
    } else if (res.input.isRemoteForeign) {
      const remLabel = `REMOTE ${res.input.offerCurrency}`;
      const rW = ctx.measureText(remLabel).width + 16;
      drawRoundedRect(ctx, x + cardW - 22 - rW, cardY + 14, rW, 22, 11);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(remLabel, x + cardW - 22 - rW + 8, cardY + 29);
    }

    // City & country
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px Inter, system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, res.city.name, innerW), innerX, cardY + 60);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 13px Inter, system-ui, sans-serif';
    const metaLine = `${res.city.country} • ${HOUSING_LABELS[res.input.housing]} • ${HOUSEHOLD_LABELS[res.input.household]}`;
    ctx.fillText(truncateText(ctx, metaLine, innerW), innerX, cardY + 81);

    // Highlight box: TRUE NET MONTHLY SAVINGS
    drawRoundedRect(ctx, innerX, cardY + 96, innerW, 92, 12);
    const isPos = res.monthlySavingsUsd >= 0;
    ctx.fillStyle = isPos
      ? 'rgba(16, 185, 129, 0.13)'
      : 'rgba(251, 113, 133, 0.14)';
    ctx.fill();
    ctx.strokeStyle = isPos
      ? 'rgba(52, 211, 153, 0.35)'
      : 'rgba(251, 113, 133, 0.38)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    ctx.fillText('TRUE NET MONTHLY SAVINGS', innerX + 14, cardY + 118);

    ctx.fillStyle = isPos ? '#34d399' : '#fb7185';
    ctx.font = '800 32px Inter, system-ui, sans-serif';
    ctx.fillText(
      `${formatUsd(res.monthlySavingsUsd)}/mo`,
      innerX + 14,
      cardY + 154
    );

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    const localSavingsStr = `${formatLocalCurrency(res.monthlySavingsLocal, res.city.currency)}/mo  •  ${formatPercent(res.savingsRatePct)} of net`;
    ctx.fillText(
      truncateText(ctx, localSavingsStr, innerW - 28),
      innerX + 14,
      cardY + 176
    );

    // Metrics rows
    const rows: Array<[string, string, string]> = [
      [
        'Annual Gross',
        `${formatLocalCurrency(res.annualGrossOfferCurrency, res.input.offerCurrency)} (${formatUsd(res.annualGrossUsd)})`,
        '#e2e8f0',
      ],
      [
        'Tax + Social',
        `${formatPercent(res.effectiveTotalDeductionPct)} effective`,
        '#fbbf24',
      ],
      [
        'Net Take-Home',
        `${formatUsd(res.monthlyNetUsd)}/mo`,
        '#f8fafc',
      ],
      [
        `Living Costs (${LIFESTYLE_LABELS[res.input.lifestyle].split(' ')[0]})`,
        `-${formatUsd(res.monthlyTotalCostUsd)}/mo`,
        '#38bdf8',
      ],
      [
        '5-Yr Invested @ 7%',
        formatUsd(res.fiveYearProjectedUsd),
        isPos ? '#34d399' : '#fb7185',
      ],
    ];

    let rowY = cardY + 216;
    rows.forEach(([label, val, color], rowIdx) => {
      if (rowIdx > 0) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(innerX, rowY - 21);
        ctx.lineTo(innerX + innerW, rowY - 21);
        ctx.stroke();
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 13px Inter, system-ui, sans-serif';
      ctx.fillText(label, innerX, rowY);

      ctx.fillStyle = color;
      ctx.font = '700 13px Inter, system-ui, sans-serif';
      const valText = truncateText(ctx, val, innerW * 0.58);
      const valW = ctx.measureText(valText).width;
      ctx.fillText(valText, innerX + innerW - valW, rowY);

      rowY += 34;
    });
  });

  // Winner Banner at bottom
  const bannerY = 540;
  const bannerH = 74;
  drawRoundedRect(ctx, padX, bannerY, totalW, bannerH, 14);
  const bannerGrad = ctx.createLinearGradient(padX, bannerY, padX + totalW, bannerY);
  bannerGrad.addColorStop(0, 'rgba(20, 184, 166, 0.22)');
  bannerGrad.addColorStop(1, 'rgba(56, 189, 248, 0.18)');
  ctx.fillStyle = bannerGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px Inter, system-ui, sans-serif';
  let verdictTitle = `${winner.city.name}: ${formatUsd(winner.annualSavingsUsd)}/yr Net Savings`;
  let verdictSub = `5-year invested projection at 7% annual return: ${formatUsd(winner.fiveYearProjectedUsd)}`;

  if (runnerUp) {
    if (isTie) {
      verdictTitle = `Virtual Tie Between ${winner.city.name} & ${runnerUp.city.name}`;
      verdictSub = `Both offers net within $50/yr — lifestyle, visa path, and career upside are the tiebreakers.`;
    } else {
      verdictTitle = `WINNER: ${winner.city.name} saves +${formatUsd(annualDeltaUsd)}/yr more than ${runnerUp.city.name}`;
      verdictSub = `Compounded at 7%/yr over 5 years, that is a +${formatUsd(fiveYearDeltaUsd)} net wealth advantage.`;
    }
  }

  ctx.fillText(truncateText(ctx, verdictTitle, totalW - 44), padX + 22, bannerY + 32);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 14px Inter, system-ui, sans-serif';
  ctx.fillText(truncateText(ctx, verdictSub, totalW - 44), padX + 22, bannerY + 56);

  // Footer
  ctx.fillStyle = '#64748b';
  ctx.font = '600 12px Inter, system-ui, sans-serif';
  ctx.fillText(
    'Generated on TrueSalaryMap.com • Progressive Income Tax + Social Security + Real Rent & Living Costs',
    padX,
    644
  );

  const fileSlug = results.map((r) => r.city.slug).join('-vs-');
  const link = document.createElement('a');
  link.download = `truesalarymap-${fileSlug}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
