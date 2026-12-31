import {
  COLOR_KEYS,
  CURRENCY_CODES,
  DEFAULT_SETTINGS,
  EXPENSE_CATEGORY_IDS,
  GOAL_CATEGORY_IDS,
  HABIT_ICON_NAMES,
  INCOME_CATEGORY_IDS,
  LIMITS,
  PRIORITY_IDS,
} from './constants';
import { isValidISODate } from './dates';

export const BACKUP_APP = 'daymark';
export const BACKUP_FORMAT = 'daymark-backup';
export const BACKUP_VERSION = 1;
export const MAX_REPORTED_ERRORS = 20;

const MAX_ID_LENGTH = 100;
const MAX_TEXT = 1_000_000_000_000;

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTimestamp(value) {
  return (
    typeof value === 'string' &&
    value.length <= 50 &&
    !Number.isNaN(Date.parse(value))
  );
}

function finishOk(data, meta) {
  return { ok: true, data, meta };
}

function finishErrors(errors, totalErrors) {
  return { ok: false, errors, totalErrors };
}

function takeId(value, label, errors, seen) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > MAX_ID_LENGTH) {
    errors.push(`${label}: "id" must be a non-empty string up to ${MAX_ID_LENGTH} characters.`);
    return null;
  }
  const id = value.trim();
  if (seen.has(id)) {
    errors.push(`${label}: duplicate id "${id}".`);
  } else {
    seen.add(id);
  }
  return id;
}

function takeText(value, field, label, errors, { required = false, max = 120, fallback = '' } = {}) {
  if (value === undefined || value === null) {
    if (required) errors.push(`${label}: "${field}" is required.`);
    return fallback;
  }
  if (typeof value !== 'string') {
    errors.push(`${label}: "${field}" must be text.`);
    return fallback;
  }
  const text = value.trim();
  if (required && !text) {
    errors.push(`${label}: "${field}" cannot be empty.`);
    return fallback;
  }
  if (text.length > max) {
    errors.push(`${label}: "${field}" must be at most ${max} characters.`);
    return fallback;
  }
  return text;
}

function takeEnum(value, field, allowed, label, errors, fallback) {
  if (typeof value !== 'string' || !allowed.includes(value)) {
    errors.push(`${label}: "${field}" must be one of: ${allowed.join(', ')}.`);
    return fallback;
  }
  return value;
}

function takeDate(value, field, label, errors) {
  if (!isValidISODate(value)) {
    errors.push(`${label}: "${field}" must be a real date in YYYY-MM-DD format.`);
    return null;
  }
  return value;
}

function takeTimestamp(value, field, label, errors, nowIso) {
  if (value === undefined || value === null) return nowIso;
  if (!isTimestamp(value)) {
    errors.push(`${label}: "${field}" must be a valid timestamp.`);
    return nowIso;
  }
  return new Date(value).toISOString();
}

function takeBoolean(value, field, label, errors) {
  if (typeof value !== 'boolean') {
    errors.push(`${label}: "${field}" must be true or false.`);
    return false;
  }
  return value;
}

function pushItemErrors(itemErrors, fail) {
  for (const message of itemErrors) fail(message);
}

function validateGoal(raw, index, seen, nowIso, fail) {
  const label = `Goal ${index + 1}`;
  if (!isPlainObject(raw)) {
    fail(`${label} must be an object.`);
    return null;
  }
  const errors = [];
  const id = takeId(raw.id, label, errors, seen);
  const title = takeText(raw.title, 'title', label, errors, { required: true, max: 120 });
  const category = takeEnum(raw.category, 'category', GOAL_CATEGORY_IDS, label, errors, 'personal');
  const targetDate = takeDate(raw.targetDate, 'targetDate', label, errors);
  const notes = takeText(raw.notes, 'notes', label, errors, { max: 600 });
  const createdAt = takeTimestamp(raw.createdAt, 'createdAt', label, errors, nowIso);
  let milestones = [];
  if (!Array.isArray(raw.milestones)) {
    errors.push(`${label}: "milestones" must be a list.`);
  } else if (raw.milestones.length > LIMITS.milestonesPerGoal) {
    errors.push(`${label}: "milestones" can contain at most ${LIMITS.milestonesPerGoal} items.`);
  } else {
    const milestoneIds = new Set();
    milestones = raw.milestones.map((milestone, milestoneIndex) => {
      const milestoneLabel = `${label}, milestone ${milestoneIndex + 1}`;
      if (!isPlainObject(milestone)) {
        errors.push(`${milestoneLabel} must be an object.`);
        return null;
      }
      const milestoneErrors = [];
      const milestoneId = takeId(milestone.id, milestoneLabel, milestoneErrors, milestoneIds);
      const text = takeText(milestone.text, 'text', milestoneLabel, milestoneErrors, {
        required: true,
        max: 160,
      });
      const done = takeBoolean(milestone.done, 'done', milestoneLabel, milestoneErrors);
      for (const message of milestoneErrors) errors.push(message);
      return milestoneErrors.length || !milestoneId || !text ? null : { id: milestoneId, text, done };
    });
  }
  pushItemErrors(errors, fail);
  if (errors.length || !id || !targetDate) return null;
  return {
    id,
    title,
    category,
    targetDate,
    notes,
    milestones: milestones.filter(Boolean),
    createdAt,
  };
}

function validateTask(raw, index, seen, nowIso, fail) {
  const label = `Task ${index + 1}`;
  if (!isPlainObject(raw)) {
    fail(`${label} must be an object.`);
    return null;
  }
  const errors = [];
  const id = takeId(raw.id, label, errors, seen);
  const title = takeText(raw.title, 'title', label, errors, { required: true, max: 140 });
  const date = takeDate(raw.date, 'date', label, errors);
  const priority = takeEnum(raw.priority, 'priority', PRIORITY_IDS, label, errors, 'medium');
  const done = takeBoolean(raw.done, 'done', label, errors);
  const createdAt = takeTimestamp(raw.createdAt, 'createdAt', label, errors, nowIso);
  let time = '';
  if (raw.time !== undefined && raw.time !== null && raw.time !== '') {
    if (typeof raw.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time)) {
      errors.push(`${label}: "time" must use 24-hour HH:MM format.`);
    } else {
      time = raw.time;
    }
  }
  pushItemErrors(errors, fail);
  if (errors.length || !id || !date) return null;
  return { id, title, date, time, priority, done, createdAt };
}

function validateHabit(raw, index, seen, nowIso, fail) {
  const label = `Habit ${index + 1}`;
  if (!isPlainObject(raw)) {
    fail(`${label} must be an object.`);
    return null;
  }
  const errors = [];
  const id = takeId(raw.id, label, errors, seen);
  const name = takeText(raw.name, 'name', label, errors, { required: true, max: 60 });
  const icon = takeEnum(raw.icon, 'icon', HABIT_ICON_NAMES, label, errors, 'BookOpen');
  const color = takeEnum(raw.color, 'color', COLOR_KEYS, label, errors, 'sun');
  const startDate = takeDate(raw.startDate, 'startDate', label, errors);
  const createdAt = takeTimestamp(raw.createdAt, 'createdAt', label, errors, nowIso);
  const checkins = [];
  if (!Array.isArray(raw.checkins)) {
    errors.push(`${label}: "checkins" must be a list of dates.`);
  } else if (raw.checkins.length > LIMITS.checkinsPerHabit) {
    errors.push(`${label}: "checkins" can contain at most ${LIMITS.checkinsPerHabit} dates.`);
  } else {
    const seenDates = new Set();
    raw.checkins.forEach((date, dateIndex) => {
      if (!isValidISODate(date)) {
        errors.push(`${label}: check-in ${dateIndex + 1} must be a real date in YYYY-MM-DD format.`);
      } else if (!seenDates.has(date)) {
        seenDates.add(date);
        checkins.push(date);
      }
    });
  }
  pushItemErrors(errors, fail);
  if (errors.length || !id || !startDate) return null;
  checkins.sort();
  return { id, name, icon, color, startDate, checkins, createdAt };
}

function validateTransaction(raw, index, seen, nowIso, fail) {
  const label = `Transaction ${index + 1}`;
  if (!isPlainObject(raw)) {
    fail(`${label} must be an object.`);
    return null;
  }
  const errors = [];
  const id = takeId(raw.id, label, errors, seen);
  const type = takeEnum(raw.type, 'type', ['expense', 'income'], label, errors, 'expense');
  const amount = raw.amount;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > MAX_TEXT) {
    errors.push(`${label}: "amount" must be a positive number no greater than ${MAX_TEXT}.`);
  }
  const allowedCategories = type === 'income' ? INCOME_CATEGORY_IDS : EXPENSE_CATEGORY_IDS;
  const category = takeEnum(raw.category, 'category', allowedCategories, label, errors, 'other-expense');
  const date = takeDate(raw.date, 'date', label, errors);
  const note = takeText(raw.note, 'note', label, errors, { max: 120 });
  const createdAt = takeTimestamp(raw.createdAt, 'createdAt', label, errors, nowIso);
  pushItemErrors(errors, fail);
  if (errors.length || !id || !date) return null;
  return {
    id,
    type,
    amount: Math.round((amount + Number.EPSILON) * 100) / 100,
    category,
    date,
    note,
    createdAt,
  };
}

/**
 * Validates and normalizes a Daymark backup wrapper or a raw data object.
 * Never throws on malformed input; returns readable errors instead.
 */
export function validateBackup(raw, options = {}) {
  const nowIso = (options.now ?? new Date()).toISOString();
  const errors = [];
  let totalErrors = 0;
  const fail = (message) => {
    totalErrors += 1;
    if (errors.length < MAX_REPORTED_ERRORS) errors.push(message);
  };

  if (!isPlainObject(raw)) {
    fail('That file does not contain a Daymark backup object.');
    return finishErrors(errors, totalErrors);
  }

  let source = raw;
  let exportedAt = null;
  let wrapped = false;

  if ('app' in raw || 'data' in raw || 'format' in raw) {
    wrapped = true;
    if (raw.app !== BACKUP_APP) {
      fail('This is not a Daymark backup. The "app" marker must be "daymark".');
    }
    if (raw.format !== undefined && raw.format !== BACKUP_FORMAT) {
      fail(`Unsupported backup format "${String(raw.format)}". Expected "${BACKUP_FORMAT}".`);
    }
    if (raw.version !== BACKUP_VERSION) {
      fail(`Unsupported backup version (${raw.version ?? 'missing'}). Daymark reads version ${BACKUP_VERSION} backups.`);
    }
    if (raw.exportedAt !== undefined) {
      if (isTimestamp(raw.exportedAt)) exportedAt = new Date(raw.exportedAt).toISOString();
      else fail('"exportedAt" must be a valid timestamp.');
    }
    if (!isPlainObject(raw.data)) {
      fail('The backup is missing its "data" object.');
      source = null;
    } else {
      source = raw.data;
    }
  } else if (raw.version !== undefined && raw.version !== BACKUP_VERSION) {
    fail(`Unsupported data version (${raw.version ?? 'missing'}). Daymark reads version ${BACKUP_VERSION}.`);
  }

  if (source) {
    const names = ['goals', 'tasks', 'habits', 'transactions'];
    const arrays = {};
    for (const name of names) {
      if (!Array.isArray(source[name])) {
        fail(`"${name}" must be a list.`);
        arrays[name] = [];
      } else if (source[name].length > LIMITS[name]) {
        fail(`"${name}" can contain at most ${LIMITS[name]} items.`);
        arrays[name] = [];
      } else {
        arrays[name] = source[name];
      }
    }

    let settings = { ...DEFAULT_SETTINGS };
    if (source.settings !== undefined) {
      if (!isPlainObject(source.settings)) {
        fail('"settings" must be an object.');
      } else {
        if (source.settings.name !== undefined) {
          if (typeof source.settings.name !== 'string' || source.settings.name.trim().length > 60) {
            fail('"settings.name" must be text up to 60 characters.');
          } else {
            settings.name = source.settings.name.trim();
          }
        }
        if (source.settings.currency !== undefined) {
          if (!CURRENCY_CODES.includes(source.settings.currency)) {
            fail(`"settings.currency" must be one of: ${CURRENCY_CODES.join(', ')}.`);
          } else {
            settings.currency = source.settings.currency;
          }
        }
      }
    }

    const goals = [];
    const goalIds = new Set();
    arrays.goals.forEach((goal, index) => {
      const normalized = validateGoal(goal, index, goalIds, nowIso, fail);
      if (normalized) goals.push(normalized);
    });

    const tasks = [];
    const taskIds = new Set();
    arrays.tasks.forEach((task, index) => {
      const normalized = validateTask(task, index, taskIds, nowIso, fail);
      if (normalized) tasks.push(normalized);
    });

    const habits = [];
    const habitIds = new Set();
    arrays.habits.forEach((habit, index) => {
      const normalized = validateHabit(habit, index, habitIds, nowIso, fail);
      if (normalized) habits.push(normalized);
    });

    const transactions = [];
    const transactionIds = new Set();
    arrays.transactions.forEach((transaction, index) => {
      const normalized = validateTransaction(transaction, index, transactionIds, nowIso, fail);
      if (normalized) transactions.push(normalized);
    });

    if (totalErrors === 0) {
      return finishOk(
        { goals, tasks, habits, transactions, settings },
        { exportedAt, wrapped },
      );
    }
  }

  return finishErrors(errors, totalErrors);
}
