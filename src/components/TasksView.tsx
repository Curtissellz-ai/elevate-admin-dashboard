import { useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckSquare,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { stripFollowUpMeta } from '../services/followUps';
import { isTaskOverdue, isTaskUpcoming } from '../services/tasks';
import type { Client } from '../types/client';
import type { Project } from '../types/project';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskItem,
  type TaskPriorityFilter,
  type TaskStatus,
  type TaskStatusFilter,
} from '../types/task';
import { formatCalendarDate } from '../utils/formatters';
import { PaginationControls, usePagination } from './PaginationControls';
import { TaskPriorityLabel, TaskStatusSelector } from './TaskStatusControl';

interface TasksViewProps {
  tasks: TaskItem[];
  clients: Client[];
  projects: Project[];
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: TaskStatusFilter;
  onStatusFilterChange: (filter: TaskStatusFilter) => void;
  priorityFilter: TaskPriorityFilter;
  onPriorityFilterChange: (filter: TaskPriorityFilter) => void;
  updatingIds: Record<string, boolean>;
  onCreateTask: () => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (task: TaskItem) => void;
  onUpdateStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  onSelectClientProfile: (client: Client) => void;
  onSelectProject: (project: Project) => void;
  onRefresh: () => void;
}

export function TasksView({
  tasks,
  clients,
  projects,
  isLoading,
  error,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  priorityFilter,
  onPriorityFilterChange,
  updatingIds,
  onCreateTask,
  onEditTask,
  onDeleteTask,
  onUpdateStatus,
  onSelectClientProfile,
  onSelectProject,
  onRefresh,
}: TasksViewProps) {
  const clientMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients],
  );
  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const summary = useMemo(() => {
    let overdueCount = 0;
    let upcomingCount = 0;
    let toDoCount = 0;
    let inProgressCount = 0;
    let completedCount = 0;

    for (const t of tasks) {
      if (isTaskOverdue(t)) overdueCount += 1;
      if (isTaskUpcoming(t, 7)) upcomingCount += 1;
      if (t.status === 'To Do') toDoCount += 1;
      else if (t.status === 'In Progress') inProgressCount += 1;
      else if (t.status === 'Completed') completedCount += 1;
    }

    return {
      total: tasks.length,
      toDoCount,
      inProgressCount,
      completedCount,
      overdueCount,
      upcomingCount,
    };
  }, [tasks]);

  const upcomingDeadlines = useMemo(() => {
    const list: TaskItem[] = [];
    for (const t of tasks) {
      if (isTaskOverdue(t) || isTaskUpcoming(t, 7)) {
        list.push(t);
        if (list.length >= 5) break;
      }
    }
    return list;
  }, [tasks]);

  const statusTabs = useMemo<
    Array<{
      value: TaskStatusFilter;
      label: string;
      count: number;
    }>
  >(() => {
    const countMap = new Map<TaskStatus, number>();
    for (const t of tasks) {
      countMap.set(t.status, (countMap.get(t.status) ?? 0) + 1);
    }
    return [
      { value: 'All', label: 'All', count: tasks.length },
      ...TASK_STATUSES.map((s) => ({
        value: s as TaskStatusFilter,
        label: s,
        count: countMap.get(s) ?? 0,
      })),
    ];
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter !== 'All' && task.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && task.priority !== priorityFilter) return false;
      if (!q) return true;
      const client = task.clientId ? clientMap.get(task.clientId) : undefined;
      const project = task.projectId ? projectMap.get(task.projectId) : undefined;
      return (
        task.title.toLowerCase().includes(q) ||
        task.description.toLowerCase().includes(q) ||
        (client?.fullName.toLowerCase().includes(q) ?? false) ||
        (client?.businessName.toLowerCase().includes(q) ?? false) ||
        (project?.projectName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [tasks, statusFilter, priorityFilter, searchQuery, clientMap, projectMap]);

  const {
    paginatedItems: paginatedTasks,
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    setPage,
  } = usePagination(filteredTasks, [searchQuery, statusFilter, priorityFilter]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== 'All' ||
    priorityFilter !== 'All';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Tasks &amp; Deadlines
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track team deliverables, client follow-ups, and upcoming due dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-400 tabular-nums">
            Showing{' '}
            <span className="font-mono font-medium text-slate-200">
              {filteredTasks.length}
            </span>{' '}
            of{' '}
            <span className="font-mono font-medium text-slate-200">
              {tasks.length}
            </span>{' '}
            tasks
          </span>
          <button
            type="button"
            onClick={onCreateTask}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">To Do</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-amber-300 tabular-nums">
            {summary.toDoCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">In Progress</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-violet-300 tabular-nums">
            {summary.inProgressCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Overdue Tasks</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-rose-400 tabular-nums">
            {summary.overdueCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Due Within 7 Days
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-indigo-300 tabular-nums">
            {summary.upcomingCount}
          </div>
        </div>
      </div>

      {/* Overdue & Upcoming Deadlines Strip */}
      {!isLoading && upcomingDeadlines.length > 0 && (
        <section
          aria-label="Overdue and upcoming deadlines"
          className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <CalendarClock className="h-4 w-4 text-violet-400" aria-hidden="true" />
            <span>Attention Needed &amp; Upcoming Deadlines</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {upcomingDeadlines.map((task) => {
              const overdue = isTaskOverdue(task);
              const client = task.clientId ? clientMap.get(task.clientId) : null;
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#070913] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="truncate text-left text-xs font-semibold text-slate-100 hover:text-violet-300 block max-w-full"
                    >
                      {task.title}
                    </button>
                    <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                      {client ? client.fullName : 'Internal task'}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-[11px] tabular-nums ${
                      overdue ? 'text-rose-400 font-semibold' : 'text-amber-300'
                    }`}
                  >
                    {overdue ? 'Overdue · ' : 'Due '}
                    {formatCalendarDate(task.dueDate)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
          <div className="relative w-full sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search task title, client, or project..."
              aria-label="Search tasks"
              className="h-10 w-full rounded-xl border border-slate-800 bg-[#0D1120] pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear task search"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            value={priorityFilter}
            onChange={(e) =>
              onPriorityFilterChange(e.target.value as TaskPriorityFilter)
            }
            aria-label="Filter tasks by priority"
            className="h-10 rounded-xl border border-slate-800 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
          >
            <option value="All">All Priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p} Priority
              </option>
            ))}
          </select>
        </div>

        <div
          role="tablist"
          aria-label="Filter tasks by status"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800/80 bg-[#0D1120] p-1"
        >
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onStatusFilterChange(tab.value)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-violet-100' : 'text-slate-500'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-white">Failed to sync tasks</p>
              <p className="mt-0.5 text-xs text-red-200/80">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-red-400/30 bg-red-500/10 px-3 text-xs font-medium text-red-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Loading / Empty / List */}
      {isLoading ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-400" aria-hidden="true" />
          <span>Retrieving tasks from Firestore...</span>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-14 text-center">
          <CheckSquare className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            {hasActiveFilters ? 'No matching tasks found' : 'No tasks scheduled yet'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            {hasActiveFilters
              ? 'Adjust your search query, priority, or status filter.'
              : 'Create a task to track project milestones and client follow-ups.'}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onStatusFilterChange('All');
                onPriorityFilterChange('All');
              }}
              className="mt-5 inline-flex h-9 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-xs font-medium text-slate-200"
            >
              Clear Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onCreateTask}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Create First Task</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0D1120]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                    <th className="px-5 py-3.5">Task</th>
                    <th className="px-5 py-3.5">Client &amp; Project</th>
                    <th className="px-5 py-3.5">Priority</th>
                    <th className="px-5 py-3.5">Due Date</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {paginatedTasks.map((task) => {
                    const client = task.clientId ? clientMap.get(task.clientId) ?? null : null;
                    const project = task.projectId ? projectMap.get(task.projectId) ?? null : null;
                    const overdue = isTaskOverdue(task);
                    const upcoming = !overdue && isTaskUpcoming(task, 7);
                    return (
                      <tr key={task.id} className="hover:bg-slate-800/25">
                        <td className="px-5 py-4 max-w-sm">
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            className="font-semibold text-slate-100 hover:text-violet-300 text-left"
                          >
                            {task.title}
                          </button>
                          {stripFollowUpMeta(task.description) && (
                            <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">
                              {stripFollowUpMeta(task.description)}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          {client ? (
                            <button
                              type="button"
                              onClick={() => onSelectClientProfile(client)}
                              className="text-xs font-medium text-violet-300 hover:underline text-left block"
                            >
                              {client.fullName}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500">Internal</span>
                          )}
                          {project && (
                            <button
                              type="button"
                              onClick={() => onSelectProject(project)}
                              className="mt-0.5 text-xs text-slate-400 hover:text-slate-200 text-left block"
                            >
                              {project.projectName}
                            </button>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <TaskPriorityLabel priority={task.priority} />
                        </td>

                        <td className="px-5 py-4 font-mono text-xs tabular-nums whitespace-nowrap">
                          <span
                            className={
                              overdue
                                ? 'text-rose-400 font-semibold'
                                : upcoming
                                  ? 'text-amber-300'
                                  : 'text-slate-300'
                            }
                          >
                            {formatCalendarDate(task.dueDate)}
                          </span>
                          {overdue && (
                            <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-sans text-rose-400 ml-1.5">
                              <AlertCircle className="h-3 w-3" aria-hidden="true" />
                              Overdue
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <TaskStatusSelector
                            value={task.status}
                            isSaving={Boolean(updatingIds[task.id])}
                            ariaLabel={`Status for task ${task.title}`}
                            onChange={(nextStatus) =>
                              onUpdateStatus(task.id, nextStatus)
                            }
                          />
                        </td>

                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onEditTask(task)}
                              aria-label={`Edit task ${task.title}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-white"
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTask(task)}
                              aria-label={`Delete task ${task.title}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile / Tablet Cards */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {paginatedTasks.map((task) => {
              const client = task.clientId ? clientMap.get(task.clientId) ?? null : null;
              const project = task.projectId ? projectMap.get(task.projectId) ?? null : null;
              const overdue = isTaskOverdue(task);
              return (
                <article
                  key={task.id}
                  className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-slate-100">
                        {task.title}
                      </h2>
                      <div className="mt-1 text-xs text-slate-400">
                        {client ? client.fullName : 'Internal'}
                        {project ? ` · ${project.projectName}` : ''}
                      </div>
                    </div>
                    <TaskPriorityLabel priority={task.priority} />
                  </div>

                  {stripFollowUpMeta(task.description) && (
                    <p className="text-xs text-slate-400 line-clamp-2">
                      {stripFollowUpMeta(task.description)}
                    </p>
                  )}

                  <div className="text-xs font-mono tabular-nums">
                    <span className={overdue ? 'text-rose-400 font-semibold' : 'text-slate-400'}>
                      Due: {formatCalendarDate(task.dueDate)}
                      {overdue ? ' (Overdue)' : ''}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800/80 pt-3">
                    <TaskStatusSelector
                      value={task.status}
                      isSaving={Boolean(updatingIds[task.id])}
                      ariaLabel={`Status for task ${task.title}`}
                      onChange={(nextStatus) => onUpdateStatus(task.id, nextStatus)}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-300"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task)}
                        aria-label={`Delete task ${task.title}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            itemLabel="tasks"
            onPageChange={setPage}
          />
        </>
      )}
    </motion.div>
  );
}
