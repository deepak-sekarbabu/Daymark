const pad2 = (value) => String(value).padStart(2, '0');

export const MIN_YEAR = 1900;
export const MAX_YEAR = 2200;

export function toISODate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayISO() {
  return toISODate(new Date());
}

export function parseISODate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function isValidISODate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < MIN_YEAR || year > MAX_YEAR) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidMonthKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value)) return false;
  const [year, month] = value.split('-').map(Number);
  return year >= MIN_YEAR && year <= MAX_YEAR && month >= 1 && month <= 12;
}

export function addDays(iso, amount) {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + amount);
  return toISODate(date);
}

export function diffInDays(left, right) {
  const [ly, lm, ld] = left.split('-').map(Number);
  const [ry, rm, rd] = right.split('-').map(Number);
  return Math.round(
    (Date.UTC(ly, lm - 1, ld) - Date.UTC(ry, rm - 1, rd)) / 86_400_000,
  );
}

export function startOfWeek(iso) {
  const day = parseISODate(iso).getDay();
  return addDays(iso, -((day + 6) % 7));
}

export function weekDays(iso) {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function monthOf(iso) {
  return iso.slice(0, 7);
}

export function addMonths(monthKey, amount) {
  const [year, month] = monthKey.split('-').map(Number);
  const total = year * 12 + (month - 1) + amount;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12;
  return `${nextYear}-${pad2(nextMonth + 1)}`;
}

export function monthStart(monthKey) {
  return `${monthKey}-01`;
}

export function daysInMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

export function monthEnd(monthKey) {
  return `${monthKey}-${pad2(daysInMonth(monthKey))}`;
}

export function monthKeysBack(endMonthKey, count) {
  return Array.from({ length: count }, (_, index) =>
    addMonths(endMonthKey, index - (count - 1)),
  );
}

export function monthGrid(monthKey) {
  const first = monthStart(monthKey);
  const offset = (parseISODate(first).getDay() + 6) % 7;
  const totalDays = daysInMonth(monthKey);
  const cellCount = Math.ceil((offset + totalDays) / 7) * 7;
  const gridStart = addDays(first, -offset);
  return Array.from({ length: cellCount }, (_, index) => {
    const iso = addDays(gridStart, index);
    return { iso, day: Number(iso.slice(8, 10)), inMonth: monthOf(iso) === monthKey };
  });
}

const longDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const longDateNoYear = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const shortDateWithYear = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const shortDateNoYear = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
});
const weekdayShortFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const weekdayLongFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const monthLongFmt = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const monthShortFmt = new Intl.DateTimeFormat('en-GB', { month: 'short' });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const timeFmt = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

export function formatLongDate(iso, includeYear = true) {
  const date = parseISODate(iso);
  return (includeYear ? longDate : longDateNoYear).format(date);
}

export function formatShortDate(iso, includeYear = true) {
  const date = parseISODate(iso);
  return (includeYear ? shortDateWithYear : shortDateNoYear).format(date);
}

export function formatMonthLabel(monthKey, short = false) {
  const date = parseISODate(monthStart(monthKey));
  return (short ? monthShortFmt : monthLongFmt).format(date);
}

export function formatWeekday(iso, short = true) {
  return (short ? weekdayShortFmt : weekdayLongFmt).format(parseISODate(iso));
}

export function formatDateTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : dateTimeFmt.format(date);
}

export function formatTime(time) {
  if (!time) return '';
  const [hour, minute] = time.split(':').map(Number);
  return timeFmt.format(new Date(2000, 0, 1, hour, minute));
}

export function formatWeekRange(days) {
  const first = days[0];
  const last = days[days.length - 1];
  if (monthOf(first) === monthOf(last)) {
    return `${Number(first.slice(8, 10))}–${Number(last.slice(8, 10))} ${formatMonthLabel(monthOf(first))}`;
  }
  return `${formatShortDate(first)} – ${formatShortDate(last)}`;
}

export function targetLabel(targetDate, today) {
  const diff = diffInDays(targetDate, today);
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Due tomorrow';
  if (diff > 1) return `Due in ${diff} days`;
  if (diff === -1) return '1 day overdue';
  return `${-diff} days overdue`;
}

export function dayLabel(iso, today) {
  const diff = diffInDays(iso, today);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
  return formatShortDate(iso, !sameYear);
}
