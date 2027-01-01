import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { STORAGE_KEYS } from '../lib/constants';
import { mergeData } from '../lib/backup';
import { toggleCheckin } from '../lib/calculations';
import { todayISO } from '../lib/dates';
import { createEmptyData, createSeedData } from '../lib/seed';
import {
  getInitialTheme,
  loadStoredData,
  readPreference,
  removePreference,
  saveStoredData,
  writePreference,
} from '../lib/storage';

const AppContext = createContext(null);

function reducer(state, action) {
  switch (action.type) {
    case 'goal/add':
      return { ...state, goals: [action.goal, ...state.goals] };
    case 'goal/update':
      return {
        ...state,
        goals: state.goals.map((goal) => (goal.id === action.goal.id ? action.goal : goal)),
      };
    case 'goal/delete':
      return { ...state, goals: state.goals.filter((goal) => goal.id !== action.id) };
    case 'goal/toggleMilestone':
      return {
        ...state,
        goals: state.goals.map((goal) =>
          goal.id === action.goalId
            ? {
                ...goal,
                milestones: goal.milestones.map((milestone) =>
                  milestone.id === action.milestoneId
                    ? { ...milestone, done: !milestone.done }
                    : milestone,
                ),
              }
            : goal,
        ),
      };
    case 'task/add':
      return { ...state, tasks: [...state.tasks, action.task] };
    case 'task/update':
      return {
        ...state,
        tasks: state.tasks.map((task) => (task.id === action.task.id ? action.task : task)),
      };
    case 'task/toggle':
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.id ? { ...task, done: !task.done } : task,
        ),
      };
    case 'task/delete':
      return { ...state, tasks: state.tasks.filter((task) => task.id !== action.id) };
    case 'habit/add':
      return { ...state, habits: [...state.habits, action.habit] };
    case 'habit/update':
      return {
        ...state,
        habits: state.habits.map((habit) => (habit.id === action.habit.id ? action.habit : habit)),
      };
    case 'habit/delete':
      return { ...state, habits: state.habits.filter((habit) => habit.id !== action.id) };
    case 'habit/toggle': {
      const today = todayISO();
      return {
        ...state,
        habits: state.habits.map((habit) => {
          if (habit.id !== action.habitId) return habit;
          if (action.date > today || action.date < habit.startDate) return habit;
          return { ...habit, checkins: toggleCheckin(habit.checkins, action.date) };
        }),
      };
    }
    case 'txn/add':
      return { ...state, transactions: [...state.transactions, action.transaction] };
    case 'txn/update':
      return {
        ...state,
        transactions: state.transactions.map((transaction) =>
          transaction.id === action.transaction.id ? action.transaction : transaction,
        ),
      };
    case 'txn/delete':
      return {
        ...state,
        transactions: state.transactions.filter((transaction) => transaction.id !== action.id),
      };
    case 'settings/update':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'data/replace':
      return action.data;
    case 'data/merge':
      return mergeData(state, action.incoming);
    case 'data/seed':
      return action.data;
    case 'data/clear':
      return createEmptyData(state.settings);
    default:
      return state;
  }
}

function bootstrap() {
  const stored = loadStoredData();
  if (stored.status === 'ok') return { data: stored.data, recoveryError: null };
  if (stored.status === 'invalid') {
    return {
      data: createSeedData(),
      recoveryError: 'Saved data could not be read, so Daymark opened with fresh starter data.',
    };
  }
  return { data: createSeedData(), recoveryError: null };
}

export function AppProvider({ children }) {
  const [boot] = useState(bootstrap);
  const [data, dispatch] = useReducer(reducer, boot.data);
  const [theme, setTheme] = useState(getInitialTheme);
  const [toast, setToast] = useState(null);
  const [starterDismissed, setStarterDismissed] = useState(
    () => readPreference(STORAGE_KEYS.sampleDismissed) === '1',
  );
  const toastTimer = useRef(null);
  const didAnnounceRecovery = useRef(false);
  const lastPersistError = useRef(null);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const notify = useCallback((message, tone = 'success') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now() + Math.random(), message, tone });
    toastTimer.current = setTimeout(
      () => setToast(null),
      tone === 'error' ? 5200 : 3200,
    );
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#100F18' : '#F4EEE1');
    writePreference(STORAGE_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    if (didAnnounceRecovery.current) return;
    didAnnounceRecovery.current = true;
    if (boot.recoveryError) notify(boot.recoveryError, 'error');
  }, [boot.recoveryError, notify]);

  useEffect(() => {
    const result = saveStoredData(data);
    if (!result.ok) {
      if (lastPersistError.current !== result.error) {
        lastPersistError.current = result.error;
        notify(result.error, 'error');
      }
    } else {
      lastPersistError.current = null;
    }
  }, [data, notify]);

  const setStarterNoticeVisible = useCallback((visible) => {
    if (visible) removePreference(STORAGE_KEYS.sampleDismissed);
    else writePreference(STORAGE_KEYS.sampleDismissed, '1');
    setStarterDismissed(!visible);
  }, []);

  const actions = useMemo(
    () => ({
      addGoal: (goal) => dispatch({ type: 'goal/add', goal }),
      updateGoal: (goal) => dispatch({ type: 'goal/update', goal }),
      deleteGoal: (id) => dispatch({ type: 'goal/delete', id }),
      toggleMilestone: (goalId, milestoneId) =>
        dispatch({ type: 'goal/toggleMilestone', goalId, milestoneId }),
      addTask: (task) => dispatch({ type: 'task/add', task }),
      updateTask: (task) => dispatch({ type: 'task/update', task }),
      toggleTask: (id) => dispatch({ type: 'task/toggle', id }),
      deleteTask: (id) => dispatch({ type: 'task/delete', id }),
      addHabit: (habit) => dispatch({ type: 'habit/add', habit }),
      updateHabit: (habit) => dispatch({ type: 'habit/update', habit }),
      deleteHabit: (id) => dispatch({ type: 'habit/delete', id }),
      toggleHabit: (habitId, date) => dispatch({ type: 'habit/toggle', habitId, date }),
      addTransaction: (transaction) => dispatch({ type: 'txn/add', transaction }),
      updateTransaction: (transaction) => dispatch({ type: 'txn/update', transaction }),
      deleteTransaction: (id) => dispatch({ type: 'txn/delete', id }),
      updateSettings: (patch) => dispatch({ type: 'settings/update', patch }),
      replaceData: (nextData) => {
        dispatch({ type: 'data/replace', data: nextData });
        setStarterNoticeVisible(false);
      },
      mergeBackup: (incoming) => dispatch({ type: 'data/merge', incoming }),
      loadSample: () => {
        dispatch({ type: 'data/seed', data: createSeedData() });
        setStarterNoticeVisible(true);
      },
      clearAll: () => {
        dispatch({ type: 'data/clear' });
        setStarterNoticeVisible(false);
      },
    }),
    [setStarterNoticeVisible],
  );

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  const value = useMemo(
    () => ({
      data,
      theme,
      toggleTheme,
      toast,
      notify,
      dismissToast,
      starterDismissed,
      setStarterNoticeVisible,
      ...actions,
    }),
    [data, theme, toggleTheme, toast, notify, dismissToast, starterDismissed, setStarterNoticeVisible, actions],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
