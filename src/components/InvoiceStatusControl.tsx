import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Clock,
  Loader2,
  Send,
} from 'lucide-react';
import { INVOICE_STATUSES, type InvoiceStatus } from '../types/invoice';

export function InvoiceStatusLabel({ status }: { status: InvoiceStatus }) {
  switch (status) {
    case 'Paid':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Paid</span>
        </span>
      );
    case 'Partially Paid':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Partially Paid</span>
        </span>
      );
    case 'Sent':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 whitespace-nowrap">
          <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Sent</span>
        </span>
      );
    case 'Overdue':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Overdue</span>
        </span>
      );
    case 'Cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
          <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Cancelled</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 whitespace-nowrap">
          <CircleDashed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Draft</span>
        </span>
      );
  }
}

interface InvoiceStatusSelectorProps {
  value: InvoiceStatus;
  onChange: (nextStatus: InvoiceStatus) => void;
  disabled?: boolean;
  isSaving?: boolean;
  ariaLabel?: string;
}

export function InvoiceStatusSelector({
  value,
  onChange,
  disabled = false,
  isSaving = false,
  ariaLabel = 'Change invoice status',
}: InvoiceStatusSelectorProps) {
  const toneClasses =
    value === 'Paid'
      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:border-emerald-500/40'
      : value === 'Partially Paid'
        ? 'border-violet-500/30 bg-violet-500/10 text-violet-200 hover:border-violet-400/50'
        : value === 'Sent'
          ? 'border-sky-500/30 bg-sky-500/10 text-sky-200 hover:border-sky-400/50'
          : value === 'Overdue'
            ? 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:border-rose-400/50'
            : value === 'Cancelled'
              ? 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-600'
              : 'border-amber-500/25 bg-amber-500/10 text-amber-300 hover:border-amber-500/40';

  const Icon =
    value === 'Paid'
      ? CheckCircle2
      : value === 'Partially Paid'
        ? Clock
        : value === 'Sent'
          ? Send
          : value === 'Overdue'
            ? AlertCircle
            : value === 'Cancelled'
              ? Ban
              : CircleDashed;

  return (
    <div className="relative inline-flex items-center">
      <span className="pointer-events-none absolute left-2.5 flex items-center">
        {isSaving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-300" aria-hidden="true" />
        ) : (
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </span>
      <select
        aria-label={ariaLabel}
        value={value}
        disabled={disabled || isSaving}
        onChange={(e) => onChange(e.target.value as InvoiceStatus)}
        className={`h-9 appearance-none rounded-lg border pl-8 pr-8 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-60 ${toneClasses}`}
      >
        {INVOICE_STATUSES.map((statusOption) => (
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
