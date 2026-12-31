import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  dayLabel,
  diffInDays,
  formatMonthLabel,
  formatShortDate,
  formatTime,
  formatWeekRange,
  isValidISODate,
  isValidMonthKey,
  monthEnd,
  monthGrid,
  monthKeysBack,
  monthOf,
  startOfWeek,
  targetLabel,
  toISODate,
  weekDays,
} from './dates';

describe('dates', () => {
  it('formats local dates without UTC drift', () => {
    expect(toISODate(new Date(2027, 0, 5))).toBe('2027-01-05');
    expect(toISODate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('accepts only real ISO dates inside the supported range', () => {
    expect(isValidISODate('2027-01-01')).toBe(true);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2027-02-29')).toBe(false);
    expect(isValidISODate('2027-13-01')).toBe(false);
    expect(isValidISODate('2027-00-10')).toBe(false);
    expect(isValidISODate('1899-12-31')).toBe(false);
    expect(isValidISODate('2201-01-01')).toBe(false);
    expect(isValidISODate('2027-1-1')).toBe(false);
    expect(isValidISODate('')).toBe(false);
    expect(isValidISODate(null)).toBe(false);
    expect(isValidISODate(20270101)).toBe(false);
  });

  it('accepts month keys from 1900-01 through 2200-12', () => {
    expect(isValidMonthKey('2027-12')).toBe(true);
    expect(isValidMonthKey('2027-00')).toBe(false);
    expect(isValidMonthKey('2027-13')).toBe(false);
    expect(isValidMonthKey('1899-12')).toBe(false);
    expect(isValidMonthKey('2027-1')).toBe(false);
  });

  it('adds days across month, year and leap boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2027-12-31', 366)).toBe('2028-12-31');
    expect(addDays('2027-03-01', -60)).toBe('2026-12-31');
  });

  it('counts whole calendar days between dates', () => {
    expect(diffInDays('2027-01-01', '2026-12-31')).toBe(1);
    expect(diffInDays('2027-03-01', '2026-12-31')).toBe(60);
    expect(diffInDays('2027-02-15', '2027-02-15')).toBe(0);
    expect(diffInDays('2027-02-14', '2027-02-15')).toBe(-1);
  });

  it('anchors weeks on Monday', () => {
    // 2026-12-31 is a Thursday, 2027-01-03 is a Sunday, 2027-01-04 is a Monday.
    expect(startOfWeek('2026-12-31')).toBe('2026-12-28');
    expect(startOfWeek('2027-01-03')).toBe('2026-12-28');
    expect(startOfWeek('2027-01-04')).toBe('2027-01-04');
    expect(weekDays('2026-12-31')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('moves month keys forwards and backwards across years', () => {
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2027-12', 1)).toBe('2028-01');
    expect(addMonths('2026-11', 3)).toBe('2027-02');
    expect(addMonths('2027-05', -17)).toBe('2025-12');
    expect(monthKeysBack('2027-02', 6)).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
    expect(monthKeysBack('2027-01', 1)).toEqual(['2027-01']);
  });

  it('computes month start, end and length', () => {
    expect(monthOf('2027-08-15')).toBe('2027-08');
    expect(monthEnd('2027-02')).toBe('2027-02-28');
    expect(monthEnd('2028-02')).toBe('2028-02-29');
    expect(monthEnd('2027-12')).toBe('2027-12-31');
  });

  it('builds a Monday-first month grid with padding days marked out of month', () => {
    // 2027-02-01 is a Monday and February has 28 days.
    const feb = monthGrid('2027-02');
    expect(feb).toHaveLength(28);
    expect(feb[0]).toEqual({ iso: '2027-02-01', day: 1, inMonth: true });
    expect(feb[27]).toEqual({ iso: '2027-02-28', day: 28, inMonth: true });

    // 2027-01-01 is a Friday, so the grid starts on Monday 2026-12-28.
    const jan = monthGrid('2027-01');
    expect(jan).toHaveLength(35);
    expect(jan[0]).toEqual({ iso: '2026-12-28', day: 28, inMonth: false });
    expect(jan[4]).toEqual({ iso: '2027-01-01', day: 1, inMonth: true });
    expect(jan[34]).toEqual({ iso: '2027-01-31', day: 31, inMonth: true });
    expect(jan.filter((cell) => cell.inMonth)).toHaveLength(31);

    // 2027-05-01 is a Saturday: 31 days + 5 leading days = 36 → 42 cells.
    const may = monthGrid('2027-05');
    expect(may).toHaveLength(42);
    expect(may[0].iso).toBe('2027-04-26');
    expect(may[5].iso).toBe('2027-05-01');
  });

  it('formats readable labels', () => {
    expect(formatTime('18:05')).toMatch(/6:05/);
    expect(formatTime('00:00')).toMatch(/12:00/);
    expect(formatTime('')).toBe('');
    expect(formatShortDate('2027-08-15')).toContain('2027');
    expect(formatShortDate('2027-08-15', false)).not.toContain('2027');
    expect(formatMonthLabel('2027-02')).toMatch(/February 2027/);
    expect(formatMonthLabel('2027-02', true)).toMatch(/Feb/);

    const week = weekDays('2026-12-31');
    expect(formatWeekRange(week)).toContain('2026');
    expect(formatWeekRange(week)).toContain('2027');
    expect(formatWeekRange(weekDays('2027-01-13'))).toBe('11–17 January 2027');
  });

  it('labels targets and nearby days relative to today', () => {
    expect(targetLabel('2027-01-15', '2027-01-15')).toBe('Due today');
    expect(targetLabel('2027-01-16', '2027-01-15')).toBe('Due tomorrow');
    expect(targetLabel('2027-01-25', '2027-01-15')).toBe('Due in 10 days');
    expect(targetLabel('2027-01-14', '2027-01-15')).toBe('1 day overdue');
    expect(targetLabel('2027-01-05', '2027-01-15')).toBe('10 days overdue');

    expect(dayLabel('2027-01-15', '2027-01-15')).toBe('Today');
    expect(dayLabel('2027-01-16', '2027-01-15')).toBe('Tomorrow');
    expect(dayLabel('2027-01-14', '2027-01-15')).toBe('Yesterday');
    expect(dayLabel('2026-12-20', '2027-01-15')).toContain('2026');
    expect(dayLabel('2027-03-02', '2027-01-15')).not.toContain('2027');
  });
});
