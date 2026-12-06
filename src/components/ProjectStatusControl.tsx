import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  Loader2,
} from 'lucide-react';
import { PROJECT_STATUSES, type ProjectStatus } from '../types/project';

interface ProjectStatusLabelProps {
  status: ProjectStatus;
}

export function ProjectStatusLabel({ status }: ProjectStatusLabelProps) {
  if (status === 'Completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Completed</span>
      </span>
    );
  }
  if (status === 'Under Review') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 whitespace-nowrap">
        <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Under Review</span>
      </span>
    );
  }
  if (status === 'In Progress') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 whitespace-nowrap">
        <Loader2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>In Progress</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Pending</span>
    </span>
  );
}

interface ProjectStatusSelectorProps {
  value: ProjectStatus;
  onChange: (nextStatus: ProjectStatus) => void;
  disabled?: boolean;
  isSaving?: boolean;
  ariaLabel?: string;
}

export function ProjectStatusSelector({
  value,
  onChange,
  disabled = false,
  isSaving = false,
  ariaLabel = 'Change project status',
}: ProjectStatusSelectorProps) {
  const toneClasses =
    value === 'Completed'
      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:border-emerald-500/40'
      : value === 'Under Review'
        ? 'border-sky-500/30 bg-sky-500/10 text-sky-200 hover:border-sky-400/50'
        : value === 'In Progress'
          ? 'border-violet-500/30 bg-violet-500/10 text-violet-200 hover:border-violet-400/50'
          : 'border-amber-500/25 bg-amber-500/10 text-amber-300 hover:border-amber-500/40';

  const Icon =
    value === 'Completed'
      ? CheckCircle2
      : value === 'Under Review'
        ? Eye
        : value === 'In Progress'
          ? Loader2
          : Clock;

  return (
    <div className="relative inline-flex items-center">
      <span className="pointer-events-none absolute left-2.5 flex items-center">
        {isSaving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-300" aria-hidden="true" />
        ) : (
          <Icon
            className={`h-3.5 w-3.5 ${
              value === 'Completed'
                ? 'text-emerald-400'
                : value === 'Under Review'
                  ? 'text-sky-300'
                  : value === 'In Progress'
                    ? 'text-violet-300'
                    : 'text-amber-400'
            }`}
            aria-hidden="true"
          />
        )}
      </span>
      <select
        aria-label={ariaLabel}
        value={value}
        disabled={disabled || isSaving}
        onChange={(e) => onChange(e.target.value as ProjectStatus)}
        className={`h-9 appearance-none rounded-lg border pl-8 pr-8 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-60 ${toneClasses}`}
      >
        {PROJECT_STATUSES.map((statusOption) => (
          <option
            key={statusOption}
            value={statusOption}
            className="bg-[#0D1120] text-slate-100"
          >
            {statusOption}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400"
        aria-hidden="true"
      />
    </div>
  );
}
