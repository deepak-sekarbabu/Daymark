import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from './constants';
import { fetchWorkspaceSnapshot } from './cloudSync';

function createClient(result) {
  const query = { select: vi.fn().mockResolvedValue(result) };
  return { client: { from: vi.fn(() => query) }, query };
}

describe('fetchWorkspaceSnapshot', () => {
  it('fetches and maps all cloud rows into one snapshot', async () => {
    const rows = [
      {
        collection: 'tasks',
        id: 'task-1',
        data: { id: 'task-1', title: 'Cloud task' },
        updated_at: '2027-01-01T10:00:00.000Z',
        deleted_at: null,
      },
    ];
    const { client, query } = createClient({ data: rows, error: null });

    await expect(fetchWorkspaceSnapshot(client)).resolves.toEqual({
      data: {
        settings: DEFAULT_SETTINGS,
        goals: [],
        tasks: [{ id: 'task-1', title: 'Cloud task' }],
        habits: [],
        transactions: [],
      },
      tombstonedIds: new Set(),
      maxUpdatedAt: '2027-01-01T10:00:00.000Z',
    });
    expect(client.from).toHaveBeenCalledWith('daymark_records');
    expect(query.select).toHaveBeenCalledWith('collection, id, data, updated_at, deleted_at');
  });

  it('surfaces cloud read failures', async () => {
    const { client } = createClient({ data: null, error: { message: 'read denied' } });

    await expect(fetchWorkspaceSnapshot(client)).rejects.toThrow('read denied');
  });
});
