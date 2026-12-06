import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Circle,
  Loader2,
  Timer,
} from 'lucide-react';
import {
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from '../types/task';

const STATUS_STYLES: Record<TaskStatus, string> = {
  'To Do': 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  'In Progress': 'border-violet-500/35 bg-violet-500/15 text-violet-300',
  Completed: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
};

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  Low: 'border-slate-700 bg-slate-800/70 text-slate-300',
  Medium: 'border-indigo-500/35 bg-indigo-500/10 text-indigo-300',
  High: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
};

export function TaskStatusLabel({ status }: { status: TaskStatus }) {
  const Icon =
    status === 'Completed'
      ? CheckCircle2
      : status === 'In Progress'
        ? Timer
        : Circle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${STATUS_STYLES[status]}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function TaskPriorityLabel({ priority }: { priority: TaskPriority }) {
  const Icon =
    priority === 'High'
      ? ArrowUp
      : priority === 'Low'
        ? ArrowDown
        : ArrowRight;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${PRIORITY_STYLES[priority]}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{priority}</span>
    </span>
  );
}

interface TaskStatusSelectorProps {
  value: TaskStatus;
  isSaving?: boolean;
  ariaLabel: string;
  onChange: (nextStatus: TaskStatus) => void;
}

export function TaskStatusSelector({
  value,
  isSaving = false,
  ariaLabel,
  onChange,
}: TaskStatusSelectorProps) {
  return (
    <div className="relative inline-flex items-center">
      <select
        value={value}
        disabled={isSaving}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value as TaskStatus)}
        className={`h-8 cursor-pointer appearance-none rounded-lg border bg-[#070913] pl-2.5 pr-7 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:cursor-wait disabled:opacity-60 ${STATUS_STYLES[value]}`}
      >
        {TASK_STATUSES.map((status) => (
          <option
            key={status}
            value={status}
            className="bg-[#0D1120] text-slate-100"
          >
            {status}
          </option>
        ))}
      </select>
      {isSaving ? (
        <Loader2
          className="pointer-events-none absolute right-2 h-3 w-3 animate-spin text-violet-300"
          aria-hidden="true"
        />
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 text-[10px] text-current opacity-80"
        >
          ▾
        </span>
      )}
    </div>
  );
}
