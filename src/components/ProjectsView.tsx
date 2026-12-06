import { useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Edit3,
  Eye,
  FolderKanban,
  FolderPlus,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { Client } from '../types/client';
import type {
  Project,
  ProjectStats,
  ProjectStatus,
  ProjectStatusFilter,
} from '../types/project';
import { formatCalendarDate, isProjectOverdue } from '../utils/formatters';
import { PaginationControls, usePagination } from './PaginationControls';
import { ProjectStatusSelector } from './ProjectStatusControl';

interface ProjectsViewProps {
  projects: Project[];
  clients: Client[];
  stats: ProjectStats;
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: ProjectStatusFilter;
  onStatusFilterChange: (filter: ProjectStatusFilter) => void;
  updatingIds: Record<string, boolean>;
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onSelectProject: (project: Project) => void;
  onUpdateStatus: (projectId: string, status: ProjectStatus) => Promise<void>;
  onSelectClientProfile: (client: Client) => void;
  onRefresh: () => void;
}

export function ProjectsView({
  projects,
  clients,
  stats,
  isLoading,
  error,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  updatingIds,
  onCreateProject,
  onEditProject,
  onSelectProject,
  onUpdateStatus,
  onSelectClientProfile,
  onRefresh,
}: ProjectsViewProps) {
  const clientMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients],
  );

  const filterTabs = useMemo<
    Array<{ value: ProjectStatusFilter; label: string; count: number }>
  >(
    () => [
      { value: 'All', label: 'All', count: stats.total },
      { value: 'Pending', label: 'Pending', count: stats.pending },
      { value: 'In Progress', label: 'In Progress', count: stats.inProgress },
      { value: 'Under Review', label: 'Under Review', count: stats.underReview },
      { value: 'Completed', label: 'Completed', count: stats.completed },
    ],
    [
      stats.total,
      stats.pending,
      stats.inProgress,
      stats.underReview,
      stats.completed,
    ],
  );

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesStatus =
        statusFilter === 'All' || project.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      const client = clientMap.get(project.clientId);
      return (
        project.projectName.toLowerCase().includes(q) ||
        project.serviceType.toLowerCase().includes(q) ||
        project.description.toLowerCase().includes(q) ||
        (client?.fullName.toLowerCase().includes(q) ?? false) ||
        (client?.businessName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [projects, searchQuery, statusFilter, clientMap]);

  const {
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems: paginatedProjects,
    setPage,
  } = usePagination(filteredProjects, [searchQuery, statusFilter]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== 'All';

  const clearFilters = () => {
    onSearchChange('');
    onStatusFilterChange('All');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Page Title & Create Project Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track deliverables, assign work to clients, and manage project milestones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-400 tabular-nums">
            Showing{' '}
            <span className="font-mono font-medium text-slate-200">
              {filteredProjects.length}
            </span>{' '}
            of{' '}
            <span className="font-mono font-medium text-slate-200">
              {stats.total}
            </span>{' '}
            projects
          </span>
          <button
            type="button"
            onClick={onCreateProject}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 transition-all hover:from-violet-500 hover:to-purple-500 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {/* Search & Status Filter Bar */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="relative w-full xl:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search projects, services, or clients..."
            aria-label="Search projects by project name, service type, description, or client"
            className="h-10 w-full rounded-xl border border-slate-800 bg-[#0D1120] pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear project search"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filter projects by status"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800/80 bg-[#0D1120] p-1"
        >
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onStatusFilterChange(tab.value)}
                className={`inline-flex h-8 items-center gap-2 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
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

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-white">Failed to sync projects</p>
              <p className="mt-0.5 text-xs text-red-200/80">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-red-400/30 bg-red-500/10 px-3 text-xs font-medium text-red-100 hover:bg-red-500/20 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Loading State */}
      {isLoading ? (
        <div className="space-y-3">
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-400" aria-hidden="true" />
            <span>Retrieving client projects from Firestore...</span>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] divide-y divide-slate-800/70">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="flex items-center justify-between px-6 py-4"
              >
                <div className="space-y-2">
                  <div className="h-4 w-48 animate-pulse rounded bg-slate-800/80" />
                  <div className="h-3 w-72 animate-pulse rounded bg-slate-800/50" />
                </div>
                <div className="h-9 w-32 animate-pulse rounded-lg bg-slate-800/80" />
              </div>
            ))}
          </div>
        </div>
      ) : filteredProjects.length === 0 ? (
        /* Empty State */
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-14 text-center">
          <FolderKanban className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            {hasActiveFilters ? 'No matching projects found' : 'No projects created yet'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            {hasActiveFilters
              ? 'Try adjusting your search query or switching the status filter.'
              : 'Create a project and assign it to a client from your directory.'}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 inline-flex h-9 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-xs font-medium text-slate-200 hover:border-violet-500/50"
            >
              Clear Search & Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onCreateProject}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white hover:from-violet-500 hover:to-purple-500"
            >
              <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Create First Project</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0D1120]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                    <th className="px-5 py-3.5">Project</th>
                    <th className="px-5 py-3.5">Client</th>
                    <th className="px-5 py-3.5">Service Type</th>
                    <th className="px-5 py-3.5">Due Date</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {paginatedProjects.map((project) => {
                    const client = clientMap.get(project.clientId) ?? null;
                    const overdue = isProjectOverdue(project.dueDate, project.status);
                    const isUpdating = Boolean(updatingIds[project.id]);
                    return (
                      <tr
                        key={project.id}
                        className="align-top transition-colors hover:bg-slate-800/25"
                      >
                        <td className="px-5 py-4 max-w-xs">
                          <button
                            type="button"
                            onClick={() => onSelectProject(project)}
                            className="font-semibold text-slate-100 hover:text-violet-300 text-left"
                          >
                            {project.projectName}
                          </button>
                          {project.description && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-slate-400">
                              {project.description}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4 min-w-[160px]">
                          {client ? (
                            <button
                              type="button"
                              onClick={() => onSelectClientProfile(client)}
                              className="text-left group"
                            >
                              <div className="font-medium text-slate-200 group-hover:text-violet-300">
                                {client.fullName}
                              </div>
                              {client.businessName && (
                                <div className="text-xs text-slate-500">
                                  {client.businessName}
                                </div>
                              )}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500">Unassigned</span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-xs text-slate-300">
                          {project.serviceType}
                        </td>

                        <td className="px-5 py-4 font-mono text-xs tabular-nums whitespace-nowrap">
                          <span className={overdue ? 'text-rose-400 font-medium' : 'text-slate-300'}>
                            {formatCalendarDate(project.dueDate)}
                          </span>
                          {overdue && (
                            <div className="mt-0.5 inline-flex items-center gap-1 font-sans text-[11px] text-rose-400">
                              <AlertCircle className="h-3 w-3" aria-hidden="true" />
                              <span>Overdue</span>
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <ProjectStatusSelector
                            value={project.status}
                            isSaving={isUpdating}
                            ariaLabel={`Status for ${project.projectName}`}
                            onChange={(nextStatus) =>
                              onUpdateStatus(project.id, nextStatus)
                            }
                          />
                        </td>

                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectProject(project)}
                              aria-label={`View details for ${project.projectName}`}
                              title="View project details"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-white"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProject(project)}
                              aria-label={`Edit ${project.projectName}`}
                              title="Edit project"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-white"
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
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

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {paginatedProjects.map((project) => {
              const client = clientMap.get(project.clientId) ?? null;
              const overdue = isProjectOverdue(project.dueDate, project.status);
              const isUpdating = Boolean(updatingIds[project.id]);
              return (
                <article
                  key={project.id}
                  className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5 space-y-3.5"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectProject(project)}
                      className="text-base font-semibold text-slate-100 hover:text-violet-300 text-left"
                    >
                      {project.projectName}
                    </button>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {client
                        ? client.businessName
                          ? `${client.fullName} · ${client.businessName}`
                          : client.fullName
                        : 'Unassigned'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {project.serviceType}
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className={overdue ? 'text-rose-400 font-medium' : ''}>
                        Due: {formatCalendarDate(project.dueDate)}
                      </span>
                    </p>
                  </div>

                  {project.description && (
                    <p className="text-xs leading-relaxed text-slate-300 line-clamp-2">
                      {project.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800/80 pt-3">
                    <ProjectStatusSelector
                      value={project.status}
                      isSaving={isUpdating}
                      ariaLabel={`Status for ${project.projectName}`}
                      onChange={(nextStatus) =>
                        onUpdateStatus(project.id, nextStatus)
                      }
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditProject(project)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-300"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectProject(project)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-200"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Details</span>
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
            itemLabel="projects"
            onPageChange={setPage}
          />
        </>
      )}
    </motion.div>
  );
}
