import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { validateActivityInput } from '../services/activities';
import {
  ACTIVITY_TYPES,
  type ActivityType,
  type ClientActivityInput,
} from '../types/activity';
import type { Client } from '../types/client';
import type { Project } from '../types/project';
import { getTodayIsoDate } from '../utils/formatters';

interface ActivityFormModalProps {
  isOpen: boolean;
  clients: Client[];
  projects: Project[];
  defaultClientId?: string | null;
  defaultProjectId?: string | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (input: ClientActivityInput) => Promise<void>;
}

export function ActivityFormModal({
  isOpen,
  clients,
  projects,
  defaultClientId = null,
  defaultProjectId = null,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: ActivityFormModalProps) {
  const [clientId, setClientId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [activityType, setActivityType] = useState<ActivityType>('Meeting');
  const [activityDate, setActivityDate] = useState(getTodayIsoDate());
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setClientId(defaultClientId ?? clients[0]?.id ?? '');
    setProjectId(defaultProjectId ?? '');
    setActivityType('Meeting');
    setActivityDate(getTodayIsoDate());
    setDescription('');
    setFieldErrors({});
  }, [isOpen, defaultClientId, defaultProjectId, clients]);

  const clientProjects = useMemo(() => {
    if (!clientId) return [];
    return projects.filter((p) => p.clientId === clientId);
  }, [projects, clientId]);

  if (!isOpen) return null;

  const handleClientChange = (nextClientId: string) => {
    setClientId(nextClientId);
    if (
      projectId &&
      !projects.some((p) => p.id === projectId && p.clientId === nextClientId)
    ) {
      setProjectId('');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const input: ClientActivityInput = {
      clientId,
      projectId: projectId.trim() || null,
      activityType,
      activityDate,
      description,
    };

    const errors = validateActivityInput(input);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    await onSubmit(input);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={isSubmitting ? undefined : onClose}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2
              id="activity-modal-title"
              className="text-base font-bold text-slate-50"
            >
              Log Client Activity
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Internal activity record-keeping only. No automated messages are sent.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close activity log modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="activity-client"
              className="block text-xs font-medium text-slate-300"
            >
              Client <span className="text-rose-400">*</span>
            </label>
            <select
              id="activity-client"
              value={clientId}
              onChange={(e) => handleClientChange(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
            >
              <option value="">Select a client...</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.fullName}
                  {client.businessName ? ` (${client.businessName})` : ''}
                </option>
              ))}
            </select>
            {fieldErrors.clientId && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.clientId}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="activity-type"
                className="block text-xs font-medium text-slate-300"
              >
                Interaction Type
              </label>
              <select
                id="activity-type"
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as ActivityType)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              >
                {ACTIVITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="activity-date"
                className="block text-xs font-medium text-slate-300"
              >
                Date <span className="text-rose-400">*</span>
              </label>
              <input
                id="activity-date"
                type="date"
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.activityDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.activityDate}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="activity-project"
              className="block text-xs font-medium text-slate-300"
            >
              Related Project (Optional)
            </label>
            <select
              id="activity-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              disabled={!clientId}
              className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-60"
            >
              <option value="">General client communication</option>
              {clientProjects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="activity-description"
              className="block text-xs font-medium text-slate-300"
            >
              Summary / Notes <span className="text-rose-400">*</span>
            </label>
            <textarea
              id="activity-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={4000}
              placeholder="Summarize discussion points, decisions made, or follow-up steps..."
              className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.description}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800/80 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="inline-flex h-10 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-sm font-medium text-slate-200 hover:bg-slate-900 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || clients.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 text-sm font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Logging...</span>
                </>
              ) : (
                <span>Log Activity</span>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
