import { CurrencyDisplayUnit } from '../types';

export function formatPersianNumber(value: number, maximumFractionDigits = 0): string {
  if (!Number.isFinite(value)) return '۰';
  return new Intl.NumberFormat('fa-IR', {
    maximumFractionDigits,
  }).format(value);
}

export function formatPriceDisplay(
  rials: number,
  unit: CurrencyDisplayUnit,
  withSuffix = true,
): string {
  if (!Number.isFinite(rials) || rials === 0) {
    return withSuffix ? 'ثبت نشده' : '۰';
  }
  const amount = unit === 'toman' ? Math.round(rials / 10) : Math.round(rials);
  const formatted = formatPersianNumber(amount);
  if (!withSuffix) return formatted;
  return unit === 'toman' ? `${formatted} تومان` : `${formatted} ریال`;
}

export function formatUsdDisplay(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '—';
  return `$${usd.toLocaleString('en-US', {
    minimumFractionDigits: usd < 1 ? 3 : 2,
    maximumFractionDigits: usd < 1 ? 4 : 2,
  })}`;
}

export function formatUsdtDisplay(usdt: number): string {
  if (!Number.isFinite(usdt) || usdt <= 0) return '—';
  return `${usdt.toLocaleString('en-US', {
    minimumFractionDigits: usdt < 1 ? 3 : 2,
    maximumFractionDigits: usdt < 1 ? 4 : 2,
  })} USDT`;
}

export function formatJalaliDateTime(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return iso;
  }
}

export function formatJalaliDateOnly(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return iso;
  }
}

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}
