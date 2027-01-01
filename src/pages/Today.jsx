import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CircleAlert,
  Flame,
  ListChecks,
  Plus,
  Sparkles,
  Target,
  WalletCards,
  X,
} from 'lucide-react';
import AppIcon from '../components/AppIcon';
import { ConfettiLayer, useConfetti } from '../components/Confetti';
import EmptyState from '../components/EmptyState';
import PageHeader from '../components/PageHeader';
import ProgressBar from '../components/ProgressBar';
import TaskRow from '../components/TaskRow';
import { ConfirmDialog } from '../components/Modal';
import { useApp } from '../state/AppContext';
import {
  goalProgress,
  habitStreak,
  monthlySummary,
} from '../lib/calculations';
import {
  COLORS,
  getCurrency,
  getGoalCategory,
  getPriority,
  PRIORITIES,
} from '../lib/constants';
import {
  formatLongDate,
  formatMonthLabel,
  monthOf,
  targetLabel,
} from '../lib/dates';
import { formatCurrency, formatPercent } from '../lib/format';
import { createId } from '../lib/id';
import { useToday } from '../lib/useToday';

const PRIORITY_RANK = Object.fromEntries(PRIORITIES.map((item, index) => [item.id, index]));

function HabitTodayButton({ habit, checked, today, onToggle }) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      aria-label={`${checked ? 'Undo' : 'Mark'} ${habit.name} ${checked ? 'for' : 'done for'} today`}
      onClick={(event) => onToggle(habit, event)}
      className="relative flex h-11 w-11 flex-none items-center justify-center rounded-full border-2 border-line text-on-accent shadow-pop-sm transition-transform active:scale-95"
      style={{ background: checked ? COLORS[habit.color] : 'var(--surface)' }}
    >
      <AnimatePresence initial={false} mode="wait">
        {checked ? (
          <motion.span
            key="done"
            initial={{ scale: 0, rotate: -25 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 560, damping: 22 }}
            className="flex"
          >
            <Check size={21} strokeWidth={3.3} aria-hidden="true" />
          </motion.span>
        ) : (
          <motion.span
            key="todo"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="flex text-soft"
          >
            <Plus size={20} strokeWidth={2.6} aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

export default function Today({ onNavigate }) {
  const {
    data,
    addTask,
    toggleTask,
    toggleHabit,
    clearAll,
    notify,
    starterDismissed,
    setStarterNoticeVisible,
  } = useApp();
  const today = useToday();
  const reduceMotion = useReducedMotion();
  const quickInputRef = useRef(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickError, setQuickError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const { bursts, burstFromElement } = useConfetti();

  const { name, currency } = data.settings;
  const currencyMeta = getCurrency(currency);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const heading = name ? `${greeting}, ${name}.` : `${greeting}.`;

  const todaysTasks = useMemo(
    () =>
      data.tasks
        .filter((task) => task.date === today)
        .sort(
          (left, right) =>
            Number(left.done) - Number(right.done) ||
            (left.time || '99:99').localeCompare(right.time || '99:99') ||
            PRIORITY_RANK[left.priority] - PRIORITY_RANK[right.priority] ||
            left.createdAt.localeCompare(right.createdAt),
        ),
    [data.tasks, today],
  );
  const doneCount = todaysTasks.filter((task) => task.done).length;
  const tasksPercent = todaysTasks.length ? (doneCount / todaysTasks.length) * 100 : 0;

  const habitsToday = useMemo(
    () => data.habits.filter((habit) => habit.startDate <= today),
    [data.habits, today],
  );
  const habitsDone = habitsToday.filter((habit) => habit.checkins.includes(today)).length;

  const nextGoal = useMemo(() => {
    const active = data.goals
      .map((goal) => ({ goal, progress: goalProgress(goal) }))
      .filter((item) => !item.progress.complete)
      .sort((left, right) => left.goal.targetDate.localeCompare(right.goal.targetDate));
    return active[0] ?? null;
  }, [data.goals]);

  const summary = useMemo(
    () => monthlySummary(data.transactions, monthOf(today)),
    [data.transactions, today],
  );

  const hasStarterData = useMemo(
    () =>
      [...data.goals, ...data.tasks, ...data.habits, ...data.transactions].some((item) =>
        item.id.startsWith('seed-'),
      ),
    [data],
  );
  const showStarterNotice = !starterDismissed && hasStarterData;

  const focusQuickAdd = () => {
    const input = quickInputRef.current;
    if (!input) return;
    input.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    input.focus({ preventScroll: true });
  };

  const handleQuickAdd = (event) => {
    event.preventDefault();
    const title = quickTitle.trim();
    if (!title) {
      setQuickError('Give your task a short name first.');
      quickInputRef.current?.focus();
      return;
    }
    if (title.length > 140) {
      setQuickError('Keep the task under 140 characters.');
      return;
    }
    addTask({
      id: createId('task'),
      title,
      date: today,
      time: '',
      priority: 'medium',
      done: false,
      createdAt: new Date().toISOString(),
    });
    setQuickTitle('');
    setQuickError('');
    notify('Task added to today.');
    quickInputRef.current?.focus();
  };

  const handleHabitToggle = (habit, event) => {
    const willCheck = !habit.checkins.includes(today);
    toggleHabit(habit.id, today);
    if (willCheck) burstFromElement(event.currentTarget, COLORS[habit.color]);
  };

  const spentPercent =
    summary.income > 0 ? Math.min(100, (summary.expense / summary.income) * 100) : 0;

  return (
    <div>
      <PageHeader
        title={heading}
        subtitle={formatLongDate(today)}
        actions={
          <button type="button" className="btn btn-primary" onClick={focusQuickAdd}>
            <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
            Add task
          </button>
        }
      />

      {showStarterNotice ? (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex flex-col gap-3 rounded-card border-2 border-line bg-grape px-4 py-3.5 text-on-accent shadow-pop sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-8 w-8 flex-none place-items-center rounded-xl border-2 border-line bg-surface text-ink">
              <Sparkles size={16} strokeWidth={2.4} aria-hidden="true" />
            </span>
            <p className="text-pretty text-sm font-semibold leading-snug">
              <strong className="font-extrabold">Starter data is ready to explore.</strong>{' '}
              Poke around, add your own, or clear it and begin with a blank page.
            </p>
          </div>
          <div className="flex flex-none items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              className="btn btn-sm bg-surface"
              onClick={() => setConfirmClear(true)}
            >
              Clear starter data
            </button>
            <button
              type="button"
              className="icon-btn h-9 w-9"
              onClick={() => setStarterNoticeVisible(false)}
              aria-label="Dismiss starter data notice"
              title="Dismiss"
            >
              <X size={18} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.32fr)_minmax(320px,0.68fr)]">
        <section className="card overflow-hidden" aria-labelledby="today-plan-heading">
          <div className="flex flex-col gap-4 border-b-2 border-line p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <h2
                id="today-plan-heading"
                className="text-xl font-extrabold tracking-[-0.025em] sm:text-2xl"
              >
                Today’s plan
              </h2>
              <p className="mt-1 text-sm font-medium text-soft">
                {todaysTasks.length === 0
                  ? 'A blank page — add one small thing to begin.'
                  : doneCount === todaysTasks.length
                    ? 'Everything done. Go enjoy the day.'
                    : `${doneCount} of ${todaysTasks.length} done`}
              </p>
            </div>
            <div className="w-full sm:w-44">
              <ProgressBar
                value={tasksPercent}
                color="#FFD43B"
                label={`${doneCount} of ${todaysTasks.length} tasks complete`}
              />
            </div>
          </div>

          <form onSubmit={handleQuickAdd} noValidate className="border-b-2 border-line bg-surface-2 p-4 sm:px-5 sm:py-4">
            <label htmlFor="quick-task" className="sr-only">
              Add a task for today
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <input
                  ref={quickInputRef}
                  id="quick-task"
                  type="text"
                  className="input"
                  placeholder="Add a task for today…"
                  value={quickTitle}
                  maxLength={140}
                  autoComplete="off"
                  aria-invalid={Boolean(quickError)}
                  aria-describedby={quickError ? 'quick-task-error' : undefined}
                  onChange={(event) => {
                    setQuickTitle(event.target.value);
                    if (quickError) setQuickError('');
                  }}
                />
                {quickError ? (
                  <p id="quick-task-error" className="field-error" role="alert">
                    <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
                    {quickError}
                  </p>
                ) : null}
              </div>
              <button type="submit" className="btn btn-primary sm:mt-0">
                <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
                Add
              </button>
            </div>
          </form>

          {todaysTasks.length ? (
            <ul className="divide-y divide-line-soft">
              <AnimatePresence initial={false}>
                {todaysTasks.map((task) => (
                  <motion.li
                    key={task.id}
                    layout="position"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{
                      opacity: { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] },
                      y: { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] },
                      x: { duration: 0.14, ease: [0.2, 0.8, 0.2, 1] },
                      layout: { type: 'spring', stiffness: 500, damping: 38 },
                    }}
                  >
                    <TaskRow task={task} onToggle={(item) => toggleTask(item.id)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <EmptyState
              icon={ListChecks}
              title="Nothing on today's list"
              description="Type one small task above and press Add. You can schedule the rest of the week in the planner."
              tone="sky"
            />
          )}

          <div className="flex items-center justify-between gap-3 border-t-2 border-line bg-surface-2 px-4 py-3 sm:px-5">
            <p className="text-xs font-semibold text-soft">
              {today} · {habitsDone}/{habitsToday.length} habits checked in
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('planner')}
            >
              Open planner
              <ArrowRight size={15} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        </section>

        <div className="grid gap-5">
          <section className="card overflow-hidden" aria-labelledby="today-habits-heading">
            <div className="flex items-start justify-between gap-3 p-5 pb-4">
              <div>
                <h2
                  id="today-habits-heading"
                  className="text-xl font-extrabold tracking-[-0.025em]"
                >
                  Today’s habits
                </h2>
                <p className="mt-1 text-sm font-medium text-soft">
                  {habitsToday.length
                    ? `${habitsDone} of ${habitsToday.length} checked in`
                    : 'Build a rhythm, one day at a time.'}
                </p>
              </div>
              <span className="grid h-10 w-10 flex-none place-items-center rounded-2xl border-2 border-line bg-coral text-on-accent shadow-pop-sm">
                <Flame size={20} strokeWidth={2.4} aria-hidden="true" />
              </span>
            </div>

            {habitsToday.length ? (
              <>
                <ul className="border-t-2 border-line px-4 sm:px-5">
                  {habitsToday.map((habit) => {
                    const checked = habit.checkins.includes(today);
                    const streak = habitStreak(habit.checkins, today);
                    return (
                      <li key={habit.id} className="sheet-row">
                        <div className="flex items-center gap-3 py-3">
                          <span
                            className="grid h-10 w-10 flex-none place-items-center rounded-xl border-2 border-line text-on-accent"
                            style={{ background: COLORS[habit.color] }}
                          >
                            <AppIcon name={habit.icon} size={19} strokeWidth={2.4} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-pretty text-sm font-bold leading-snug">{habit.name}</p>
                            <p className="mt-0.5 text-xs font-semibold text-soft">
                              {streak > 0 ? `${streak}-day streak` : 'Start a streak today'}
                            </p>
                          </div>
                          <HabitTodayButton
                            habit={habit}
                            checked={checked}
                            today={today}
                            onToggle={handleHabitToggle}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="border-t-2 border-line bg-surface-2 px-4 py-3 sm:px-5">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onNavigate('habits')}
                  >
                    See habit heatmap
                    <ArrowRight size={15} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </div>
              </>
            ) : (
              <EmptyState
                icon={Flame}
                title="No habits yet"
                description="Pick one tiny thing to repeat each day. Streaks and a heatmap will grow from there."
                tone="coral"
                action={
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onNavigate('habits')}
                  >
                    <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
                    Create a habit
                  </button>
                }
              />
            )}
          </section>

          <section className="card overflow-hidden" aria-labelledby="today-goal-heading">
            {nextGoal ? (
              (() => {
                const { goal, progress } = nextGoal;
                const category = getGoalCategory(goal.category);
                return (
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h2
                        id="today-goal-heading"
                        className="text-base font-extrabold tracking-[-0.015em]"
                      >
                        Next goal up
                      </h2>
                      <span
                        className="pill pill-accent"
                        style={{ '--pill-color': `var(--color-${category.color})` }}
                      >
                        <AppIcon name={category.icon} size={13} strokeWidth={2.5} />
                        {category.label}
                      </span>
                    </div>
                    <h3 className="mt-3 text-pretty text-xl font-extrabold leading-tight tracking-[-0.025em]">
                      {goal.title}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-soft">
                      {targetLabel(goal.targetDate, today)}
                    </p>
                    <div className="mt-4 flex items-center gap-3">
                      <ProgressBar
                        value={progress.percent}
                        color={COLORS[category.color]}
                        label={`${goal.title} progress`}
                        className="flex-1"
                      />
                      <span className="w-11 text-right text-sm font-extrabold tabular-nums">
                        {formatPercent(progress.percent)}
                      </span>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold text-soft">
                        {progress.done} of {progress.total} milestones
                      </p>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onNavigate('goals')}
                        aria-label={`Open goals to work on ${goal.title}`}
                      >
                        View goal
                        <ArrowRight size={15} strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="p-5">
                <h2 id="today-goal-heading" className="text-base font-extrabold tracking-[-0.015em]">
                  Next goal up
                </h2>
                <div className="mt-2 flex items-start gap-3">
                  <span className="grid h-10 w-10 flex-none place-items-center rounded-xl border-2 border-line bg-grape text-on-accent">
                    <Target size={19} strokeWidth={2.4} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold">
                      {data.goals.length ? 'Every goal is complete. Time to dream bigger.' : 'No goals yet.'}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-soft">
                      {data.goals.length
                        ? 'Add a fresh milestone when you are ready for the next challenge.'
                        : 'Give the year a direction with one goal and a few milestones.'}
                    </p>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm mt-2 -ml-2"
                      onClick={() => onNavigate('goals')}
                    >
                      {data.goals.length ? 'View goals' : 'Set a goal'}
                      <ArrowRight size={15} strokeWidth={2.5} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="card overflow-hidden" aria-labelledby="today-money-heading">
            <div className="p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2
                    id="today-money-heading"
                    className="text-base font-extrabold tracking-[-0.015em]"
                  >
                    {formatMonthLabel(monthOf(today))} money
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold text-soft">
                    {summary.count
                      ? `${summary.count} transaction${summary.count === 1 ? '' : 's'} logged`
                      : 'No income or expenses logged yet.'}
                  </p>
                </div>
                <span className="grid h-10 w-10 flex-none place-items-center rounded-2xl border-2 border-line bg-mint text-on-accent shadow-pop-sm">
                  <WalletCards size={19} strokeWidth={2.4} aria-hidden="true" />
                </span>
              </div>

              {summary.count ? (
                <>
                  <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                    <div>
                      <p className="text-xs font-bold text-soft">
                        {summary.net >= 0 ? 'Left from income' : 'Over income'}
                      </p>
                      <p className="mt-0.5 text-2xl font-extrabold tracking-[-0.03em] tabular-nums">
                        {formatCurrency(Math.abs(summary.net), currency)}
                      </p>
                    </div>
                    <p
                      className={`text-sm font-extrabold ${
                        summary.net >= 0 ? 'text-positive' : 'text-negative'
                      }`}
                    >
                      {summary.income > 0 ? `${formatPercent(summary.savingsRate)} saved` : 'No income yet'}
                    </p>
                  </div>
                  <ProgressBar
                    value={summary.income > 0 ? spentPercent : 100}
                    color="#FF8A75"
                    label={
                      summary.income > 0
                        ? 'Share of income spent this month'
                        : 'Expenses logged with no income this month'
                    }
                    className="mt-3"
                  />
                  <div className="mt-2 flex items-center justify-between gap-3 text-xs font-semibold text-soft">
                    <span>
                      {formatCurrency(summary.expense, currency, { compact: true })} spent
                    </span>
                    <span>
                      {summary.income > 0
                        ? `${formatCurrency(summary.income, currency, { compact: true })} in`
                        : `${currencyMeta.symbol} ${currency} selected`}
                    </span>
                  </div>
                </>
              ) : null}

              <button
                type="button"
                className="btn btn-ghost btn-sm mt-3 -ml-2"
                onClick={() => onNavigate('money')}
              >
                {summary.count ? 'See money details' : 'Add a transaction'}
                <ArrowRight size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          clearAll();
          notify('Starter data cleared. Your 2027 starts here.');
        }}
        title="Clear all starter data?"
        description="This removes the sample goals, tasks, habits and transactions from this device. Your name and currency preference stay."
        confirmLabel="Clear starter data"
      />
      <ConfettiLayer bursts={bursts} />
    </div>
  );
}
