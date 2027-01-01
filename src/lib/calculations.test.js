import { describe, expect, it } from 'vitest';
import {
  cashflowTrend,
  categoryBreakdown,
  goalProgress,
  habitBestStreak,
  habitMonthStats,
  habitStreak,
  heatmapCells,
  monthTransactions,
  monthlySummary,
  toggleCheckin,
  weeklyHabitCount,
} from './calculations';

const TODAY = '2027-01-15';

const txn = (id, type, category, amount, date) => ({
  id,
  type,
  category,
  amount,
  date,
  note: '',
  createdAt: `${date}T12:00:00.000Z`,
});

describe('goalProgress', () => {
  it('counts done milestones and rounds the percentage', () => {
    expect(
      goalProgress({
        milestones: [
          { id: 'a', done: true },
          { id: 'b', done: false },
          { id: 'c', done: false },
        ],
      }),
    ).toEqual({ done: 1, total: 3, percent: 33, complete: false });
  });

  it('treats an empty milestone list as incomplete, not 100% complete', () => {
    expect(goalProgress({ milestones: [] })).toEqual({
      done: 0,
      total: 0,
      percent: 0,
      complete: false,
    });
  });

  it('is complete only when every milestone is done', () => {
    expect(
      goalProgress({ milestones: [{ id: 'a', done: true }, { id: 'b', done: true }] }),
    ).toEqual({ done: 2, total: 2, percent: 100, complete: true });
  });
});

describe('habit streaks and check-ins', () => {
  it('toggles check-ins on and off, keeping the list sorted', () => {
    expect(toggleCheckin(['2027-01-03', '2027-01-01'], '2027-01-02')).toEqual([
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(toggleCheckin(['2027-01-01', '2027-01-02'], '2027-01-01')).toEqual(['2027-01-02']);
    expect(toggleCheckin([], '2027-01-01')).toEqual(['2027-01-01']);
  });

  it('counts a streak that includes today', () => {
    expect(habitStreak(['2027-01-13', '2027-01-14', '2027-01-15'], TODAY)).toBe(3);
  });

  it('keeps yesterday’s streak alive before today’s check-in', () => {
    expect(habitStreak(['2027-01-13', '2027-01-14'], TODAY)).toBe(2);
    expect(habitStreak(['2027-01-13'], TODAY)).toBe(0);
    expect(habitStreak([], TODAY)).toBe(0);
    expect(habitStreak(['2027-01-15'], TODAY)).toBe(1);
  });

  it('stops at the first gap and crosses month boundaries', () => {
    expect(habitStreak(['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01')).toBe(3);
    expect(habitStreak(['2027-01-13', '2027-01-15'], TODAY)).toBe(1);
    expect(habitStreak(['2027-01-12', '2027-01-13', '2027-01-15'], TODAY)).toBe(1);
  });

  it('finds the best streak in unsorted data with duplicates', () => {
    const checkins = [
      '2027-01-11',
      '2027-01-01',
      '2027-01-02',
      '2027-01-10',
      '2027-01-03',
      '2027-01-02',
    ];
    expect(habitBestStreak(checkins)).toBe(3);
    expect(habitBestStreak([])).toBe(0);
    expect(habitBestStreak(['2027-01-01'])).toBe(1);
  });

  it('computes month stats from the later of month start and habit start up to today', () => {
    const habit = {
      startDate: '2027-01-10',
      checkins: ['2027-01-10', '2027-01-12', '2027-01-14', '2027-01-20'],
    };
    expect(habitMonthStats(habit, '2027-01', TODAY)).toEqual({
      done: 3,
      possible: 6,
      percent: 50,
    });
    expect(habitMonthStats(habit, '2026-12', TODAY)).toEqual({ done: 0, possible: 0, percent: 0 });
    expect(habitMonthStats(habit, '2027-02', TODAY)).toEqual({ done: 0, possible: 0, percent: 0 });
  });

  it('caps the month at its real length for past months', () => {
    const habit = { startDate: '2027-01-01', checkins: ['2027-02-01', '2027-02-28'] };
    expect(habitMonthStats(habit, '2027-02', '2027-03-10')).toEqual({
      done: 2,
      possible: 28,
      percent: (2 / 28) * 100,
    });
  });

  it('counts check-ins inside the current Monday-to-Sunday week only', () => {
    const habit = {
      checkins: ['2027-01-10', '2027-01-11', '2027-01-13', '2027-01-15', '2027-01-18'],
    };
    // Week of Mon 2027-01-11 .. Sun 2027-01-17; the 10th and 18th belong to other weeks.
    expect(weeklyHabitCount(habit, TODAY)).toBe(3);
  });
});

describe('money analytics', () => {
  const transactions = [
    txn('1', 'income', 'salary', 50000, '2027-01-01'),
    txn('2', 'income', 'freelance', 12500.5, '2027-01-20'),
    txn('3', 'expense', 'food', 1200, '2027-01-05'),
    txn('4', 'expense', 'housing', 20000, '2027-01-02'),
    txn('5', 'expense', 'food', 0.5, '2027-01-11'),
    txn('6', 'expense', 'transport', 900, '2026-12-31'),
    txn('7', 'income', 'salary', 40000, '2026-12-01'),
    txn('8', 'expense', 'food', 700, '2027-02-01'),
  ];

  it('filters transactions to the selected month', () => {
    expect(monthTransactions(transactions, '2027-01').map((item) => item.id)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
    ]);
    expect(monthTransactions(transactions, '2027-03')).toEqual([]);
  });

  it('summarises income, expenses, net and savings rate', () => {
    expect(monthlySummary(transactions, '2027-01')).toEqual({
      income: 62500.5,
      expense: 21200.5,
      net: 41300,
      incomeCount: 2,
      expenseCount: 3,
      count: 5,
      savingsRate: (41300 / 62500.5) * 100,
    });
  });

  it('reports a negative net and zero savings rate when spending exceeds income or income is missing', () => {
    const overspent = [txn('a', 'income', 'salary', 100, '2027-03-01'), txn('b', 'expense', 'food', 250, '2027-03-02')];
    const summary = monthlySummary(overspent, '2027-03');
    expect(summary.net).toBe(-150);
    expect(summary.savingsRate).toBe(-150);

    const noIncome = monthlySummary([txn('c', 'expense', 'food', 40, '2027-04-01')], '2027-04');
    expect(noIncome.net).toBe(-40);
    expect(noIncome.savingsRate).toBe(0);
    expect(monthlySummary([], '2027-04')).toEqual({
      income: 0,
      expense: 0,
      net: 0,
      incomeCount: 0,
      expenseCount: 0,
      count: 0,
      savingsRate: 0,
    });
  });

  it('breaks spending down by category, largest first, ignoring income', () => {
    const breakdown = categoryBreakdown(transactions, '2027-01');
    expect(breakdown).toEqual([
      { category: 'housing', amount: 20000, percent: (20000 / 21200.5) * 100 },
      { category: 'food', amount: 1200.5, percent: (1200.5 / 21200.5) * 100 },
    ]);
    expect(breakdown[0].percent + breakdown[1].percent).toBeCloseTo(100, 10);
    expect(categoryBreakdown(transactions, '2027-06')).toEqual([]);
  });

  it('builds a six-month cash-flow window ending at the selected month', () => {
    const trend = cashflowTrend(transactions, '2027-01', 6);
    expect(trend.map((item) => item.monthKey)).toEqual([
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
    ]);
    expect(trend[4]).toEqual({
      monthKey: '2026-12',
      income: 40000,
      expense: 900,
      net: 39100,
      count: 2,
    });
    expect(trend[5].income).toBe(62500.5);
    expect(trend[0]).toEqual({
      monthKey: '2026-08',
      income: 0,
      expense: 0,
      net: 0,
      count: 0,
    });
    // February data is outside the window ending in January.
    expect(cashflowTrend(transactions, '2027-02', 1)[0].expense).toBe(700);
  });
});

describe('heatmapCells', () => {
  const habits = [
    { id: 'h1', startDate: '2027-01-10', checkins: ['2027-01-12', '2027-01-14'] },
    { id: 'h2', startDate: '2027-01-14', checkins: ['2027-01-14'] },
  ];
  const cells = heatmapCells(habits, '2027-01', TODAY, 'all');
  const byDate = (iso, list = cells) => list.find((cell) => cell.iso === iso);

  it('covers the whole Monday-first grid with out-of-month cells marked', () => {
    // 2027-01-01 is a Friday → 35 cells starting 2026-12-28.
    expect(cells).toHaveLength(35);
    expect(byDate('2026-12-28')).toMatchObject({ inMonth: false, count: 0, total: 0, ratio: 0 });
    expect(byDate('2027-01-31')).toMatchObject({ inMonth: true, day: 31 });
  });

  it('aggregates all habits by eligible days up to today', () => {
    expect(byDate('2027-01-05')).toMatchObject({ count: 0, total: 0, ratio: 0, interactive: false });
    expect(byDate('2027-01-11')).toMatchObject({ count: 0, total: 1, ratio: 0, future: false });
    expect(byDate('2027-01-12')).toMatchObject({ count: 1, total: 1, ratio: 1 });
    expect(byDate('2027-01-14')).toMatchObject({ count: 2, total: 2, ratio: 1 });
    expect(byDate('2027-01-15')).toMatchObject({ count: 0, total: 2, ratio: 0 });
  });

  it('excludes future days from totals and never makes the aggregate clickable', () => {
    expect(byDate('2027-01-16')).toMatchObject({ count: 0, total: 0, ratio: 0, future: true });
    expect(cells.every((cell) => cell.interactive === false)).toBe(true);
  });

  it('makes single-habit cells interactive only for elapsed, eligible days', () => {
    const single = heatmapCells(habits, '2027-01', TODAY, 'h1');
    expect(byDate('2027-01-09', single)).toMatchObject({
      future: false,
      count: 0,
      total: 0,
      interactive: false,
    });
    expect(byDate('2027-01-12', single)).toMatchObject({
      count: 1,
      total: 1,
      ratio: 1,
      interactive: true,
    });
    expect(byDate('2027-01-13', single)).toMatchObject({
      count: 0,
      total: 1,
      ratio: 0,
      interactive: true,
    });
    expect(byDate('2027-01-16', single)).toMatchObject({
      future: true,
      total: 0,
      interactive: false,
    });
  });

  it('returns an empty, non-interactive grid for an unknown habit and for no habits', () => {
    const unknown = heatmapCells(habits, '2027-01', TODAY, 'missing');
    expect(unknown.filter((cell) => cell.inMonth).every((cell) => cell.total === 0)).toBe(true);
    expect(unknown.every((cell) => cell.interactive === false)).toBe(true);

    const none = heatmapCells([], '2027-01', TODAY, 'all');
    expect(none.filter((cell) => cell.inMonth).every((cell) => cell.total === 0)).toBe(true);
  });
});
