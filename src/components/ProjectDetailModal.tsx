import {
  AlertCircle,
  Briefcase,
  Calendar,
  Edit3,
  Plus,
  User,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { isTaskOverdue } from '../services/tasks';
import type { Client } from '../types/client';
import type { Project, ProjectStatus } from '../types/project';
import type { TaskItem, TaskStatus } from '../types/task';
import {
  formatCalendarDate,
  formatInquiryDateTime,
  isProjectOverdue,
} from '../utils/formatters';
import { ProjectStatusSelector } from './ProjectStatusControl';
import { TaskPriorityLabel, TaskStatusSelector } from './TaskStatusControl';

interface ProjectDetailModalProps {
  project: Project | null;
  client: Client | null;
  tasks: TaskItem[];
  isUpdating: boolean;
  updatingTaskIds: Record<string, boolean>;
  onClose: () => void;
  onEdit: (project: Project) => void;
  onUpdateStatus: (projectId: string, status: ProjectStatus) => Promise<void>;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  onCreateTaskForProject: (project: Project) => void;
  onEditTask: (task: TaskItem) => void;
  onViewClientProfile: (client: Client) => void;
}

export function ProjectDetailModal({
  project,
  client,
  tasks,
  isUpdating,
  updatingTaskIds,
  onClose,
  onEdit,
  onUpdateStatus,
  onUpdateTaskStatus,
  onCreateTaskForProject,
  onEditTask,
  onViewClientProfile,
}: ProjectDetailModalProps) {
  if (!project) return null;

  const overdue = isProjectOverdue(project.dueDate, project.status);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-detail-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 px-6 py-5">
          <div className="min-w-0">
            <h2
              id="project-detail-title"
              className="text-lg font-bold text-slate-50 truncate"
            >
              {project.projectName}
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
              Project ID: {project.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-6 px-6 py-6 max-h-[75vh] overflow-y-auto">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <User className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Assigned Client</span>
              </dt>
              <dd className="mt-1 text-sm text-slate-100">
                {client ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onViewClientProfile(client);
                    }}
                    className="font-medium text-violet-300 hover:underline text-left"
                  >
                    {client.fullName}
                    {client.businessName ? ` (${client.businessName})` : ''}
                  </button>
                ) : (
                  <span className="text-slate-400">Client record unavailable</span>
                )}
              </dd>
            </div>

            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Briefcase className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Service Type</span>
              </dt>
              <dd className="mt-1 text-sm text-slate-100">{project.serviceType}</dd>
            </div>

            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Schedule</span>
              </dt>
              <dd className="mt-1 font-mono text-xs text-slate-200 tabular-nums space-y-1">
                <div>Start: {formatCalendarDate(project.startDate)}</div>
                <div className={overdue ? 'text-rose-400 font-medium' : ''}>
                  Due: {formatCalendarDate(project.dueDate)}
                  {overdue && (
                    <span className="ml-1.5 inline-flex items-center gap-1 text-rose-400 font-sans">
                      <AlertCircle className="h-3 w-3" aria-hidden="true" />
                      Overdue
                    </span>
                  )}
                </div>
              </dd>
            </div>

            <div>
              <dt className="mb-1.5 text-xs font-medium text-slate-400">
                Workflow Status
              </dt>
              <dd>
                <ProjectStatusSelector
                  value={project.status}
                  isSaving={isUpdating}
                  ariaLabel={`Update status for ${project.projectName}`}
                  onChange={(nextStatus) => onUpdateStatus(project.id, nextStatus)}
                />
              </dd>
            </div>
          </dl>

          <div className="border-t border-slate-800/80 pt-5">
            <h3 className="text-xs font-medium text-slate-400">
              Project Description
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
              {project.description || 'No project description provided.'}
            </p>
          </div>

          {/* Associated Project Tasks */}
          <div className="border-t border-slate-800/80 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-300">
                Project Tasks ({tasks.length})
              </h3>
              <button
                type="button"
                onClick={() => onCreateTaskForProject(project)}
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-400 hover:text-violet-300"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Task</span>
              </button>
            </div>

            {tasks.length === 0 ? (
              <p className="rounded-xl border border-slate-800/80 bg-[#070913]/60 px-4 py-3 text-xs text-slate-400">
                No tasks linked to this project yet.
              </p>
            ) : (
              <div className="space-y-2">
                {tasks.map((task) => {
                  const taskOverdue = isTaskOverdue(task);
                  return (
                    <div
                      key={task.id}
                      className="flex flex-col gap-2.5 rounded-xl border border-slate-800/80 bg-[#070913]/70 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            className="text-xs font-semibold text-slate-100 hover:text-violet-300 text-left"
                          >
                            {task.title}
                          </button>
                          <TaskPriorityLabel priority={task.priority} />
                        </div>
                        <div className="mt-1 font-mono text-[11px] tabular-nums">
                          <span className={taskOverdue ? 'text-rose-400 font-semibold' : 'text-slate-400'}>
                            Due: {formatCalendarDate(task.dueDate)}
                            {taskOverdue ? ' (Overdue)' : ''}
                          </span>
                        </div>
                      </div>

                      <TaskStatusSelector
                        value={task.status}
                        isSaving={Boolean(updatingTaskIds[task.id])}
                        ariaLabel={`Status for task ${task.title}`}
                        onChange={(nextStatus) => onUpdateTaskStatus(task.id, nextStatus)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-slate-800/80 pt-4 text-xs text-slate-500 tabular-nums">
            <span>Created: {formatInquiryDateTime(project.createdAt)}</span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>Updated: {formatInquiryDateTime(project.updatedAt)}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-800/80 bg-[#070913]/60 px-6 py-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(project);
            }}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-violet-500/35 bg-violet-600/15 px-3.5 text-xs font-medium text-violet-100 hover:bg-violet-600/25"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit Project</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-lg bg-slate-800 px-4 text-xs font-medium text-slate-100 hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
}
