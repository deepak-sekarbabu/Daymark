import { Clock3, Pencil, Trash2 } from 'lucide-react';
import { COLORS, getPriority } from '../lib/constants';
import { formatTime } from '../lib/dates';
import SpringCheck from './SpringCheck';

export default function TaskRow({
  task,
  onToggle,
  onEdit,
  onDelete,
  showDate = false,
  dateLabel,
}) {
  const priority = getPriority(task.priority);
  return (
    <div
      className="flex items-start gap-2.5 px-3 py-3 transition-colors sm:gap-3 sm:px-4"
      style={{
        background: task.done
          ? 'color-mix(in srgb, var(--surface-2) 70%, transparent)'
          : undefined,
      }}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={`Mark “${task.title}” as ${task.done ? 'not done' : 'done'}`}
        onClick={(event) => onToggle?.(task, event)}
        className="-ml-1 -mt-1 flex h-11 w-10 flex-none items-center justify-center rounded-xl"
      >
        <SpringCheck checked={task.done} color={COLORS[priority.color]} />
      </button>

      <div className="min-w-0 flex-1 pt-0.5">
        <p
          className={`break-words text-[0.95rem] font-semibold leading-snug ${
            task.done ? 'text-soft line-through decoration-2' : ''
          }`}
        >
          {task.title}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-soft">
          <span
            className="pill pill-accent"
            style={{ '--pill-color': `var(--color-${priority.color})` }}
          >
            {priority.label}
          </span>
          {task.time ? (
            <span className="inline-flex items-center gap-1">
              <Clock3 size={13} strokeWidth={2.4} aria-hidden="true" />
              {formatTime(task.time)}
            </span>
          ) : null}
          {showDate && dateLabel ? <span>{dateLabel}</span> : null}
        </div>
      </div>

      {onEdit || onDelete ? (
        <div className="flex flex-none items-center gap-0.5">
          {onEdit ? (
            <button
              type="button"
              className="icon-btn h-9 w-9"
              onClick={() => onEdit(task)}
              aria-label={`Edit “${task.title}”`}
              title="Edit task"
            >
              <Pencil size={16} strokeWidth={2.3} />
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              className="icon-btn icon-btn-danger h-9 w-9"
              onClick={() => onDelete(task)}
              aria-label={`Delete “${task.title}”`}
              title="Delete task"
            >
              <Trash2 size={16} strokeWidth={2.3} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
