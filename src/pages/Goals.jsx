import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CircleAlert,
  Pencil,
  Plus,
  SearchX,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import AppIcon from '../components/AppIcon';
import { ConfettiLayer, useConfetti } from '../components/Confetti';
import EmptyState from '../components/EmptyState';
import { ConfirmDialog, Modal } from '../components/Modal';
import PageHeader from '../components/PageHeader';
import ProgressBar from '../components/ProgressBar';
import Select from '../components/Select';
import SpringCheck from '../components/SpringCheck';
import { useApp } from '../state/AppContext';
import { goalProgress } from '../lib/calculations';
import {
  COLORS,
  GOAL_CATEGORIES,
  GOAL_CATEGORY_IDS,
  PLAN_YEAR,
  getGoalCategory,
} from '../lib/constants';
import {
  addDays,
  daysInMonth,
  diffInDays,
  formatShortDate,
  isValidISODate,
  targetLabel,
} from '../lib/dates';
import { createId } from '../lib/id';
import { useToday } from '../lib/useToday';

function defaultTargetDate(today) {
  const year = Number(today.slice(0, 4));
  const targetYear = Math.max(PLAN_YEAR, year);
  return `${targetYear}-12-31`;
}

function GoalForm({ open, goal, today, onClose, onSave }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('personal');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [milestones, setMilestones] = useState([]);
  const [errors, setErrors] = useState({});
  const editing = Boolean(goal);

  useEffect(() => {
    if (!open) return;
    setTitle(goal?.title ?? '');
    setCategory(goal?.category ?? 'personal');
    setTargetDate(goal?.targetDate ?? defaultTargetDate(today));
    setNotes(goal?.notes ?? '');
    setMilestones(
      goal?.milestones?.length
        ? goal.milestones.map((milestone) => ({ ...milestone }))
        : [{ id: createId('ms'), text: '', done: false }],
    );
    setErrors({});
  }, [open, goal, today]);

  const updateMilestone = (id, text) => {
    setMilestones((current) =>
      current.map((milestone) => (milestone.id === id ? { ...milestone, text } : milestone)),
    );
    if (errors.milestones) setErrors((current) => ({ ...current, milestones: undefined }));
  };

  const addMilestone = () => {
    setMilestones((current) => {
      if (current.length >= 100) return current;
      return [...current, { id: createId('ms'), text: '', done: false }];
    });
  };

  const removeMilestone = (id) => {
    setMilestones((current) =>
      current.length > 1 ? current.filter((milestone) => milestone.id !== id) : current,
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    const cleanTitle = title.trim();
    const cleanNotes = notes.trim();
    const cleanMilestones = milestones
      .map((milestone) => ({ ...milestone, text: milestone.text.trim() }))
      .filter((milestone) => milestone.text);

    if (!cleanTitle) nextErrors.title = 'Give your goal a short, clear name.';
    else if (cleanTitle.length > 120) nextErrors.title = 'Keep the goal title under 120 characters.';
    if (!GOAL_CATEGORY_IDS.includes(category)) nextErrors.category = 'Pick a category.';
    if (!isValidISODate(targetDate)) nextErrors.targetDate = 'Pick a real target date.';
    if (cleanNotes.length > 600) nextErrors.notes = 'Keep notes under 600 characters.';
    if (!cleanMilestones.length) {
      nextErrors.milestones = 'Add at least one milestone so progress can be tracked.';
    } else if (cleanMilestones.some((milestone) => milestone.text.length > 160)) {
      nextErrors.milestones = 'Keep each milestone under 160 characters.';
    }

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      title: cleanTitle,
      category,
      targetDate,
      notes: cleanNotes,
      milestones: cleanMilestones,
    });
  };

  const dateIsInPast = isValidISODate(targetDate) && targetDate < today;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit goal' : 'New goal'}
      description={
        editing
          ? 'Adjust the target, rename milestones, or add the next step.'
          : 'Name the thing you want. Then break it into milestones you can actually tick off.'
      }
      size="lg"
      closeOnBackdrop={false}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label htmlFor="goal-title" className="field-label">
            Goal title
          </label>
          <input
            id="goal-title"
            type="text"
            className="input"
            placeholder="e.g. Run a half marathon"
            value={title}
            maxLength={140}
            autoComplete="off"
            data-autofocus
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'goal-title-error' : undefined}
            onChange={(event) => {
              setTitle(event.target.value);
              if (errors.title) setErrors((current) => ({ ...current, title: undefined }));
            }}
          />
          {errors.title ? (
            <p id="goal-title-error" className="field-error" role="alert">
              <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
              {errors.title}
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="goal-category" className="field-label">
              Category
            </label>
            <Select
              id="goal-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              aria-invalid={Boolean(errors.category)}
            >
              {GOAL_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
            {errors.category ? (
              <p className="field-error" role="alert">
                {errors.category}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="goal-target-date" className="field-label">
              Target date
            </label>
            <input
              id="goal-target-date"
              type="date"
              className="input"
              value={targetDate}
              min="1900-01-01"
              max="2200-12-31"
              aria-invalid={Boolean(errors.targetDate)}
              aria-describedby={errors.targetDate ? 'goal-date-error' : undefined}
              onChange={(event) => {
                setTargetDate(event.target.value);
                if (errors.targetDate) {
                  setErrors((current) => ({ ...current, targetDate: undefined }));
                }
              }}
            />
            {errors.targetDate ? (
              <p id="goal-date-error" className="field-error" role="alert">
                <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
                {errors.targetDate}
              </p>
            ) : dateIsInPast ? (
              <p className="field-hint">This date is already in the past — you can still save it.</p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="goal-notes" className="field-label">
            Why it matters <span className="font-medium text-soft">(optional)</span>
          </label>
          <textarea
            id="goal-notes"
            className="input"
            rows={2}
            maxLength={650}
            placeholder="A sentence to remind future-you why this goal is worth it."
            value={notes}
            aria-invalid={Boolean(errors.notes)}
            onChange={(event) => {
              setNotes(event.target.value);
              if (errors.notes) setErrors((current) => ({ ...current, notes: undefined }));
            }}
          />
          {errors.notes ? (
            <p className="field-error" role="alert">
              <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
              {errors.notes}
            </p>
          ) : null}
        </div>

        <fieldset>
          <legend className="field-label">Milestones</legend>
          <p className="mb-2.5 text-xs font-medium leading-relaxed text-soft">
            Your progress bar is the share of milestones you tick off.
          </p>
          <div className="space-y-2.5">
            {milestones.map((milestone, index) => (
              <div key={milestone.id} className="flex items-center gap-2">
                <label htmlFor={`milestone-${milestone.id}`} className="sr-only">
                  Milestone {index + 1}
                </label>
                <input
                  id={`milestone-${milestone.id}`}
                  type="text"
                  className="input"
                  placeholder={`Milestone ${index + 1} — a clear, finishable step`}
                  value={milestone.text}
                  maxLength={180}
                  autoComplete="off"
                  onChange={(event) => updateMilestone(milestone.id, event.target.value)}
                />
                <button
                  type="button"
                  className="icon-btn icon-btn-danger flex-none"
                  onClick={() => removeMilestone(milestone.id)}
                  disabled={milestones.length <= 1}
                  aria-label={`Remove milestone ${index + 1}`}
                  title={
                    milestones.length <= 1
                      ? 'A goal needs at least one milestone'
                      : 'Remove milestone'
                  }
                >
                  <X size={18} strokeWidth={2.5} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          {errors.milestones ? (
            <p className="field-error" role="alert">
              <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
              {errors.milestones}
            </p>
          ) : null}
          <button
            type="button"
            className="btn btn-ghost btn-sm mt-3 -ml-2"
            onClick={addMilestone}
            disabled={milestones.length >= 100}
          >
            <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
            Add milestone
          </button>
        </fieldset>

        <div className="flex flex-col-reverse gap-3 border-t-2 border-line-soft pt-5 sm:flex-row sm:justify-end">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {editing ? 'Save goal' : 'Add goal'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function GoalCard({ goal, progress, today, onEdit, onDelete, onToggleMilestone }) {
  const category = getGoalCategory(goal.category);
  const accent = COLORS[category.color];
  const overdue = !progress.complete && diffInDays(goal.targetDate, today) < 0;

  return (
    <article className="card flex flex-col overflow-hidden">
      <div className="p-5 pb-4 sm:p-6 sm:pb-5">
        <div className="flex items-start justify-between gap-3">
          <span
            className="pill pill-accent"
            style={{ '--pill-color': `var(--color-${category.color})` }}
          >
            <AppIcon name={category.icon} size={13} strokeWidth={2.5} />
            {category.label}
          </span>
          <div className="-mr-2 -mt-2 flex flex-none items-center gap-0.5">
            <button
              type="button"
              className="icon-btn h-9 w-9"
              onClick={() => onEdit(goal)}
              aria-label={`Edit “${goal.title}”`}
              title="Edit goal"
            >
              <Pencil size={16} strokeWidth={2.3} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn-danger h-9 w-9"
              onClick={() => onDelete(goal)}
              aria-label={`Delete “${goal.title}”`}
              title="Delete goal"
            >
              <Trash2 size={16} strokeWidth={2.3} aria-hidden="true" />
            </button>
          </div>
        </div>

        <h2 className="mt-3 text-pretty text-[1.35rem] font-extrabold leading-[1.12] tracking-[-0.028em] sm:text-2xl">
          {goal.title}
        </h2>
        {goal.notes ? (
          <p className="mt-2 text-pretty text-sm leading-relaxed text-soft">{goal.notes}</p>
        ) : null}

        <div className="mt-5 flex items-center justify-between gap-3 text-sm font-extrabold">
          <span className="text-soft">Progress</span>
          <span className="tabular-nums">{progress.percent}%</span>
        </div>
        <ProgressBar
          value={progress.percent}
          color={accent}
          label={`${goal.title} progress`}
          className="mt-2"
        />

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs font-semibold text-soft">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays size={14} strokeWidth={2.4} aria-hidden="true" />
            {formatShortDate(goal.targetDate)}
          </span>
          <span aria-hidden="true">·</span>
          <span
            className={
              progress.complete ? 'text-positive' : overdue ? 'text-negative' : undefined
            }
          >
            {progress.complete ? 'Goal complete' : targetLabel(goal.targetDate, today)}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {progress.done}/{progress.total} milestone{progress.total === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      <div className="mt-auto border-t-2 border-line bg-surface-2 px-2 py-2 sm:px-3">
        {goal.milestones.length ? (
          <ul aria-label={`${goal.title} milestones`}>
            {goal.milestones.map((milestone) => (
              <li key={milestone.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={milestone.done}
                  onClick={(event) => onToggleMilestone(goal, milestone, event)}
                  className="flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface"
                >
                  <span className="mt-0.5 flex-none">
                    <SpringCheck checked={milestone.done} color={accent} size="sm" />
                  </span>
                  <span
                    className={`text-pretty text-sm leading-snug ${
                      milestone.done
                        ? 'font-medium text-soft line-through decoration-2'
                        : 'font-semibold'
                    }`}
                  >
                    {milestone.text}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-sm m-1"
            onClick={() => onEdit(goal)}
          >
            <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
            Add milestones to start tracking
          </button>
        )}
      </div>
    </article>
  );
}

export default function Goals() {
  const {
    data,
    addGoal,
    updateGoal,
    deleteGoal,
    toggleMilestone,
    notify,
  } = useApp();
  const today = useToday();
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [goalModal, setGoalModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { bursts, burstFromElement } = useConfetti();

  const decorated = useMemo(
    () => data.goals.map((goal) => ({ goal, progress: goalProgress(goal) })),
    [data.goals],
  );

  const counts = useMemo(() => {
    const complete = decorated.filter((item) => item.progress.complete).length;
    return { all: decorated.length, complete, active: decorated.length - complete };
  }, [decorated]);

  const visibleGoals = useMemo(() => {
    return decorated
      .filter(({ goal, progress }) => {
        if (statusFilter === 'active' && progress.complete) return false;
        if (statusFilter === 'complete' && !progress.complete) return false;
        if (categoryFilter !== 'all' && goal.category !== categoryFilter) return false;
        return true;
      })
      .sort(
        (left, right) =>
          Number(left.progress.complete) - Number(right.progress.complete) ||
          left.goal.targetDate.localeCompare(right.goal.targetDate) ||
          left.goal.createdAt.localeCompare(right.goal.createdAt),
      );
  }, [decorated, statusFilter, categoryFilter]);

  const hasFilters = statusFilter !== 'all' || categoryFilter !== 'all';

  const handleSaveGoal = (draft) => {
    if (goalModal?.goal) {
      updateGoal({ ...goalModal.goal, ...draft });
      notify('Goal updated.');
    } else {
      addGoal({
        ...draft,
        id: createId('goal'),
        createdAt: new Date().toISOString(),
      });
      notify('Goal added. One step closer.');
    }
    setGoalModal(null);
  };

  const handleToggleMilestone = (goal, milestone, event) => {
    const progress = goalProgress(goal);
    const willComplete = !milestone.done && progress.done + 1 === progress.total;
    toggleMilestone(goal.id, milestone.id);
    if (willComplete) {
      const accent = COLORS[getGoalCategory(goal.category).color];
      burstFromElement(event.currentTarget, accent);
      notify(`Goal complete: ${goal.title}`, 'success');
    }
  };

  return (
    <div>
      <PageHeader
        title="Goals"
        subtitle="Big things, broken into steps you can actually finish."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setGoalModal({ goal: null })}
          >
            <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
            New goal
          </button>
        }
      >
        {decorated.length ? (
          <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex w-fit items-center gap-1 rounded-full border-2 border-line bg-surface-2 p-1">
              {[
                { id: 'all', label: `All (${counts.all})` },
                { id: 'active', label: `Active (${counts.active})` },
                { id: 'complete', label: `Complete (${counts.complete})` },
              ].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="tab-pill"
                  aria-pressed={statusFilter === option.id}
                  onClick={() => setStatusFilter(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div
              className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
              role="group"
              aria-label="Filter goals by category"
            >
              <button
                type="button"
                className="tab-pill shrink-0"
                aria-pressed={categoryFilter === 'all'}
                onClick={() => setCategoryFilter('all')}
              >
                All categories
              </button>
              {GOAL_CATEGORIES.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className="tab-pill shrink-0"
                  aria-pressed={categoryFilter === category.id}
                  onClick={() => setCategoryFilter(category.id)}
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full border border-line"
                    style={{ background: COLORS[category.color] }}
                  />
                  {category.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </PageHeader>

      {decorated.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Target}
            title="What will 2027 be about?"
            description="Start with one goal that matters to you. Add a few milestones and Daymark will turn them into a progress bar you can chip away at."
            tone="grape"
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setGoalModal({ goal: null })}
              >
                <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
                Create your first goal
              </button>
            }
          />
        </div>
      ) : visibleGoals.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={SearchX}
            title="No goals match those filters"
            description="Try another category or status to see the rest of your goals."
            tone="sky"
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setStatusFilter('all');
                  setCategoryFilter('all');
                }}
              >
                Clear filters
              </button>
            }
          />
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm font-semibold text-soft" aria-live="polite">
            Showing {visibleGoals.length} of {decorated.length} goal
            {decorated.length === 1 ? '' : 's'}
            {hasFilters ? ' · filters on' : ''}
          </p>
          <div className="grid items-start gap-5 xl:grid-cols-2">
            {visibleGoals.map(({ goal, progress }) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                progress={progress}
                today={today}
                onEdit={(target) => setGoalModal({ goal: target })}
                onDelete={(target) => setDeleteTarget(target)}
                onToggleMilestone={handleToggleMilestone}
              />
            ))}
          </div>
        </>
      )}

      <GoalForm
        open={Boolean(goalModal)}
        goal={goalModal?.goal ?? null}
        today={today}
        onClose={() => setGoalModal(null)}
        onSave={handleSaveGoal}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteGoal(deleteTarget.id);
          notify('Goal deleted.');
        }}
        title="Delete this goal?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” and its ${deleteTarget.milestones.length} milestone${
                deleteTarget.milestones.length === 1 ? '' : 's'
              } will be removed from this device. This can’t be undone.`
            : ''
        }
        confirmLabel="Delete goal"
      />
      <ConfettiLayer bursts={bursts} />
    </div>
  );
}
