import { BACKUP_APP, BACKUP_FORMAT, BACKUP_VERSION } from './schema';

export function createBackup(data, now = new Date()) {
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: {
      settings: { ...data.settings },
      goals: data.goals,
      tasks: data.tasks,
      habits: data.habits,
      transactions: data.transactions,
    },
  };
}

export function dataCounts(data) {
  return {
    goals: data.goals.length,
    tasks: data.tasks.length,
    habits: data.habits.length,
    transactions: data.transactions.length,
  };
}

export function totalCount(counts) {
  return counts.goals + counts.tasks + counts.habits + counts.transactions;
}

function mergeById(existing, incoming) {
  const incomingById = new Map(incoming.map((item) => [item.id, item]));
  const existingIds = new Set(existing.map((item) => item.id));
  return [
    ...existing.map((item) => incomingById.get(item.id) ?? item),
    ...incoming.filter((item) => !existingIds.has(item.id)),
  ];
}

/** Adds new records and replaces records with matching ids. Current preferences stay. */
export function mergeData(current, incoming) {
  return {
    settings: { ...current.settings },
    goals: mergeById(current.goals, incoming.goals),
    tasks: mergeById(current.tasks, incoming.tasks),
    habits: mergeById(current.habits, incoming.habits),
    transactions: mergeById(current.transactions, incoming.transactions),
  };
}

export function backupFilename(now = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `daymark-backup-${stamp}.json`;
}
