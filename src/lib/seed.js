import { DEFAULT_SETTINGS } from './constants';
import { addDays, addMonths, monthOf, parseISODate, toISODate } from './dates';

function noonStamp(iso) {
  return parseISODate(iso).getTime() + 12 * 60 * 60 * 1000;
}

/**
 * A believable starter workspace built around the day it is first opened.
 * Every record uses a "seed-" id so it is easy to tell sample data apart.
 */
export function createSeedData(now = new Date()) {
  const today = todayISOFrom(now);
  const month = monthOf(today);
  const todayDay = Number(today.slice(8, 10));
  const isoNow = now.toISOString();
  const daysAgo = (days) => new Date(now.getTime() - days * 86_400_000).toISOString();
  const dayInMonth = (monthKey, day) => {
    const dayNumber = monthKey === month ? Math.min(day, todayDay) : day;
    return `${monthKey}-${String(dayNumber).padStart(2, '0')}`;
  };

  const goals = [
    {
      id: 'seed-goal-half-marathon',
      title: 'Run a half marathon',
      category: 'health',
      targetDate: '2027-08-15',
      notes: 'Finish strong, not just finish. Keep the long runs slow and steady.',
      createdAt: daysAgo(40),
      milestones: [
        { id: 'seed-goal-half-marathon-m1', text: 'Pick a race and register', done: true },
        { id: 'seed-goal-half-marathon-m2', text: 'Build up to four runs a week', done: true },
        { id: 'seed-goal-half-marathon-m3', text: 'Complete a 15 km long run', done: false },
        { id: 'seed-goal-half-marathon-m4', text: 'Finish a 10 km race under 60 minutes', done: false },
        { id: 'seed-goal-half-marathon-m5', text: 'Cross the half marathon finish line', done: false },
      ],
    },
    {
      id: 'seed-goal-freelance-studio',
      title: 'Launch my freelance studio',
      category: 'career',
      targetDate: '2027-05-15',
      notes: 'Three retainer clients by summer, with one repeatable service.',
      createdAt: daysAgo(38),
      milestones: [
        { id: 'seed-goal-freelance-studio-m1', text: 'Define services and pricing', done: true },
        { id: 'seed-goal-freelance-studio-m2', text: 'Build the portfolio site', done: true },
        { id: 'seed-goal-freelance-studio-m3', text: 'Land the first paying client', done: true },
        { id: 'seed-goal-freelance-studio-m4', text: 'Sign two more retainer clients', done: false },
      ],
    },
    {
      id: 'seed-goal-read-24-books',
      title: 'Read 24 books',
      category: 'learning',
      targetDate: '2027-12-31',
      notes: 'Two books a month — one to learn from, one just for fun.',
      createdAt: daysAgo(35),
      milestones: [
        { id: 'seed-goal-read-24-books-m1', text: 'Finish 6 books by March 31', done: true },
        { id: 'seed-goal-read-24-books-m2', text: 'Finish 12 books by June 30', done: false },
        { id: 'seed-goal-read-24-books-m3', text: 'Finish 18 books by September 30', done: false },
        { id: 'seed-goal-read-24-books-m4', text: 'Finish 24 books by December 31', done: false },
      ],
    },
    {
      id: 'seed-goal-emergency-fund',
      title: 'Build a 6-month emergency fund',
      category: 'finance',
      targetDate: '2027-10-01',
      notes: 'Automatic transfer on the 2nd of every month. Boring and beautiful.',
      createdAt: daysAgo(32),
      milestones: [
        { id: 'seed-goal-emergency-fund-m1', text: 'Open a separate savings account', done: true },
        { id: 'seed-goal-emergency-fund-m2', text: 'Save one month of expenses', done: false },
        { id: 'seed-goal-emergency-fund-m3', text: 'Save three months of expenses', done: false },
        { id: 'seed-goal-emergency-fund-m4', text: 'Save six months of expenses', done: false },
      ],
    },
  ];

  const tasks = [
    { id: 'seed-task-1', title: 'Write the 2027 wish list', date: today, time: '18:00', priority: 'high', done: false },
    { id: 'seed-task-2', title: 'Morning movement: 30-minute run', date: today, time: '07:00', priority: 'medium', done: true },
    { id: 'seed-task-3', title: 'Review this month’s spending', date: today, time: '20:00', priority: 'medium', done: false },
    { id: 'seed-task-4', title: 'Set up automatic savings transfer', date: addDays(today, 1), time: '10:00', priority: 'high', done: false },
    { id: 'seed-task-5', title: 'Meal prep for the week', date: addDays(today, 1), time: '11:30', priority: 'medium', done: false },
    { id: 'seed-task-6', title: 'Call an old friend', date: addDays(today, 1), time: '19:00', priority: 'low', done: false },
    { id: 'seed-task-7', title: 'Book a dentist appointment', date: addDays(today, 2), time: '09:30', priority: 'low', done: false },
    { id: 'seed-task-8', title: 'Draft portfolio case study', date: addDays(today, 2), time: '14:00', priority: 'high', done: false },
    { id: 'seed-task-9', title: 'Plan the week ahead', date: addDays(today, -1), time: '17:00', priority: 'high', done: true },
    { id: 'seed-task-10', title: 'One hour of deep reading', date: addDays(today, -2), time: '21:00', priority: 'medium', done: true },
    { id: 'seed-task-11', title: 'Sunday reset: tidy desk and inbox', date: addDays(today, 3), time: '', priority: 'low', done: false },
  ].map((task, index) => ({
    ...task,
    createdAt: new Date(now.getTime() - (11 - index) * 3_600_000).toISOString(),
  }));

  const habitStart = addDays(today, -80);
  const checkinsFrom = (offsets) =>
    offsets
      .map((offset) => addDays(today, -offset))
      .filter((date) => date >= habitStart && date <= today)
      .sort();

  const habits = [
    {
      id: 'seed-habit-movement',
      name: 'Morning movement',
      icon: 'Dumbbell',
      color: 'coral',
      startDate: habitStart,
      checkins: checkinsFrom([1, 2, 3, 5, 6, 7, 8, 10, 11, 13, 14, 15, 17, 18, 20, 21, 22, 24, 25, 27, 28, 29, 31, 32, 34, 36, 38, 39]),
      createdAt: daysAgo(80),
    },
    {
      id: 'seed-habit-reading',
      name: 'Read 10 pages',
      icon: 'BookOpen',
      color: 'grape',
      startDate: habitStart,
      checkins: checkinsFrom([1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 15, 16, 19, 20, 21, 23, 24, 26, 27, 28, 30, 31, 33, 35, 37]),
      createdAt: daysAgo(80),
    },
    {
      id: 'seed-habit-water',
      name: 'Drink 2L of water',
      icon: 'Droplets',
      color: 'sky',
      startDate: habitStart,
      checkins: checkinsFrom([2, 3, 4, 5, 7, 8, 9, 11, 12, 14, 15, 17, 18, 21, 23, 25, 26, 28, 30, 32, 34, 36, 38, 40]),
      createdAt: daysAgo(80),
    },
    {
      id: 'seed-habit-sleep',
      name: 'Lights out by 11',
      icon: 'Moon',
      color: 'mint',
      startDate: habitStart,
      checkins: checkinsFrom([1, 3, 4, 6, 7, 9, 10, 11, 13, 16, 17, 19, 22, 24, 25, 27, 29, 31, 33, 35, 37, 39]),
      createdAt: daysAgo(80),
    },
  ];

  const transactions = [];

  for (let monthsBack = 5; monthsBack >= 1; monthsBack -= 1) {
    const monthKey = addMonths(month, -monthsBack);
    const push = (type, category, amount, day, note) => {
      const date = `${monthKey}-${String(day).padStart(2, '0')}`;
      transactions.push({
        id: `seed-tx-${monthKey}-${transactions.length + 1}`,
        type,
        category,
        amount,
        date,
        note,
        createdAt: new Date(noonStamp(date)).toISOString(),
      });
    };
    push('income', 'salary', 85000, 1, 'Monthly salary');
    if (monthsBack % 2 === 1) push('income', 'freelance', 12000 + monthsBack * 800, 18, 'Weekend design project');
    push('expense', 'housing', 22000, 2, 'Rent');
    push('expense', 'groceries', 10400 + monthsBack * 320, 7, 'Groceries');
    push('expense', 'food', 3100 + monthsBack * 120, 15, 'Eating out');
    push('expense', 'transport', 2600 + monthsBack * 90, 11, 'Metro, cabs and fuel');
    push('expense', 'utilities', 2400, 9, 'Electricity and internet');
  }

  const addCurrent = (type, category, amount, day, note) => {
    const date = dayInMonth(month, day);
    transactions.push({
      id: `seed-tx-${month}-${transactions.length + 1}`,
      type,
      category,
      amount,
      date,
      note,
      createdAt: new Date(noonStamp(date)).toISOString(),
    });
  };

  addCurrent('income', 'salary', 85000, 1, 'Monthly salary');
  addCurrent('income', 'freelance', 18000, 18, 'Landing page project');
  addCurrent('expense', 'housing', 22000, 2, 'Rent');
  addCurrent('expense', 'health', 2000, 3, 'Gym membership');
  addCurrent('expense', 'utilities', 999, 5, 'Internet bill');
  addCurrent('expense', 'groceries', 6840, 6, 'Weekly groceries');
  addCurrent('expense', 'learning', 1499, 9, 'Online course');
  addCurrent('expense', 'fun', 650, 14, 'Movie night');
  addCurrent('expense', 'health', 480, 17, 'Pharmacy');
  addCurrent('expense', 'food', 1850, 20, 'Dinner with friends');
  addCurrent('expense', 'transport', 2240, 22, 'Metro and cabs');
  addCurrent('expense', 'shopping', 4299, 24, 'New running shoes');

  return {
    settings: { ...DEFAULT_SETTINGS },
    goals,
    tasks,
    habits,
    transactions,
  };
}

function todayISOFrom(now) {
  return toISODate(now);
}

export function createEmptyData(settings = DEFAULT_SETTINGS) {
  return {
    settings: { ...settings },
    goals: [],
    tasks: [],
    habits: [],
    transactions: [],
  };
}
