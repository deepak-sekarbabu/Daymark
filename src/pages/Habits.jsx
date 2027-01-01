import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Flame,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import AppIcon from '../components/AppIcon';
import { ConfettiLayer, useConfetti } from '../components/Confetti';
import EmptyState from '../components/EmptyState';
import { ConfirmDialog, Modal } from '../components/Modal';
import PageHeader from '../components/PageHeader';
import Select from '../components/Select';
import { useApp } from '../state/AppContext';
import {
  habitBestStreak,
  habitMonthStats,
  habitStreak,
  heatmapCells,
  toggleCheckin,
  weeklyHabitCount,
} from '../lib/calculations';
import {
  COLORS,
  COLOR_KEYS,
  HABIT_ICONS,
  HABIT_ICON_NAMES,
} from '../lib/constants';
import {
  addMonths,
  formatLongDate,
  formatMonthLabel,
  formatShortDate,
  formatWeekday,
  monthOf,
  weekDays,
} from '../lib/dates';
import { formatPercent } from '../lib/format';
import { createId } from '../lib/id';
import { useToday } from '../lib/useToday';

const COLOR_NAMES = {
  sun: 'Sunshine yellow',
  coral: 'Coral',
  mint: 'Mint',
  grape: 'Grape',
  rose: 'Rose',
  sky: 'Sky blue',
  lime: 'Lime',
  tangerine: 'Tangerine',
};

const HEATMAP_ALL_COLOR = '#3DD9BC';
const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function HabitForm({ open, habit, today, onClose, onSave }) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('BookOpen');
  const [color, setColor] = useState('coral');
  const [errors, setErrors] = useState({});
  const editing = Boolean(habit);

  useEffect(() => {
    if (!open) return;
    setName(habit?.name ?? '');
    setIcon(habit?.icon ?? 'BookOpen');
    setColor(habit?.color ?? 'coral');
    setErrors({});
  }, [open, habit]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    const cleanName = name.trim();
    if (!cleanName) nextErrors.name = 'Give your habit a short name.';
    else if (cleanName.length > 60) nextErrors.name = 'Keep the habit name under 60 characters.';
    if (!HABIT_ICON_NAMES.includes(icon)) nextErrors.icon = 'Pick an icon.';
    if (!COLOR_KEYS.includes(color)) nextErrors.color = 'Pick a color.';
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    onSave({
      name: cleanName,
      icon,
      color,
      startDate: habit?.startDate ?? today,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit habit' : 'New habit'}
      description={
        editing
          ? 'Rename it, change its look, or give it a new color.'
          : 'Pick something small enough to do on your busiest day. You can always add more later.'
      }
      size="md"
      closeOnBackdrop={false}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label htmlFor="habit-name" className="field-label">
            Habit name
          </label>
          <input
            id="habit-name"
            type="text"
            className="input"
            placeholder="e.g. Walk 20 minutes after lunch"
            value={name}
            maxLength={80}
            autoComplete="off"
            data-autofocus
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'habit-name-error' : undefined}
            onChange={(event) => {
              setName(event.target.value);
              if (errors.name) setErrors((current) => ({ ...current, name: undefined }));
            }}
          />
          {errors.name ? (
            <p id="habit-name-error" className="field-error" role="alert">
              <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
              {errors.name}
            </p>
          ) : null}
        </div>

        <fieldset>
          <legend className="field-label">Icon</legend>
          <div className="grid grid-cols-8 gap-2">
            {HABIT_ICONS.map((item) => {
              const selected = icon === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  aria-pressed={selected}
                  aria-label={item.label}
                  title={item.label}
                  onClick={() => setIcon(item.name)}
                  className={`flex h-11 w-full items-center justify-center rounded-xl border-2 transition ${
                    selected
                      ? 'border-line bg-sun text-on-accent shadow-pop-sm'
                      : 'border-line-soft bg-surface-2 text-soft hover:border-line hover:text-ink'
                  }`}
                >
                  <AppIcon name={item.name} size={20} strokeWidth={2.3} />
                </button>
              );
            })}
          </div>
          {errors.icon ? (
            <p className="field-error" role="alert">
              {errors.icon}
            </p>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="field-label">Color</legend>
          <div className="flex flex-wrap gap-2.5">
            {COLOR_KEYS.map((key) => {
              const selected = color === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected}
                  aria-label={COLOR_NAMES[key] ?? key}
                  title={COLOR_NAMES[key] ?? key}
                  onClick={() => setColor(key)}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-line text-on-accent transition ${
                    selected ? 'scale-110 shadow-pop-sm' : 'opacity-85 hover:scale-105 hover:opacity-100'
                  }`}
                  style={{ background: COLORS[key] }}
                >
                  {selected ? <Check size={18} strokeWidth={3.2} aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
          {errors.color ? (
            <p className="field-error" role="alert">
              {errors.color}
            </p>
          ) : null}
        </fieldset>

        <div className="flex flex-col-reverse gap-3 border-t-2 border-line-soft pt-5 sm:flex-row sm:justify-end">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {editing ? 'Save habit' : 'Create habit'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function HabitCard({
  habit,
  today,
  week,
  onEdit,
  onDelete,
  onToggle,
  onTodayToggle,
}) {
  const accent = COLORS[habit.color];
  const streak = habitStreak(habit.checkins, today);
  const best = habitBestStreak(habit.checkins);
  const weekCount = weeklyHabitCount(habit, today);
  const monthStats = habitMonthStats(habit, monthOf(today), today);
  const checkedToday = habit.checkins.includes(today);
  const notStarted = habit.startDate > today;

  return (
    <article className="card overflow-hidden">
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span
            className="grid h-12 w-12 flex-none place-items-center rounded-2xl border-2 border-line text-on-accent shadow-pop-sm"
            style={{ background: accent }}
          >
            <AppIcon name={habit.icon} size={23} strokeWidth={2.4} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-pretty text-lg font-extrabold leading-tight tracking-[-0.02em] sm:text-xl">
              {habit.name}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <span
                className="pill pill-accent"
                style={{ '--pill-color': accent }}
              >
                <Flame size={12} strokeWidth={2.7} aria-hidden="true" />
                {streak > 0 ? `${streak}-day streak` : 'No streak yet'}
              </span>
              <span className="text-xs font-semibold text-soft">
                Best: {best} day{best === 1 ? '' : 's'}
              </span>
            </div>
          </div>
          <div className="-mr-2 -mt-2 flex flex-none items-center gap-0.5">
            <button
              type="button"
              className="icon-btn h-9 w-9"
              onClick={() => onEdit(habit)}
              aria-label={`Edit “${habit.name}”`}
              title="Edit habit"
            >
              <Pencil size={16} strokeWidth={2.3} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn-danger h-9 w-9"
              onClick={() => onDelete(habit)}
              aria-label={`Delete “${habit.name}”`}
              title="Delete habit"
            >
              <Trash2 size={16} strokeWidth={2.3} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border-2 border-line bg-surface-2 p-3">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-soft">This week</p>
            <p className="text-xs font-extrabold tabular-nums">{weekCount}/7 done</p>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {week.map((day) => {
              const done = habit.checkins.includes(day);
              const isToday = day === today;
              const disabled = day > today || day < habit.startDate;
              return (
                <div key={day} className="flex flex-col items-center gap-1">
                  <span
                    aria-hidden="true"
                    className={`text-[10px] font-extrabold ${isToday ? 'text-ink' : 'text-soft'}`}
                  >
                    {formatWeekday(day).slice(0, 1)}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-pressed={done}
                    aria-label={`${done ? 'Undo' : 'Mark'} ${habit.name} ${
                      done ? 'for' : 'done on'
                    } ${formatLongDate(day)}`}
                    onClick={(event) => onToggle(habit, day, event)}
                    className={`relative flex h-10 w-full max-w-[46px] items-center justify-center rounded-xl border-2 text-[11px] font-extrabold transition ${
                      done
                        ? 'border-line text-on-accent shadow-pop-sm'
                        : 'border-line-soft bg-surface text-soft hover:border-line hover:text-ink active:scale-95'
                    } ${disabled ? 'cursor-not-allowed opacity-40' : ''} ${
                      isToday ? 'ring-2 ring-ink ring-offset-2 ring-offset-[var(--surface-2)]' : ''
                    }`}
                    style={done ? { background: accent } : undefined}
                  >
                    {done ? (
                      <motion.span
                        key="done"
                        initial={{ scale: 0, rotate: -24 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 540, damping: 23 }}
                        className="flex"
                      >
                        <Check size={18} strokeWidth={3.3} aria-hidden="true" />
                      </motion.span>
                    ) : (
                      Number(day.slice(8, 10))
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold leading-relaxed text-soft">
            This month:{' '}
            <span className="font-extrabold text-ink">
              {monthStats.done} of {monthStats.possible} day{monthStats.possible === 1 ? '' : 's'}
            </span>{' '}
            ({formatPercent(monthStats.percent)})
          </p>
          <button
            type="button"
            disabled={notStarted}
            aria-pressed={checkedToday}
            onClick={(event) => onTodayToggle(habit, event)}
            className={`btn btn-sm ${checkedToday ? '' : 'btn-primary'}`}
            style={checkedToday ? { background: accent, color: '#1C1B2E' } : undefined}
          >
            {checkedToday ? (
              <>
                <Check size={16} strokeWidth={3} aria-hidden="true" />
                Done today
              </>
            ) : (
              <>
                <Plus size={16} strokeWidth={2.8} aria-hidden="true" />
                {notStarted ? `Starts ${formatShortDate(habit.startDate)}` : 'Check in today'}
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function Habits() {
  const {
    data,
    addHabit,
    updateHabit,
    deleteHabit,
    toggleHabit,
    notify,
  } = useApp();
  const today = useToday();
  const currentMonth = monthOf(today);
  const [habitModal, setHabitModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [selectedHabitId, setSelectedHabitId] = useState('all');
  const [monthKey, setMonthKey] = useState(currentMonth);
  const { bursts, burstFromElement } = useConfetti();

  const week = useMemo(() => weekDays(today), [today]);
  const habits = data.habits;

  const effectiveHabitId =
    selectedHabitId !== 'all' && habits.some((habit) => habit.id === selectedHabitId)
      ? selectedHabitId
      : 'all';
  const selectedHabit =
    effectiveHabitId === 'all'
      ? null
      : habits.find((habit) => habit.id === effectiveHabitId) ?? null;

  const cells = useMemo(
    () => heatmapCells(habits, monthKey, today, effectiveHabitId),
    [habits, monthKey, today, effectiveHabitId],
  );

  const selectedStats = selectedHabit
    ? habitMonthStats(selectedHabit, monthKey, today)
    : { done: 0, possible: 0, percent: 0 };
  const allStats = useMemo(() => {
    let done = 0;
    let possible = 0;
    for (const cell of cells) {
      if (!cell.inMonth) continue;
      done += cell.count;
      possible += cell.total;
    }
    return { done, possible, percent: possible ? (done / possible) * 100 : 0 };
  }, [cells]);

  const heatColor = selectedHabit ? COLORS[selectedHabit.color] : HEATMAP_ALL_COLOR;
  const heatStats = selectedHabit ? selectedStats : allStats;

  const handleToggle = (habit, date, event) => {
    const willCheck = !habit.checkins.includes(date);
    toggleHabit(habit.id, date);
    if (willCheck) burstFromElement(event.currentTarget, COLORS[habit.color]);
  };

  const handleTodayToggle = (habit, event) => {
    const willCheck = !habit.checkins.includes(today);
    if (willCheck) {
      const nextStreak = habitStreak(toggleCheckin(habit.checkins, today), today);
      notify(
        nextStreak > 1
          ? `${nextStreak}-day streak on ${habit.name}. Keep it going!`
          : `${habit.name} checked in for today.`,
      );
    }
    handleToggle(habit, today, event);
  };

  const handleSaveHabit = (draft) => {
    if (habitModal?.habit) {
      updateHabit({ ...habitModal.habit, ...draft });
      notify('Habit updated.');
    } else {
      addHabit({
        ...draft,
        id: createId('habit'),
        checkins: [],
        createdAt: new Date().toISOString(),
      });
      notify('Habit created. Day one starts now.');
    }
    setHabitModal(null);
  };

  return (
    <div>
      <PageHeader
        title="Habits"
        subtitle="Small things, repeated. Check in daily and watch the color build up."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setHabitModal({ habit: null })}
          >
            <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
            New habit
          </button>
        }
      />

      {habits.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Flame}
            title="Start with one tiny habit"
            description="Pick something so small it feels almost too easy. Check in each day, build a streak, and let the heatmap fill in."
            tone="coral"
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setHabitModal({ habit: null })}
              >
                <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
                Create your first habit
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
          <div className="grid gap-5">
            {habits.map((habit) => (
              <HabitCard
                key={habit.id}
                habit={habit}
                today={today}
                week={week}
                onEdit={(target) => setHabitModal({ habit: target })}
                onDelete={(target) => setDeleteTarget(target)}
                onToggle={handleToggle}
                onTodayToggle={handleTodayToggle}
              />
            ))}
          </div>

          <section
            className="card overflow-hidden xl:sticky xl:top-8"
            aria-labelledby="heatmap-heading"
          >
            <div className="border-b-2 border-line p-5 sm:p-6">
              <div className="flex flex-col gap-3">
                <div>
                  <h2
                    id="heatmap-heading"
                    className="text-xl font-extrabold tracking-[-0.025em]"
                  >
                    Consistency map
                  </h2>
                  <p className="mt-1 text-pretty text-sm leading-relaxed text-soft">
                    {selectedHabit
                      ? 'Tap any eligible day up to today to add or remove a check-in.'
                      : 'Each square is a day. More color means more habits done.'}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="icon-btn icon-btn-bordered h-10 w-10"
                    onClick={() => setMonthKey((current) => addMonths(current, -1))}
                    aria-label="Previous month"
                    title="Previous month"
                  >
                    <ChevronLeft size={19} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                  <p
                    className="min-w-0 flex-1 text-center text-base font-extrabold tracking-[-0.015em]"
                    aria-live="polite"
                  >
                    {formatMonthLabel(monthKey)}
                  </p>
                  <button
                    type="button"
                    className="icon-btn icon-btn-bordered h-10 w-10"
                    onClick={() => setMonthKey((current) => addMonths(current, 1))}
                    disabled={monthKey >= currentMonth}
                    aria-label="Next month"
                    title={monthKey >= currentMonth ? 'No months beyond this one' : 'Next month'}
                  >
                    <ChevronRight size={19} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="w-full sm:w-56">
                    <label htmlFor="heatmap-habit" className="sr-only">
                      Show consistency for
                    </label>
                    <Select
                      id="heatmap-habit"
                      value={effectiveHabitId}
                      onChange={(event) => setSelectedHabitId(event.target.value)}
                    >
                      <option value="all">All habits</option>
                      {habits.map((habit) => (
                        <option key={habit.id} value={habit.id}>
                          {habit.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div
                    className="flex flex-none items-center gap-1.5 text-[11px] font-bold text-soft"
                    aria-label="Color scale: less to more"
                  >
                    <span>Less</span>
                    {[0, 25, 50, 75, 100].map((level) => (
                      <span
                        key={level}
                        aria-hidden="true"
                        className="h-3.5 w-3.5 rounded-[4px] border border-line-soft"
                        style={{
                          background:
                            level === 0
                              ? 'var(--surface-2)'
                              : `color-mix(in srgb, ${heatColor} ${level}%, var(--surface-2))`,
                        }}
                      />
                    ))}
                    <span>More</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <div className="mx-auto max-w-[440px]">
                <div
                  className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[10px] font-extrabold text-soft"
                  aria-hidden="true"
                >
                  {WEEK_LETTERS.map((label, index) => (
                    <span key={`${label}-${index}`}>{label}</span>
                  ))}
                </div>
                <div
                  className="grid grid-cols-7 gap-1.5"
                  role="group"
                  aria-label={`${formatMonthLabel(monthKey)} consistency`}
                >
                  {cells.map((cell) => {
                    if (!cell.inMonth) {
                      return <div key={cell.iso} aria-hidden="true" className="aspect-square" />;
                    }
                    const eligible = cell.total > 0;
                    const colored = eligible && cell.ratio > 0;
                    const background = !eligible
                      ? 'var(--surface-2)'
                      : selectedHabit
                        ? colored
                          ? heatColor
                          : 'var(--surface-2)'
                        : `color-mix(in srgb, ${heatColor} ${Math.round(cell.ratio * 100)}%, var(--surface-2))`;
                    const description = cell.future
                      ? 'Upcoming'
                      : !eligible
                        ? selectedHabit
                          ? 'Habit had not started'
                          : 'No habits yet'
                        : selectedHabit
                          ? cell.count
                            ? 'Done'
                            : 'Not done'
                          : `${cell.count} of ${cell.total} habit${cell.total === 1 ? '' : 's'} done`;
                    const label = `${formatLongDate(cell.iso)}: ${description}`;
                    const sharedClass =
                      'relative flex aspect-square w-full items-center justify-center rounded-[10px] border-2 text-[11px] font-extrabold tabular-nums transition sm:text-xs';
                    const style = {
                      background,
                      borderColor: colored ? 'var(--line)' : 'var(--line-soft)',
                      color: colored ? '#1C1B2E' : eligible ? 'var(--ink)' : 'var(--ink-soft)',
                      borderStyle: eligible ? 'solid' : 'dashed',
                      opacity: cell.future ? 0.55 : 1,
                    };

                    if (cell.interactive && selectedHabit) {
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          aria-pressed={Boolean(cell.count)}
                          aria-label={`${label}. ${cell.count ? 'Undo check-in' : 'Mark done'}`}
                          title={label}
                          onClick={(event) => handleToggle(selectedHabit, cell.iso, event)}
                          className={`${sharedClass} hover:scale-[1.06] hover:border-line active:scale-95`}
                          style={style}
                        >
                          {cell.day}
                        </button>
                      );
                    }
                    return (
                      <div key={cell.iso} title={label} aria-label={label} className={sharedClass} style={style}>
                        {cell.day}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-t-2 border-line-soft pt-3.5 text-xs font-semibold text-soft">
                  <p className="text-pretty">
                    {selectedHabit ? (
                      <>
                        <span className="font-extrabold text-ink">
                          {formatPercent(selectedStats.percent)}
                        </span>{' '}
                        of eligible days in {formatMonthLabel(monthKey, true)}
                      </>
                    ) : (
                      <>
                        <span className="font-extrabold text-ink">
                          {formatPercent(allStats.percent)}
                        </span>{' '}
                        of possible check-ins in {formatMonthLabel(monthKey, true)}
                      </>
                    )}
                  </p>
                  <p className="flex-none tabular-nums">
                    {heatStats.done} / {heatStats.possible}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      <HabitForm
        open={Boolean(habitModal)}
        habit={habitModal?.habit ?? null}
        today={today}
        onClose={() => setHabitModal(null)}
        onSave={handleSaveHabit}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteHabit(deleteTarget.id);
          notify('Habit deleted.');
        }}
        title="Delete this habit?"
        description={
          deleteTarget
            ? `“${deleteTarget.name}” and its ${deleteTarget.checkins.length} check-in${
                deleteTarget.checkins.length === 1 ? '' : 's'
              } will be removed from this device. This can’t be undone.`
            : ''
        }
        confirmLabel="Delete habit"
      />
      <ConfettiLayer bursts={bursts} />
    </div>
  );
}
