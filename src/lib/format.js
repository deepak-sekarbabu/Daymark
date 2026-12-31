import { getCurrency } from './constants';

export function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount, code, options = {}) {
  const { compact = false, decimals = true } = options;
  const meta = getCurrency(code);
  const value = Number.isFinite(amount) ? amount : 0;
  const integer = Number.isInteger(value);
  const formatter = new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    currencyDisplay: 'narrowSymbol',
    notation: compact ? 'compact' : 'standard',
    compactDisplay: 'short',
    minimumFractionDigits: compact || !decimals || integer ? 0 : meta.digits,
    maximumFractionDigits: compact ? 1 : meta.digits,
  });
  return formatter.format(value);
}

export function formatPercent(value, digits = 0) {
  if (!Number.isFinite(value)) return '0%';
  return `${Number(value.toFixed(digits))}%`;
}

export function parseAmount(input) {
  if (typeof input !== 'string') return null;
  const cleaned = input.replace(/[\s,₹$€£¥]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0 || value > 1_000_000_000_000) return null;
  return roundMoney(value);
}

export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
