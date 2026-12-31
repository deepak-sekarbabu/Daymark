import { describe, expect, it } from 'vitest';
import {
  backupFilename,
  createBackup,
  dataCounts,
  mergeData,
  totalCount,
} from './backup';
import {
  BACKUP_APP,
  BACKUP_FORMAT,
  BACKUP_VERSION,
  MAX_REPORTED_ERRORS,
  validateBackup,
} from './schema';
import { createEmptyData, createSeedData } from './seed';

const FIXED_NOW = new Date('2027-01-15T09:30:00.000Z');

function emptyRaw(overrides = {}) {
  return {
    goals: [],
    tasks: [],
    habits: [],
    transactions: [],
    settings: { name: 'Asha', currency: 'INR' },
    ...overrides,
  };
}

function wrapped(data, overrides = {}) {
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: FIXED_NOW.toISOString(),
    data,
    ...overrides,
  };
}

const validGoal = () => ({
  id: 'goal-1',
  title: 'Run a half marathon',
  category: 'health',
  targetDate: '2027-08-15',
  notes: 'Steady wins.',
  createdAt: '2027-01-01T00:00:00.000Z',
  milestones: [
    { id: 'm1', text: 'Register', done: true },
    { id: 'm2', text: 'Run 15 km', done: false },
  ],
});

const validTask = () => ({
  id: 'task-1',
  title: 'Morning run',
  date: '2027-01-15',
  time: '07:00',
  priority: 'medium',
  done: false,
  createdAt: '2027-01-01T00:00:00.000Z',
});

const validHabit = () => ({
  id: 'habit-1',
  name: 'Read 10 pages',
  icon: 'BookOpen',
  color: 'grape',
  startDate: '2027-01-01',
  checkins: ['2027-01-02', '2027-01-03'],
  createdAt: '2027-01-01T00:00:00.000Z',
});

const validTransaction = (overrides = {}) => ({
  id: 'txn-1',
  type: 'expense',
  category: 'food',
  amount: 250.5,
  date: '2027-01-15',
  note: 'Lunch',
  createdAt: '2027-01-15T08:00:00.000Z',
  ...overrides,
});

function validData() {
  return emptyRaw({
    goals: [validGoal()],
    tasks: [validTask()],
    habits: [validHabit()],
    transactions: [validTransaction()],
  });
}

function expectInvalid(raw, pattern) {
  const result = validateBackup(raw, { now: FIXED_NOW });
  expect(result.ok).toBe(false);
  if (pattern) {
    expect(result.errors.join('\n')).toMatch(pattern);
  }
  return result;
}

describe('validateBackup — accepted input', () => {
  it('accepts a wrapped backup and keeps the export timestamp', () => {
    const result = validateBackup(wrapped(validData()), { now: FIXED_NOW });
    expect(result.ok).toBe(true);
    expect(result.meta).toEqual({ exportedAt: FIXED_NOW.toISOString(), wrapped: true });
    expect(result.data.goals).toHaveLength(1);
    expect(result.data.tasks[0]).toEqual(validTask());
  });

  it('accepts raw data with or without a version and reports it as unwrapped', () => {
    const raw = validateBackup(validData(), { now: FIXED_NOW });
    expect(raw.ok).toBe(true);
    expect(raw.meta).toEqual({ exportedAt: null, wrapped: false });

    const versioned = validateBackup({ version: 1, ...validData() }, { now: FIXED_NOW });
    expect(versioned.ok).toBe(true);
    expect(versioned.meta.wrapped).toBe(false);
  });

  it('round-trips the starter workspace and its counts', () => {
    const seed = createSeedData(FIXED_NOW);
    expect(dataCounts(seed)).toEqual({ goals: 4, tasks: 11, habits: 4, transactions: 45 });
    expect(totalCount(dataCounts(seed))).toBe(64);

    const backup = createBackup(seed, FIXED_NOW);
    const result = validateBackup(JSON.parse(JSON.stringify(backup)), { now: FIXED_NOW });
    expect(result.ok).toBe(true);
    expect(result.data).toEqual(seed);
    expect(result.meta).toEqual({ exportedAt: FIXED_NOW.toISOString(), wrapped: true });
  });

  it('normalises trims, defaults, timestamps, check-ins and money precision', () => {
    const raw = emptyRaw({
      settings: { name: '  Asha  ', currency: 'USD' },
      goals: [{ ...validGoal(), title: '  Run a half  ', notes: undefined }],
      tasks: [{ id: 'task-1', title: '  Stretch  ', date: '2027-01-15', priority: 'high', done: true }],
      habits: [{ ...validHabit(), checkins: ['2027-01-03', '2027-01-02', '2027-01-03', 'bad'] }],
      transactions: [{ id: 'txn-1', type: 'expense', category: 'food', amount: 10.005, date: '2027-01-15' }],
    });
    const result = validateBackup(raw, { now: FIXED_NOW });
    expect(result.ok).toBe(false); // bad check-in date is reported, not silently dropped

    const clean = emptyRaw({
      settings: { name: '  Asha  ', currency: 'USD' },
      goals: [{ ...validGoal(), title: '  Run a half  ', notes: undefined }],
      tasks: [{ id: 'task-1', title: '  Stretch  ', date: '2027-01-15', priority: 'high', done: true }],
      habits: [{ ...validHabit(), checkins: ['2027-01-03', '2027-01-02', '2027-01-03'] }],
      transactions: [{ id: 'txn-1', type: 'expense', category: 'food', amount: 10.005, date: '2027-01-15' }],
    });
    const ok = validateBackup(clean, { now: FIXED_NOW });
    expect(ok.ok).toBe(true);
    expect(ok.data.settings).toEqual({ name: 'Asha', currency: 'USD' });
    expect(ok.data.goals[0].title).toBe('Run a half');
    expect(ok.data.goals[0].notes).toBe('');
    expect(ok.data.tasks[0]).toMatchObject({
      title: 'Stretch',
      time: '',
      createdAt: FIXED_NOW.toISOString(),
    });
    expect(ok.data.habits[0].checkins).toEqual(['2027-01-02', '2027-01-03']);
    expect(ok.data.transactions[0].amount).toBe(10.01);
    expect(ok.data.transactions[0].note).toBe('');
    expect(ok.data.transactions[0].createdAt).toBe(FIXED_NOW.toISOString());
  });

  it('allows missing arrays (treated as empty) and keeps default settings', () => {
    const result = validateBackup({}, { now: FIXED_NOW });
    expect(result.ok).toBe(false); // raw data still requires the four lists
    expect(result.errors).toEqual([
      '"goals" must be a list.',
      '"tasks" must be a list.',
      '"habits" must be a list.',
      '"transactions" must be a list.',
    ]);

    const wrappedEmpty = validateBackup(
      wrapped({ goals: [], tasks: [], habits: [], transactions: [] }),
      { now: FIXED_NOW },
    );
    expect(wrappedEmpty.ok).toBe(true);
    expect(wrappedEmpty.data.settings).toEqual({ name: '', currency: 'INR' });
  });
});

describe('validateBackup — rejected input', () => {
  it('rejects non-objects and foreign backup wrappers', () => {
    expectInvalid(null, /does not contain a Daymark backup object/);
    expectInvalid([], /does not contain a Daymark backup object/);
    expectInvalid('{}', /does not contain a Daymark backup object/);
    expectInvalid(wrapped(validData(), { app: 'other-app' }), /not a Daymark backup/);
    expectInvalid(wrapped(validData(), { format: 'someone-else' }), /Unsupported backup format/);
    expectInvalid(wrapped(validData(), { version: 2 }), /Unsupported backup version \(2\)/);
    expectInvalid(wrapped(validData(), { version: undefined }), /Unsupported backup version \(missing\)/);
    expectInvalid(wrapped(null), /missing its "data" object/);
    expectInvalid(wrapped(validData(), { exportedAt: 'yesterday' }), /"exportedAt" must be a valid timestamp/);
    expectInvalid({ version: 9, ...validData() }, /Unsupported data version \(9\)/);
  });

  it('rejects wrong list types and oversized collections', () => {
    expectInvalid(wrapped({ ...validData(), goals: {} }), /"goals" must be a list/);
    const tooManyTasks = Array.from({ length: 5001 }, (_, index) => ({
      ...validTask(),
      id: `task-${index}`,
    }));
    const result = expectInvalid(
      wrapped({ ...validData(), tasks: tooManyTasks }),
      /"tasks" can contain at most 5000 items/,
    );
    expect(result.errors).toHaveLength(1);
  });

  it('rejects malformed settings', () => {
    expectInvalid(wrapped(emptyRaw({ settings: [] })), /"settings" must be an object/);
    expectInvalid(wrapped(emptyRaw({ settings: { name: 42 } })), /"settings.name" must be text/);
    expectInvalid(wrapped(emptyRaw({ settings: { name: 'x'.repeat(61) } })), /"settings.name" must be text/);
    expectInvalid(wrapped(emptyRaw({ settings: { currency: 'XYZ' } })), /"settings.currency" must be one of/);
  });

  it('reports goal problems precisely and keeps checking other goals', () => {
    const badGoal = {
      ...validGoal(),
      id: 'goal-bad',
      title: '   ',
      category: 'napping',
      targetDate: '2027-02-30',
      notes: 'x'.repeat(601),
      milestones: [{ id: 'm1', text: '', done: 'yes' }],
    };
    const result = expectInvalid(
      wrapped({ ...validData(), goals: [validGoal(), badGoal] }),
      /Goal 2: "title" cannot be empty/,
    );
    const text = result.errors.join('\n');
    expect(text).toMatch(/Goal 2: "category" must be one of/);
    expect(text).toMatch(/Goal 2: "targetDate" must be a real date/);
    expect(text).toMatch(/Goal 2: "notes" must be at most 600 characters/);
    expect(text).toMatch(/Goal 2, milestone 1: "text" cannot be empty/);
    expect(text).toMatch(/Goal 2, milestone 1: "done" must be true or false/);
    expect(result.totalErrors).toBe(6);
  });

  it('rejects missing or non-list milestones and invalid milestone shapes', () => {
    expectInvalid(
      wrapped({ ...validData(), goals: [{ ...validGoal(), milestones: 'none' }] }),
      /"milestones" must be a list/,
    );
    expectInvalid(
      wrapped({ ...validData(), goals: [{ ...validGoal(), milestones: [null] }] }),
      /Goal 1, milestone 1 must be an object/,
    );
    expectInvalid(
      wrapped({ ...validData(), goals: [{ ...validGoal(), milestones: [{ id: '', text: 'x', done: true }] }] }),
      /milestone 1: "id" must be a non-empty string/,
    );
    expectInvalid(
      wrapped({
        ...validData(),
        goals: [
          {
            ...validGoal(),
            milestones: [
              { id: 'dup', text: 'One', done: false },
              { id: 'dup', text: 'Two', done: false },
            ],
          },
        ],
      }),
      /duplicate id "dup"/,
    );
  });

  it('rejects task problems including invalid times and priorities', () => {
    const badTask = {
      id: 'task-bad',
      title: '',
      date: '15-01-2027',
      time: '25:61',
      priority: 'urgent',
      done: 'no',
    };
    const result = expectInvalid(wrapped({ ...validData(), tasks: [badTask] }), /Task 1: "title" cannot be empty/);
    const text = result.errors.join('\n');
    expect(text).toMatch(/Task 1: "date" must be a real date/);
    expect(text).toMatch(/Task 1: "priority" must be one of: high, medium, low/);
    expect(text).toMatch(/Task 1: "done" must be true or false/);
    expect(text).toMatch(/Task 1: "time" must use 24-hour HH:MM format/);
    expect(result.totalErrors).toBe(5);
  });

  it('rejects habit problems but accepts start dates after today', () => {
    const badHabit = {
      ...validHabit(),
      name: '',
      icon: 'Rocket',
      color: 'neon',
      startDate: '2027-13-01',
      checkins: 'daily',
    };
    const result = expectInvalid(wrapped({ ...validData(), habits: [badHabit] }), /Habit 1: "name" cannot be empty/);
    const text = result.errors.join('\n');
    expect(text).toMatch(/Habit 1: "icon" must be one of/);
    expect(text).toMatch(/Habit 1: "color" must be one of/);
    expect(text).toMatch(/Habit 1: "startDate" must be a real date/);
    expect(text).toMatch(/Habit 1: "checkins" must be a list of dates/);

    const future = validateBackup(
      wrapped({ ...validData(), habits: [{ ...validHabit(), startDate: '2027-06-01', checkins: [] }] }),
      { now: FIXED_NOW },
    );
    expect(future.ok).toBe(true);
  });

  it('rejects bad check-in dates', () => {
    expectInvalid(
      wrapped({ ...validData(), habits: [{ ...validHabit(), checkins: ['2027-01-02', '2026-02-30'] }] }),
      /check-in 2 must be a real date/,
    );
  });

  it('rejects invalid transaction amounts, types, categories and dates', () => {
    for (const amount of [0, -5, '100', Number.NaN, null, 1_000_000_000_001]) {
      expectInvalid(
        wrapped({ ...validData(), transactions: [validTransaction({ amount })] }),
        /"amount" must be a positive number/,
      );
    }
    expectInvalid(
      wrapped({ ...validData(), transactions: [validTransaction({ type: 'transfer' })] }),
      /"type" must be one of: expense, income/,
    );
    // Income category used on an expense and vice versa.
    expectInvalid(
      wrapped({
        ...validData(),
        transactions: [validTransaction({ type: 'expense', category: 'salary' })],
      }),
      /"category" must be one of: food, groceries/,
    );
    expectInvalid(
      wrapped({
        ...validData(),
        transactions: [validTransaction({ type: 'income', category: 'food' })],
      }),
      /"category" must be one of: salary, freelance/,
    );
    expectInvalid(
      wrapped({ ...validData(), transactions: [validTransaction({ date: '2027-02-29' })] }),
      /"date" must be a real date/,
    );
    const income = validateBackup(
      wrapped({
        ...validData(),
        transactions: [validTransaction({ type: 'income', category: 'freelance', amount: 1000 })],
      }),
      { now: FIXED_NOW },
    );
    expect(income.ok).toBe(true);
  });

  it('rejects duplicate ids within each collection', () => {
    expectInvalid(
      wrapped({ ...validData(), goals: [validGoal(), validGoal()] }),
      /Goal 2: duplicate id "goal-1"/,
    );
    expectInvalid(
      wrapped({ ...validData(), tasks: [validTask(), validTask()] }),
      /Task 2: duplicate id "task-1"/,
    );
    expectInvalid(
      wrapped({ ...validData(), habits: [validHabit(), validHabit()] }),
      /Habit 2: duplicate id "habit-1"/,
    );
    expectInvalid(
      wrapped({ ...validData(), transactions: [validTransaction(), validTransaction()] }),
      /Transaction 2: duplicate id "txn-1"/,
    );
  });

  it('reports the first 20 problems and counts the rest', () => {
    const tasks = Array.from({ length: 30 }, (_, index) => ({
      id: `task-${index}`,
      title: '',
      date: 'not-a-date',
      priority: 'medium',
      done: false,
    }));
    const result = validateBackup(wrapped({ ...validData(), tasks }), { now: FIXED_NOW });
    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(MAX_REPORTED_ERRORS);
    expect(result.totalErrors).toBe(60);
    expect(result.errors[0]).toBe('Task 1: "title" cannot be empty.');
    expect(result.errors[1]).toBe('Task 1: "date" must be a real date in YYYY-MM-DD format.');
    expect(result.errors[19]).toBe('Task 10: "date" must be a real date in YYYY-MM-DD format.');
  });

  it('never throws on hostile input shapes', () => {
    const hostile = [
      { app: 'daymark', format: 'daymark-backup', version: 1, data: [] },
      wrapped({ goals: [1, 'two', [], null] }),
      wrapped({ tasks: [{ id: {}, title: [], date: 0 }] }),
      wrapped({ habits: [{ id: 'h', name: 'x', icon: 'Moon', color: 'mint', startDate: '2027-01-01', checkins: [1, null, {}] }] }),
      wrapped({ transactions: [{ id: 't', type: 'income', category: 'gifts', amount: 10, date: '2027-01-01', note: 5 }] }),
    ];
    expect(() => validateBackup(hostile[0])).not.toThrow();
    expectInvalid(hostile[1], /Goal 1 must be an object/);
    expectInvalid(hostile[2], /Task 1: "id" must be a non-empty string/);
    expectInvalid(hostile[3], /check-in 1 must be a real date/);
    expectInvalid(hostile[4], /"note" must be text/);
  });
});

describe('backup helpers', () => {
  it('creates a wrapper without mutating the source and copies settings', () => {
    const source = validData();
    const backup = createBackup(source, FIXED_NOW);
    expect(backup).toMatchObject({
      app: 'daymark',
      format: 'daymark-backup',
      version: 1,
      exportedAt: FIXED_NOW.toISOString(),
    });
    expect(Object.keys(backup.data).sort()).toEqual([
      'goals',
      'habits',
      'settings',
      'tasks',
      'transactions',
    ]);
    backup.data.settings.name = 'Changed';
    expect(source.settings.name).toBe('Asha');

    const empty = createEmptyData({ name: 'Asha', currency: 'GBP' });
    expect(empty).toEqual({
      settings: { name: 'Asha', currency: 'GBP' },
      goals: [],
      tasks: [],
      habits: [],
      transactions: [],
    });
  });

  it('names backup files with a local timestamp', () => {
    expect(backupFilename(new Date(2027, 0, 5, 9, 7))).toBe('daymark-backup-20270105-0907.json');
    expect(backupFilename(new Date(2027, 10, 30, 23, 59))).toBe('daymark-backup-20271130-2359.json');
  });

  it('merges by id: incoming wins for matches, new ids are appended, order is kept', () => {
    const current = {
      settings: { name: 'Local', currency: 'INR' },
      goals: [
        { id: 'g1', title: 'Old title', milestones: [] },
        { id: 'g2', title: 'Keep me', milestones: [] },
      ],
      tasks: [{ id: 't1', title: 'Local task' }],
      habits: [{ id: 'h1', name: 'Local habit', checkins: ['2027-01-01'] }],
      transactions: [{ id: 'x1', amount: 10 }],
    };
    const incoming = {
      settings: { name: 'Remote', currency: 'USD' },
      goals: [
        { id: 'g1', title: 'New title', milestones: [{ id: 'm1', text: 'x', done: true }] },
        { id: 'g3', title: 'Brand new', milestones: [] },
      ],
      tasks: [{ id: 't2', title: 'Backup task' }],
      habits: [{ id: 'h1', name: 'Backup habit', checkins: ['2027-01-02'] }],
      transactions: [],
    };

    const merged = mergeData(current, incoming);
    expect(merged.settings).toEqual({ name: 'Local', currency: 'INR' });
    expect(merged.goals.map((goal) => goal.id)).toEqual(['g1', 'g2', 'g3']);
    expect(merged.goals[0].title).toBe('New title');
    expect(merged.goals[0].milestones).toHaveLength(1);
    expect(merged.goals[1].title).toBe('Keep me');
    expect(merged.tasks.map((task) => task.id)).toEqual(['t1', 't2']);
    expect(merged.habits).toEqual([{ id: 'h1', name: 'Backup habit', checkins: ['2027-01-02'] }]);
    expect(merged.transactions).toEqual([{ id: 'x1', amount: 10 }]);

    // Inputs are left untouched.
    expect(current.goals[0].title).toBe('Old title');
    expect(current.settings.name).toBe('Local');
    expect(incoming.goals).toHaveLength(2);
  });

  it('merging into an empty workspace adopts every backup record', () => {
    const incoming = validateBackup(wrapped(validData()), { now: FIXED_NOW }).data;
    const merged = mergeData(createEmptyData({ name: 'Local', currency: 'EUR' }), incoming);
    expect(merged).toEqual({ ...incoming, settings: { name: 'Local', currency: 'EUR' } });
  });

  it('counts items by collection', () => {
    const counts = dataCounts(validData());
    expect(counts).toEqual({ goals: 1, tasks: 1, habits: 1, transactions: 1 });
    expect(totalCount(counts)).toBe(4);
    expect(totalCount(dataCounts(createEmptyData()))).toBe(0);
  });
});
