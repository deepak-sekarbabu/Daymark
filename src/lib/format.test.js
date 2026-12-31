import { describe, expect, it } from 'vitest';
import { formatCurrency, formatFileSize, formatPercent, parseAmount, roundMoney } from './format';

describe('money formatting', () => {
  it('rounds to paise / cents safely', () => {
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(-1.999)).toBe(-2);
    expect(roundMoney(10)).toBe(10);
  });

  it('formats INR with the rupee symbol and Indian grouping', () => {
    const text = formatCurrency(123456.5, 'INR');
    expect(text).toContain('₹');
    expect(text).toContain('1,23,456.5');
    expect(formatCurrency(85000, 'INR')).toContain('85,000');
    expect(formatCurrency(85000, 'INR')).not.toContain('.00');
  });

  it('formats other currencies and fractional amounts', () => {
    expect(formatCurrency(1234.5, 'USD')).toBe('$1,234.50');
    expect(formatCurrency(99, 'EUR')).toContain('€');
    expect(formatCurrency(99, 'GBP')).toContain('£');
    expect(formatCurrency(1200, 'JPY')).toContain('1,200');
    expect(formatCurrency(1200, 'JPY')).not.toContain('.');
    expect(formatCurrency(50, 'USD', { decimals: false })).toBe('$50');
  });

  it('compacts large values and falls back to INR for unknown codes', () => {
    expect(formatCurrency(125000, 'INR', { compact: true }).length).toBeLessThan(
      formatCurrency(125000, 'INR').length,
    );
    expect(formatCurrency(125000, 'INR', { compact: true })).toContain('₹');
    expect(formatCurrency(10, 'NOPE')).toContain('₹');
    expect(formatCurrency(Number.NaN, 'INR')).toContain('₹0');
  });

  it('formats percentages without noise', () => {
    expect(formatPercent(50)).toBe('50%');
    expect(formatPercent(33.333)).toBe('33%');
    expect(formatPercent(33.333, 1)).toBe('33.3%');
    expect(formatPercent(Number.NaN)).toBe('0%');
    expect(formatPercent(-12.6)).toBe('-13%');
  });

  it('formats file sizes for the import limit hint', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});

describe('parseAmount', () => {
  it('accepts positive amounts with up to two decimals, ignoring grouping and symbols', () => {
    expect(parseAmount('1234.5')).toBe(1234.5);
    expect(parseAmount('1,234.56')).toBe(1234.56);
    expect(parseAmount(' 12,34,567.8 ')).toBe(1234567.8);
    expect(parseAmount('₹250')).toBe(250);
    expect(parseAmount('$ 19.99')).toBe(19.99);
    expect(parseAmount('007')).toBe(7);
    expect(parseAmount('0.5')).toBe(0.5);
    expect(parseAmount('1000000000000')).toBe(1_000_000_000_000);
  });

  it('rejects empty, negative, zero, malformed and oversized input', () => {
    for (const value of [
      '',
      '   ',
      '0',
      '0.00',
      '-5',
      '12.345',
      '.5',
      '12.',
      '1e3',
      'abc',
      '12.3.4',
      '1000000000001',
      'Infinity',
      'NaN',
    ]) {
      expect(parseAmount(value), value).toBeNull();
    }
    expect(parseAmount(null)).toBeNull();
    expect(parseAmount(undefined)).toBeNull();
    expect(parseAmount(42)).toBeNull();
  });
});
