import { addDays, diffInDays, monthGrid, monthKeysBack, monthOf, startOfWeek } from './dates';
import { roundMoney } from './format';

export function goalProgress(goal) {
  const total = goal.milestones.length;
  const done = goal.milestones.filter((milestone) => milestone.done).length;
  return {
    done,
    total,
    percent: total ? Math.round((done / total) * 100) : 0,
    complete: total > 0 && done === total,
  };
}

export function toggleCheckin(checkins, date) {
  const set = new Set(checkins);
  if (set.has(date)) set.delete(date);
  else set.add(date);
  return [...set].sort();
}

export function habitStreak(checkins, today) {
  const set = new Set(checkins);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function habitBestStreak(checkins) {
  const dates = [...new Set(checkins)].sort();
  if (!dates.length) return 0;
  let best = 1;
  let run = 1;
  for (let index = 1; index < dates.length; index += 1) {
    run = diffInDays(dates[index], dates[index - 1]) === 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

export function habitMonthStats(habit, monthKey, today) {
  const first = `${monthKey}-01`;
  const [year, month] = monthKey.split('-').map(Number);
  const last = `${monthKey}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`;
  const from = habit.startDate > first ? habit.startDate : first;
  const to = last < today ? last : today;
  if (to < from) return { done: 0, possible: 0, percent: 0 };
  const possible = diffInDays(to, from) + 1;
  const done = habit.checkins.filter((date) => date >= from && date <= to).length;
  return { done, possible, percent: possible ? (done / possible) * 100 : 0 };
}

export function weeklyHabitCount(habit, today) {
  const start = startOfWeek(today);
  const set = new Set(habit.checkins);
  let done = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    if (set.has(addDays(start, offset))) done += 1;
  }
  return done;
}

export function monthTransactions(transactions, monthKey) {
  return transactions.filter((transaction) => monthOf(transaction.date) === monthKey);
}

export function monthlySummary(transactions, monthKey) {
  let income = 0;
  let expense = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  for (const transaction of transactions) {
    if (monthOf(transaction.date) !== monthKey) continue;
    if (transaction.type === 'income') {
      income += transaction.amount;
      incomeCount += 1;
    } else {
      expense += transaction.amount;
      expenseCount += 1;
    }
  }
  income = roundMoney(income);
  expense = roundMoney(expense);
  const net = roundMoney(income - expense);
  return {
    income,
    expense,
    net,
    incomeCount,
    expenseCount,
    count: incomeCount + expenseCount,
    savingsRate: income > 0 ? (net / income) * 100 : 0,
  };
}

export function categoryBreakdown(transactions, monthKey) {
  const totals = new Map();
  let total = 0;
  for (const transaction of transactions) {
    if (transaction.type !== 'expense' || monthOf(transaction.date) !== monthKey) continue;
    totals.set(transaction.category, (totals.get(transaction.category) ?? 0) + transaction.amount);
    total += transaction.amount;
  }
  return [...totals.entries()]
    .map(([category, amount]) => ({
      category,
      amount: roundMoney(amount),
      percent: total > 0 ? (amount / total) * 100 : 0,
    }))
    .sort((left, right) => right.amount - left.amount);
}

export function cashflowTrend(transactions, endMonthKey, count = 6) {
  return monthKeysBack(endMonthKey, count).map((monthKey) => {
    const summary = monthlySummary(transactions, monthKey);
    return {
      monthKey,
      income: summary.income,
      expense: summary.expense,
      net: summary.net,
      count: summary.count,
    };
  });
}

export function heatmapCells(habits, monthKey, today, habitId = 'all') {
  return monthGrid(monthKey).map((cell) => {
    if (!cell.inMonth) {
      return { ...cell, future: false, count: 0, total: 0, ratio: 0, interactive: false };
    }
    const future = cell.iso > today;
    if (habitId !== 'all') {
      const habit = habits.find((item) => item.id === habitId);
      if (!habit) {
        return { ...cell, future, count: 0, total: 0, ratio: 0, interactive: false };
      }
      const eligible = !future && cell.iso >= habit.startDate;
      const done = eligible && habit.checkins.includes(cell.iso);
      return {
        ...cell,
        future,
        count: done ? 1 : 0,
        total: eligible ? 1 : 0,
        ratio: done ? 1 : 0,
        interactive: eligible,
      };
    }
    const eligibleHabits = habits.filter((habit) => habit.startDate <= cell.iso);
    const total = future ? 0 : eligibleHabits.length;
    const count = total
      ? eligibleHabits.filter((habit) => habit.checkins.includes(cell.iso)).length
      : 0;
    return {
      ...cell,
      future,
      count,
      total,
      ratio: total ? count / total : 0,
      interactive: false,
    };
  });
}


