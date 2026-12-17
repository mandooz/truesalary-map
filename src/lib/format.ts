const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  CHF: 'CHF ',
  CAD: 'CA$',
  AUD: 'A$',
  SGD: 'S$',
  JPY: '¥',
  INR: '₹',
  TRY: '₺',
  THB: '฿',
  BRL: 'R$',
  MXN: 'MX$',
  MYR: 'RM ',
  IDR: 'Rp ',
  AED: 'AED ',
  SAR: 'SAR ',
  QAR: 'QAR ',
  EGP: 'EGP ',
  JOD: 'JOD ',
  MAD: 'MAD ',
  PLN: 'PLN ',
};

export function formatUsd(amount: number, showSign = false): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = `$${abs.toLocaleString('en-US')}`;
  if (amount < 0) return `-${formatted}`;
  if (showSign && amount > 0) return `+${formatted}`;
  return formatted;
}

export function formatUsdCompact(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 10_000) {
    return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  }
  return formatUsd(amount);
}

export function formatLocalCurrency(amount: number, currency: string): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency} `;
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);

  if (currency === 'IDR' && abs >= 1_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (currency === 'JPY' && abs >= 10_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
  }

  const rounded = currency === 'JOD' && abs < 1000 ? abs.toFixed(0) : Math.round(abs).toLocaleString('en-US');
  return `${sign}${symbol}${rounded}`;
}

export function formatLocalExact(amount: number, currency: string): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency} `;
  const sign = amount < 0 ? '-' : '';
  const rounded = Math.round(Math.abs(amount)).toLocaleString('en-US');
  return `${sign}${symbol}${rounded}`;
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatDateShort(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Daily FX';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
