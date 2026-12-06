import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { validateProjectInput } from '../services/projects';
import type { Client } from '../types/client';
import {
  PROJECT_STATUSES,
  type Project,
  type ProjectInput,
  type ProjectStatus,
} from '../types/project';

interface ProjectFormModalProps {
  isOpen: boolean;
  clients: Client[];
  editingProject: Project | null;
  defaultClientId?: string | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (input: ProjectInput) => Promise<void>;
}

export function ProjectFormModal({
  isOpen,
  clients,
  editingProject,
  defaultClientId = null,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: ProjectFormModalProps) {
  const [form, setForm] = useState<ProjectInput>({
    clientId: '',
    projectName: '',
    description: '',
    serviceType: '',
    status: 'Pending',
    startDate: '',
    dueDate: '',
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingProject) {
      setForm({
        clientId: editingProject.clientId,
        projectName: editingProject.projectName,
        description: editingProject.description,
        serviceType: editingProject.serviceType,
        status: editingProject.status,
        startDate: editingProject.startDate,
        dueDate: editingProject.dueDate,
      });
    } else {
      setForm({
        clientId: defaultClientId ?? clients[0]?.id ?? '',
        projectName: '',
        description: '',
        serviceType: '',
        status: 'Pending',
        startDate: '',
        dueDate: '',
      });
    }
    setFieldErrors({});
  }, [isOpen, editingProject, defaultClientId, clients]);

  if (!isOpen) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateProjectInput(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    await onSubmit(form);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-form-title"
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
        className="relative z-10 w-full max-w-xl rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2 id="project-form-title" className="text-lg font-bold text-slate-50">
              {editingProject ? 'Edit Project' : 'Create New Project'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {editingProject
                ? 'Update project scope, client assignment, timeline, or status.'
                : 'Assign a new deliverable to an existing client.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close project form"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          {clients.length === 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              No clients exist yet. Add a client in the Client Directory before creating a project.
            </div>
          )}

          <div>
            <label
              htmlFor="project-client"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Assigned Client <span className="text-rose-400">*</span>
            </label>
            <select
              id="project-client"
              required
              value={form.clientId}
              onChange={(e) => setForm((prev) => ({ ...prev, clientId: e.target.value }))}
              disabled={isSubmitting || clients.length === 0}
              className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-60"
            >
              <option value="" className="bg-[#0D1120]">
                Select a client...
              </option>
              {clients.map((client) => (
                <option
                  key={client.id}
                  value={client.id}
                  className="bg-[#0D1120] text-slate-100"
                >
                  {client.fullName}
                  {client.businessName ? ` — ${client.businessName}` : ''}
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
                htmlFor="project-name"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Project Name <span className="text-rose-400">*</span>
              </label>
              <input
                id="project-name"
                type="text"
                required
                value={form.projectName}
                onChange={(e) => setForm((prev) => ({ ...prev, projectName: e.target.value }))}
                disabled={isSubmitting}
                placeholder="Web Platform Redesign"
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.projectName && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.projectName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="project-service-type"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Service Type <span className="text-rose-400">*</span>
              </label>
              <input
                id="project-service-type"
                type="text"
                required
                value={form.serviceType}
                onChange={(e) => setForm((prev) => ({ ...prev, serviceType: e.target.value }))}
                disabled={isSubmitting}
                placeholder="Web Development, Strategy, Automation..."
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.serviceType && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.serviceType}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="project-status"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Status
              </label>
              <select
                id="project-status"
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    status: e.target.value as ProjectStatus,
                  }))
                }
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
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
              {fieldErrors.status && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.status}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="project-start-date"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Start Date
              </label>
              <input
                id="project-start-date"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((prev) => ({ ...prev, startDate: e.target.value }))}
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.startDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.startDate}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="project-due-date"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Due Date
              </label>
              <input
                id="project-due-date"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.dueDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.dueDate}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Description
            </label>
            <textarea
              id="project-description"
              rows={4}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              disabled={isSubmitting}
              placeholder="Project deliverables, technical scope, milestones, or client goals..."
              className="w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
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
                  <span>{editingProject ? 'Saving...' : 'Creating...'}</span>
                </>
              ) : (
                <span>{editingProject ? 'Save Project' : 'Create Project'}</span>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
