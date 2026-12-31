import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Flag,
  Plus,
  Trash2,
} from 'lucide-react';
import EmptyState from '../components/EmptyState';
import { ConfirmDialog, Modal } from '../components/Modal';
import PageHeader from '../components/PageHeader';
import ProgressBar from '../components/ProgressBar';
import SpringCheck from '../components/SpringCheck';
import TaskRow from '../components/TaskRow';
import { useApp } from '../state/AppContext';
import {
  COLORS,
  PRIORITIES,
  PRIORITY_IDS,
  getPriority,
} from '../lib/constants';
import {
  addDays,
  dayLabel,
  formatLongDate,
  formatShortDate,
  formatTime,
  formatWeekRange,
  formatWeekday,
  isValidISODate,
  todayISO,
  weekDays,
} from '../lib/dates';
import { createId } from '../lib/id';
import { useToday } from '../lib/useToday';

const PRIORITY_RANK = Object.fromEntries(PRIORITIES.map((item, index) => [item.id, index]));
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function sortTasks(tasks) {
  return [...tasks].sort(
    (left, right) =>
      Number(left.done) - Number(right.done) ||
      (left.time || '99:99').localeCompare(right.time || '99:99') ||
      PRIORITY_RANK[left.priority] - PRIORITY_RANK[right.priority] ||
      left.createdAt.localeCompare(right.createdAt),
  );
}

function TaskForm({ open, task, presetDate, today, onClose, onSave, onDelete }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [priority, setPriority] = useState('medium');
  const [errors, setErrors] = useState({});
  const editing = Boolean(task);

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? '');
    setDate(task?.date ?? presetDate ?? today);
    setTime(task?.time ?? '');
    setPriority(task?.priority ?? 'medium');
    setErrors({});
  }, [open, task, presetDate, today]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    const cleanTitle = title.trim();
    if (!cleanTitle) nextErrors.title = 'Give the task a short name.';
    else if (cleanTitle.length > 140) nextErrors.title = 'Keep the task under 140 characters.';
    if (!isValidISODate(date)) nextErrors.date = 'Pick a real date.';
    if (time && !TIME_PATTERN.test(time)) nextErrors.time = 'Use a valid time, like 14:30.';
    if (!PRIORITY_IDS.includes(priority)) nextErrors.priority = 'Pick a priority.';

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    onSave({ title: cleanTitle, date, time, priority });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit task' : 'New task'}
      description={
        editing
          ? 'Change the plan, move it to another day, or reprioritize.'
          : 'Put it on a day and give it a time if it needs one.'
      }
      size="md"
      closeOnBackdrop={false}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label htmlFor="task-title" className="field-label">
            Task
          </label>
          <input
            id="task-title"
            type="text"
            className="input"
            placeholder="e.g. Book a dentist appointment"
            value={title}
            maxLength={160}
            autoComplete="off"
            data-autofocus
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'task-title-error' : undefined}
            onChange={(event) => {
              setTitle(event.target.value);
              if (errors.title) setErrors((current) => ({ ...current, title: undefined }));
            }}
          />
          {errors.title ? (
            <p id="task-title-error" className="field-error" role="alert">
              <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
              {errors.title}
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="task-date" className="field-label">
              Date
            </label>
            <input
              id="task-date"
              type="date"
              className="input"
              value={date}
              min="1900-01-01"
              max="2200-12-31"
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'task-date-error' : undefined}
              onChange={(event) => {
                setDate(event.target.value);
                if (errors.date) setErrors((current) => ({ ...current, date: undefined }));
              }}
            />
            {errors.date ? (
              <p id="task-date-error" className="field-error" role="alert">
                <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
                {errors.date}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="task-time" className="field-label">
              Time <span className="font-medium text-soft">(optional)</span>
            </label>
            <input
              id="task-time"
              type="time"
              className="input"
              value={time}
              aria-invalid={Boolean(errors.time)}
              aria-describedby={errors.time ? 'task-time-error' : undefined}
              onChange={(event) => {
                setTime(event.target.value);
                if (errors.time) setErrors((current) => ({ ...current, time: undefined }));
              }}
            />
            {errors.time ? (
              <p id="task-time-error" className="field-error" role="alert">
                <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
                {errors.time}
              </p>
            ) : null}
          </div>
        </div>

        <fieldset>
          <legend className="field-label">Priority</legend>
          <div className="grid grid-cols-3 gap-2.5">
            {PRIORITIES.map((option) => {
              const selected = priority === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPriority(option.id)}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-2 px-2 text-sm font-extrabold transition ${
                    selected
                      ? 'border-line text-on-accent shadow-pop-sm'
                      : 'border-line-soft bg-surface-2 text-soft hover:border-line hover:text-ink'
                  }`}
                  style={selected ? { background: COLORS[option.color] } : undefined}
                >
                  <Flag size={15} strokeWidth={2.6} aria-hidden="true" />
                  {option.label}
                </button>
              );
            })}
          </div>
          {errors.priority ? (
            <p className="field-error" role="alert">
              {errors.priority}
            </p>
          ) : null}
        </fieldset>

        <div className="flex flex-col gap-3 border-t-2 border-line-soft pt-5 sm:flex-row sm:items-center sm:justify-between">
          {editing ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm self-start text-negative sm:self-auto"
              onClick={() => onDelete?.(task)}
            >
              <Trash2 size={16} strokeWidth={2.4} aria-hidden="true" />
              Delete task
            </button>
          ) : (
            <span className="hidden sm:block" />
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {editing ? 'Save task' : 'Add task'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function WeekTask({ task, onToggle, onEdit }) {
  const done = task.done;
  const accent = COLORS[getPriority(task.priority).color];
  return (
    <div
      className="flex items-start gap-1.5 rounded-xl px-1 py-1.5 transition-colors hover:bg-surface-2"
      style={done ? { background: 'color-mix(in srgb, var(--surface-2) 60%, transparent)' } : undefined}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`Mark “${task.title}” as ${done ? 'not done' : 'done'}`}
        onClick={() => onToggle(task)}
        className="-ml-0.5 -mt-0.5 flex h-8 w-8 flex-none items-center justify-center rounded-lg"
      >
        <SpringCheck checked={done} color={accent} size="sm" />
      </button>
      <button
        type="button"
        onClick={() => onEdit(task)}
        className="min-w-0 flex-1 rounded-lg py-1 text-left"
        aria-label={`Edit task “${task.title}”`}
      >
        <span
          className={`block break-words text-[13px] font-semibold leading-snug ${
            done ? 'text-soft line-through decoration-2' : ''
          }`}
        >
          {task.title}
        </span>
        {task.time ? (
          <span className="mt-0.5 block text-[11px] font-semibold text-soft">
            {formatTime(task.time)}
          </span>
        ) : null}
      </button>
    </div>
  );
}

export default function Planner() {
  const {
    data,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    notify,
  } = useApp();
  const today = useToday();
  const [view, setView] = useState('day');
  const [selectedDate, setSelectedDate] = useState(() => todayISO());
  const [taskModal, setTaskModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const week = useMemo(() => weekDays(selectedDate), [selectedDate]);
  const tasksByDate = useMemo(() => {
    const map = new Map();
    for (const task of data.tasks) {
      if (!map.has(task.date)) map.set(task.date, []);
      map.get(task.date).push(task);
    }
    return map;
  }, [data.tasks]);

  const dayTasks = useMemo(
    () => sortTasks(tasksByDate.get(selectedDate) ?? []),
    [tasksByDate, selectedDate],
  );
  const dayDone = dayTasks.filter((task) => task.done).length;
  const dayPercent = dayTasks.length ? (dayDone / dayTasks.length) * 100 : 0;

  const openCreate = (date) => setTaskModal({ task: null, date });
  const openEdit = (task) => setTaskModal({ task, date: task.date });

  const shiftDate = (amount) => {
    setSelectedDate((current) => addDays(current, view === 'week' ? amount * 7 : amount));
  };

  const jumpToToday = () => setSelectedDate(today);

  const handleSave = (draft) => {
    if (taskModal?.task) {
      updateTask({ ...taskModal.task, ...draft });
      notify('Task updated.');
      setSelectedDate(draft.date);
    } else {
      addTask({
        ...draft,
        id: createId('task'),
        done: false,
        createdAt: new Date().toISOString(),
      });
      notify(`Task added to ${dayLabel(draft.date, today)}.`);
      setSelectedDate(draft.date);
    }
    setTaskModal(null);
  };

  const handleFormDelete = (task) => {
    setTaskModal(null);
    setDeleteTarget(task);
  };

  const navLabel = view === 'week' ? formatWeekRange(week) : formatShortDate(selectedDate);
  const unit = view === 'week' ? 'week' : 'day';

  return (
    <div>
      <PageHeader
        title="Planner"
        subtitle="A week that fits on one page, and a day you can actually finish."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openCreate(selectedDate)}
          >
            <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
            New task
          </button>
        }
      />

      <div className="card-flat mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div
          className="inline-flex w-fit items-center gap-1 rounded-full border-2 border-line bg-surface-2 p-1"
          role="group"
          aria-label="Planner view"
        >
          {['day', 'week'].map((option) => (
            <button
              key={option}
              type="button"
              className="tab-pill capitalize"
              aria-pressed={view === option}
              onClick={() => setView(option)}
            >
              {option === 'day' ? (
                <CalendarDays size={15} strokeWidth={2.4} aria-hidden="true" />
              ) : (
                <CalendarPlus size={15} strokeWidth={2.4} aria-hidden="true" />
              )}
              {option}
            </button>
          ))}
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-between gap-1.5 sm:justify-center">
          <button
            type="button"
            className="icon-btn icon-btn-bordered h-10 w-10"
            onClick={() => shiftDate(-1)}
            aria-label={`Previous ${unit}`}
            title={`Previous ${unit}`}
          >
            <ChevronLeft size={19} strokeWidth={2.5} aria-hidden="true" />
          </button>
          <p
            className="min-w-0 flex-1 px-1 text-center text-sm font-extrabold tracking-[-0.01em] sm:flex-none sm:px-3 sm:text-base"
            aria-live="polite"
          >
            {navLabel}
          </p>
          <button
            type="button"
            className="icon-btn icon-btn-bordered h-10 w-10"
            onClick={() => shiftDate(1)}
            aria-label={`Next ${unit}`}
            title={`Next ${unit}`}
          >
            <ChevronRight size={19} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          className="btn btn-sm w-fit self-end sm:self-auto"
          onClick={jumpToToday}
          disabled={selectedDate === today && view === 'day'}
        >
          Today
        </button>
      </div>

      {view === 'day' ? (
        <>
          <div className="mb-5 grid grid-cols-7 gap-1.5 sm:gap-2.5" role="group" aria-label="Choose a day">
            {week.map((day) => {
              const tasks = tasksByDate.get(day) ?? [];
              const done = tasks.filter((task) => task.done).length;
              const open = tasks.length - done;
              const selected = day === selectedDate;
              const isToday = day === today;
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${formatLongDate(day)} — ${
                    tasks.length ? `${open} open, ${done} done` : 'no tasks'
                  }`}
                  onClick={() => setSelectedDate(day)}
                  className={`relative flex min-h-[88px] flex-col items-center justify-center rounded-2xl border-2 px-0.5 py-2 transition sm:min-h-[100px] ${
                    selected
                      ? 'border-line bg-sun text-on-accent shadow-pop-sm'
                      : 'border-line-soft bg-surface text-ink hover:border-line hover:bg-surface-2'
                  }`}
                >
                  {isToday && !selected ? (
                    <span
                      aria-hidden="true"
                      className="absolute right-2 top-2 h-2 w-2 rounded-full border border-line bg-sun"
                    />
                  ) : null}
                  <span className="text-[11px] font-bold sm:text-xs">{formatWeekday(day)}</span>
                  <span className="mt-0.5 text-xl font-extrabold leading-none tracking-[-0.03em] sm:text-2xl">
                    {Number(day.slice(8, 10))}
                  </span>
                  <span className="mt-1.5 text-[10px] font-bold leading-none opacity-80 sm:text-[11px]">
                    {tasks.length === 0
                      ? 'Free'
                      : open === 0
                        ? 'All done'
                        : `${open} open`}
                  </span>
                </button>
              );
            })}
          </div>

          <section className="card overflow-hidden" aria-labelledby="day-plan-heading">
            <div className="flex flex-col gap-4 border-b-2 border-line p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <h2
                  id="day-plan-heading"
                  className="text-balance text-xl font-extrabold tracking-[-0.025em] sm:text-2xl"
                >
                  {formatLongDate(selectedDate)}
                </h2>
                <p className="mt-1 text-sm font-medium text-soft">
                  {dayTasks.length === 0
                    ? 'Nothing scheduled. A little room is a good thing.'
                    : dayDone === dayTasks.length
                      ? `All ${dayTasks.length} done. Beautiful.`
                      : `${dayDone} of ${dayTasks.length} done`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <ProgressBar
                  value={dayPercent}
                  color="#FFD43B"
                  label={`${dayDone} of ${dayTasks.length} tasks complete`}
                  className="w-28 sm:w-32"
                />
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => openCreate(selectedDate)}
                >
                  <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
                  Add task
                </button>
              </div>
            </div>

            {dayTasks.length ? (
              <ul className="divide-y divide-line-soft">
                {dayTasks.map((task) => (
                  <li key={task.id}>
                    <TaskRow
                      task={task}
                      onToggle={(item) => toggleTask(item.id)}
                      onEdit={openEdit}
                      onDelete={(item) => setDeleteTarget(item)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={CalendarPlus}
                title="A clear day"
                description="Nothing scheduled yet. Add a task and give this day a little shape."
                tone="sky"
                action={
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => openCreate(selectedDate)}
                  >
                    <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
                    Add a task
                  </button>
                }
              />
            )}
          </section>
        </>
      ) : (
        <section className="card overflow-hidden" aria-label="Week plan">
          <div className="overflow-x-auto">
            <div className="grid md:min-w-[1000px] md:grid-cols-7">
              {week.map((day) => {
                const tasks = sortTasks(tasksByDate.get(day) ?? []);
                const isToday = day === today;
                return (
                  <div
                    key={day}
                    className="flex flex-col border-b-2 border-line last:border-b-0 md:min-h-[430px] md:border-b-0 md:border-r-2 md:last:border-r-0"
                  >
                    <div
                      className={`border-b-2 border-line p-3 ${
                        isToday ? 'bg-sun text-on-accent' : 'bg-surface-2 text-ink'
                      }`}
                    >
                      <button
                        type="button"
                        className="flex w-full items-start justify-between gap-2 rounded-lg text-left"
                        onClick={() => {
                          setSelectedDate(day);
                          setView('day');
                        }}
                        aria-label={`Open ${formatLongDate(day)} in day view`}
                      >
                        <span>
                          <span className="block text-[11px] font-extrabold">{formatWeekday(day)}</span>
                          <span className="mt-0.5 block text-2xl font-extrabold leading-none tracking-[-0.03em]">
                            {Number(day.slice(8, 10))}
                          </span>
                        </span>
                        <span className="text-[11px] font-bold underline decoration-2 underline-offset-2">
                          {isToday ? 'Today' : 'Open'}
                        </span>
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col p-2">
                      {tasks.length ? (
                        <div className="space-y-0.5">
                          {tasks.map((task) => (
                            <WeekTask
                              key={task.id}
                              task={task}
                              onToggle={(item) => toggleTask(item.id)}
                              onEdit={openEdit}
                            />
                          ))}
                        </div>
                      ) : (
                        <p className="px-2 py-3 text-xs font-semibold text-soft">Nothing planned.</p>
                      )}
                      <div className="mt-auto pt-3">
                        <button
                          type="button"
                          className="flex w-full items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line-soft px-2 py-2 text-xs font-bold text-soft transition hover:border-line hover:bg-surface-2 hover:text-ink"
                          onClick={() => openCreate(day)}
                          aria-label={`Add a task on ${formatLongDate(day)}`}
                        >
                          <Plus size={14} strokeWidth={2.6} aria-hidden="true" />
                          Add task
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <TaskForm
        open={Boolean(taskModal)}
        task={taskModal?.task ?? null}
        presetDate={taskModal?.date ?? selectedDate}
        today={today}
        onClose={() => setTaskModal(null)}
        onSave={handleSave}
        onDelete={handleFormDelete}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteTask(deleteTarget.id);
          notify('Task deleted.');
        }}
        title="Delete this task?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” will be removed from ${formatLongDate(deleteTarget.date)}. This can’t be undone.`
            : ''
        }
        confirmLabel="Delete task"
      />
    </div>
  );
}
