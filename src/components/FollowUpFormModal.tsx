import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarClock, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { validateFollowUpInput } from '../services/followUps';
import type {
  FollowUpInput,
  FollowUpItem,
  FollowUpSourceKind,
} from '../types/automation';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';
import type { Project } from '../types/project';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from '../types/task';
import { getTodayIsoDate } from '../utils/formatters';

interface FollowUpFormModalProps {
  isOpen: boolean;
  clients: Client[];
  inquiries: Inquiry[];
  projects: Project[];
  editingFollowUp: FollowUpItem | null;
  defaultClientId?: string | null;
  defaultInquiryId?: string | null;
  defaultInvoiceId?: string | null;
  defaultDate?: string | null;
  defaultTime?: string;
  defaultTitle?: string;
  defaultNotes?: string;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (input: FollowUpInput) => Promise<void>;
}

export function FollowUpFormModal({
  isOpen,
  clients,
  inquiries,
  projects,
  editingFollowUp,
  defaultClientId,
  defaultInquiryId,
  defaultInvoiceId,
  defaultDate,
  defaultTime = '09:00',
  defaultTitle = '',
  defaultNotes = '',
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: FollowUpFormModalProps) {
  const [linkMode, setLinkMode] = useState<'client' | 'inquiry'>('client');
  const [clientId, setClientId] = useState('');
  const [inquiryId, setInquiryId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('09:00');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [status, setStatus] = useState<TaskStatus>('To Do');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;

    if (editingFollowUp) {
      const mode =
        editingFollowUp.inquiryId && !editingFollowUp.clientId
          ? 'inquiry'
          : 'client';
      setLinkMode(mode);
      setClientId(editingFollowUp.clientId ?? '');
      setInquiryId(editingFollowUp.inquiryId ?? '');
      setProjectId(editingFollowUp.projectId ?? '');
      setTitle(editingFollowUp.title);
      setDueDate(editingFollowUp.dueDate || getTodayIsoDate());
      setDueTime(editingFollowUp.dueTime || '09:00');
      setPriority(editingFollowUp.priority);
      setStatus(editingFollowUp.status);
      setNotes(editingFollowUp.notes);
    } else {
      const initialMode = defaultInquiryId && !defaultClientId ? 'inquiry' : 'client';
      setLinkMode(initialMode);
      setClientId(defaultClientId ?? '');
      setInquiryId(defaultInquiryId ?? '');
      setProjectId('');
      if (defaultTitle) {
        setTitle(defaultTitle);
      } else if (defaultInquiryId) {
        const inq = inquiries.find((i) => i.id === defaultInquiryId);
        setTitle(inq ? `Follow up: ${inq.name}` : '');
      } else if (defaultClientId) {
        const cli = clients.find((c) => c.id === defaultClientId);
        setTitle(cli ? `Follow up with ${cli.fullName}` : '');
      } else {
        setTitle('');
      }
      setDueDate(defaultDate || getTodayIsoDate());
      setDueTime(defaultTime || '09:00');
      setPriority('Medium');
      setStatus('To Do');
      setNotes(defaultNotes);
    }
    setErrors({});
  }, [
    isOpen,
    editingFollowUp,
    defaultClientId,
    defaultInquiryId,
    defaultDate,
    defaultTime,
    defaultTitle,
    defaultNotes,
    clients,
    inquiries,
  ]);

  const availableProjects = useMemo(() => {
    if (linkMode !== 'client' || !clientId) return [];
    return projects.filter((p) => p.clientId === clientId);
  }, [linkMode, clientId, projects]);

  useEffect(() => {
    if (
      projectId &&
      availableProjects.length > 0 &&
      !availableProjects.some((p) => p.id === projectId)
    ) {
      setProjectId('');
    }
  }, [availableProjects, projectId]);

  if (!isOpen) return null;

  const handleSelectTarget = (mode: 'client' | 'inquiry', id: string) => {
    if (mode === 'client') {
      setClientId(id);
      if (!editingFollowUp && !title.trim() && id) {
        const c = clients.find((item) => item.id === id);
        if (c) setTitle(`Follow up with ${c.fullName}`);
      }
    } else {
      setInquiryId(id);
      if (!editingFollowUp && !title.trim() && id) {
        const inq = inquiries.find((item) => item.id === id);
        if (inq) setTitle(`Follow up: ${inq.name}`);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedClientId = linkMode === 'client' ? clientId || null : null;
    const resolvedInquiryId = linkMode === 'inquiry' ? inquiryId || null : null;
    const sourceKind: FollowUpSourceKind = editingFollowUp?.sourceKind
      ? editingFollowUp.sourceKind
      : defaultInvoiceId
        ? 'invoice'
        : linkMode === 'inquiry'
          ? 'inquiry'
          : 'client';

    const input: FollowUpInput = {
      title,
      notes,
      clientId: resolvedClientId,
      projectId: linkMode === 'client' ? projectId || null : null,
      inquiryId: resolvedInquiryId,
      invoiceId: editingFollowUp?.invoiceId ?? defaultInvoiceId ?? null,
      sourceKind,
      dedupeKey: editingFollowUp?.dedupeKey ?? null,
      priority,
      status,
      dueDate,
      dueTime,
    };

    const validationErrors = validateFollowUpInput(input);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    await onSubmit(input);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="followup-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-xl rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <CalendarClock className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="followup-modal-title" className="text-base font-bold text-slate-50">
                {editingFollowUp ? 'Edit Follow-Up Reminder' : 'Schedule Follow-Up'}
              </h2>
              <p className="text-xs text-slate-400">
                Set a reminder date, time, priority, and notes for an inquiry or client.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close follow-up modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="space-y-4 px-6 py-5 max-h-[75vh] overflow-y-auto">
            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200"
              >
                {serverError}
              </div>
            )}

            {/* Target Type Switch */}
            <div>
              <span className="block text-xs font-medium text-slate-300">
                Link Follow-Up To <span className="text-rose-400">*</span>
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLinkMode('client')}
                  className={`h-9 rounded-xl border text-xs font-medium transition-colors ${
                    linkMode === 'client'
                      ? 'border-violet-500/60 bg-violet-600/20 text-white'
                      : 'border-slate-800 bg-[#070913] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Client Account
                </button>
                <button
                  type="button"
                  onClick={() => setLinkMode('inquiry')}
                  className={`h-9 rounded-xl border text-xs font-medium transition-colors ${
                    linkMode === 'inquiry'
                      ? 'border-violet-500/60 bg-violet-600/20 text-white'
                      : 'border-slate-800 bg-[#070913] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Lead Inquiry
                </button>
              </div>
            </div>

            {/* Client or Inquiry Selector */}
            {linkMode === 'client' ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="fu-client"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Select Client <span className="text-rose-400">*</span>
                  </label>
                  <select
                    id="fu-client"
                    value={clientId}
                    onChange={(e) => handleSelectTarget('client', e.target.value)}
                    disabled={isSubmitting}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
                  >
                    <option value="">Choose a client...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName}
                        {c.businessName ? ` (${c.businessName})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="fu-project"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Related Project (optional)
                  </label>
                  <select
                    id="fu-project"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    disabled={isSubmitting || !clientId}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-50"
                  >
                    <option value="">No specific project</option>
                    {availableProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="fu-inquiry"
                  className="block text-xs font-medium text-slate-300"
                >
                  Select Inquiry <span className="text-rose-400">*</span>
                </label>
                <select
                  id="fu-inquiry"
                  value={inquiryId}
                  onChange={(e) => handleSelectTarget('inquiry', e.target.value)}
                  disabled={isSubmitting}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
                >
                  <option value="">Choose an inquiry...</option>
                  {inquiries.map((inq) => (
                    <option key={inq.id} value={inq.id}>
                      {inq.name}
                      {inq.business && inq.business !== '—' ? ` — ${inq.business}` : ''} ({inq.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
            {errors.target && (
              <p className="text-xs text-rose-400">{errors.target}</p>
            )}

            {/* Title */}
            <div>
              <label
                htmlFor="fu-title"
                className="block text-xs font-medium text-slate-300"
              >
                Follow-Up Title <span className="text-rose-400">*</span>
              </label>
              <input
                id="fu-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isSubmitting}
                maxLength={160}
                placeholder="e.g. Call client to confirm proposal timeline"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {errors.title && (
                <p className="mt-1 text-xs text-rose-400">{errors.title}</p>
              )}
            </div>

            {/* Date, Time, Priority, Status */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="fu-date"
                  className="block text-xs font-medium text-slate-300"
                >
                  Follow-Up Date <span className="text-rose-400">*</span>
                </label>
                <input
                  id="fu-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  disabled={isSubmitting}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
                />
                {errors.dueDate && (
                  <p className="mt-1 text-xs text-rose-400">{errors.dueDate}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="fu-time"
                  className="block text-xs font-medium text-slate-300"
                >
                  Follow-Up Time
                </label>
                <input
                  id="fu-time"
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  disabled={isSubmitting}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
                />
                {errors.dueTime && (
                  <p className="mt-1 text-xs text-rose-400">{errors.dueTime}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="fu-priority"
                  className="block text-xs font-medium text-slate-300"
                >
                  Priority
                </label>
                <select
                  id="fu-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  disabled={isSubmitting}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="fu-status"
                  className="block text-xs font-medium text-slate-300"
                >
                  Status
                </label>
                <select
                  id="fu-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  disabled={isSubmitting}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label
                htmlFor="fu-notes"
                className="block text-xs font-medium text-slate-300"
              >
                Follow-Up Notes
              </label>
              <textarea
                id="fu-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isSubmitting}
                maxLength={3600}
                placeholder="Talking points, call summary, or action items..."
                className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {errors.notes && (
                <p className="mt-1 text-xs text-rose-400">{errors.notes}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-800/80 bg-[#070913]/60 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="inline-flex h-10 items-center rounded-xl border border-slate-700 bg-[#0D1120] px-4 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 disabled:opacity-60"
            >
              {isSubmitting && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>{editingFollowUp ? 'Save Follow-Up' : 'Schedule Follow-Up'}</span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
