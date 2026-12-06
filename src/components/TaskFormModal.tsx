import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { validateTaskInput } from '../services/tasks';
import type { Client } from '../types/client';
import type { Project } from '../types/project';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskInput,
  type TaskItem,
  type TaskPriority,
  type TaskStatus,
} from '../types/task';
import { getTodayIsoDate } from '../utils/formatters';

interface TaskFormModalProps {
  isOpen: boolean;
  clients: Client[];
  projects: Project[];
  editingTask: TaskItem | null;
  defaultClientId?: string | null;
  defaultProjectId?: string | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (input: TaskInput) => Promise<void>;
}

export function TaskFormModal({
  isOpen,
  clients,
  projects,
  editingTask,
  defaultClientId = null,
  defaultProjectId = null,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: TaskFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState<string>('');
  const [projectId, setProjectId] = useState<string>('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [status, setStatus] = useState<TaskStatus>('To Do');
  const [startDate, setStartDate] = useState(getTodayIsoDate());
  const [dueDate, setDueDate] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setClientId(editingTask.clientId ?? '');
      setProjectId(editingTask.projectId ?? '');
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setStartDate(editingTask.startDate);
      setDueDate(editingTask.dueDate);
    } else {
      const matchedProject = defaultProjectId
        ? projects.find((p) => p.id === defaultProjectId) ?? null
        : null;
      setTitle('');
      setDescription('');
      setClientId(defaultClientId ?? matchedProject?.clientId ?? '');
      setProjectId(defaultProjectId ?? '');
      setPriority('Medium');
      setStatus('To Do');
      setStartDate(getTodayIsoDate());
      setDueDate('');
    }
    setFieldErrors({});
  }, [isOpen, editingTask, defaultClientId, defaultProjectId, projects]);

  const availableProjects = useMemo(() => {
    if (!clientId) return projects;
    return projects.filter((p) => p.clientId === clientId);
  }, [projects, clientId]);

  if (!isOpen) return null;

  const handleClientChange = (nextClientId: string) => {
    setClientId(nextClientId);
    if (
      projectId &&
      nextClientId &&
      !projects.some((p) => p.id === projectId && p.clientId === nextClientId)
    ) {
      setProjectId('');
    }
  };

  const handleProjectChange = (nextProjectId: string) => {
    setProjectId(nextProjectId);
    if (nextProjectId && !clientId) {
      const matched = projects.find((p) => p.id === nextProjectId);
      if (matched) {
        setClientId(matched.clientId);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const input: TaskInput = {
      title,
      description,
      clientId: clientId.trim() || null,
      projectId: projectId.trim() || null,
      priority,
      status,
      startDate,
      dueDate,
    };

    const errors = validateTaskInput(input);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    await onSubmit(input);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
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
        className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2
              id="task-modal-title"
              className="text-base font-bold text-slate-50"
            >
              {editingTask ? 'Edit Task' : 'Create New Task'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Schedule follow-ups and deliverables linked to clients or projects.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close task form"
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
              htmlFor="task-title"
              className="block text-xs font-medium text-slate-300"
            >
              Task Title <span className="text-rose-400">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              placeholder="e.g., Finalize quarterly proposal review"
              className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-client"
                className="block text-xs font-medium text-slate-300"
              >
                Associated Client
              </label>
              <select
                id="task-client"
                value={clientId}
                onChange={(e) => handleClientChange(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              >
                <option value="">No client linked</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.fullName}
                    {client.businessName ? ` (${client.businessName})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-project"
                className="block text-xs font-medium text-slate-300"
              >
                Associated Project
              </label>
              <select
                id="task-project"
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              >
                <option value="">No project linked</option>
                {availableProjects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.projectName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-priority"
                className="block text-xs font-medium text-slate-300"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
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
                htmlFor="task-status"
                className="block text-xs font-medium text-slate-300"
              >
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-start-date"
                className="block text-xs font-medium text-slate-300"
              >
                Start Date
              </label>
              <input
                id="task-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.startDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.startDate}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="task-due-date"
                className="block text-xs font-medium text-slate-300"
              >
                Due Date
              </label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.dueDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.dueDate}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="block text-xs font-medium text-slate-300"
            >
              Description &amp; Notes
            </label>
            <textarea
              id="task-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={4000}
              placeholder="Outline key action items or context..."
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
              disabled={isSubmitting}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 text-sm font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{editingTask ? 'Save Changes' : 'Create Task'}</span>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
