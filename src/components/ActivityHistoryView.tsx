import { useMemo } from 'react';
import {
  AlertTriangle,
  History,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  ACTIVITY_TYPES,
  type ActivityType,
  type ActivityTypeFilter,
  type ClientActivity,
} from '../types/activity';
import type { Client } from '../types/client';
import type { Project } from '../types/project';
import { formatCalendarDate } from '../utils/formatters';
import { PaginationControls, usePagination } from './PaginationControls';

interface ActivityHistoryViewProps {
  activities: ClientActivity[];
  clients: Client[];
  projects: Project[];
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  typeFilter: ActivityTypeFilter;
  onTypeFilterChange: (filter: ActivityTypeFilter) => void;
  clientFilterId: string;
  onClientFilterChange: (clientId: string) => void;
  onLogActivity: () => void;
  onDeleteActivity: (activity: ClientActivity) => void;
  onSelectClientProfile: (client: Client) => void;
  onSelectProject: (project: Project) => void;
  onRefresh: () => void;
}

const ACTIVITY_TYPE_STYLES: Record<ActivityType, string> = {
  Meeting: 'border-violet-500/35 bg-violet-500/15 text-violet-300',
  'Phone Call': 'border-indigo-500/35 bg-indigo-500/10 text-indigo-300',
  'Email Follow-up': 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  'General Update': 'border-slate-700 bg-slate-800/70 text-slate-300',
};

export function ActivityTypeBadge({ type }: { type: ActivityType }) {
  const Icon =
    type === 'Meeting'
      ? Users
      : type === 'Phone Call'
        ? Phone
        : type === 'Email Follow-up'
          ? Mail
          : MessageSquare;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${ACTIVITY_TYPE_STYLES[type]}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{type}</span>
    </span>
  );
}

export function ActivityHistoryView({
  activities,
  clients,
  projects,
  isLoading,
  error,
  searchQuery,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  clientFilterId,
  onClientFilterChange,
  onLogActivity,
  onDeleteActivity,
  onSelectClientProfile,
  onSelectProject,
  onRefresh,
}: ActivityHistoryViewProps) {
  const clientMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients],
  );
  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const typeTabs = useMemo<
    Array<{
      value: ActivityTypeFilter;
      label: string;
      count: number;
    }>
  >(() => {
    const counts = new Map<ActivityType, number>();
    for (const act of activities) {
      counts.set(act.activityType, (counts.get(act.activityType) ?? 0) + 1);
    }
    return [
      { value: 'All', label: 'All', count: activities.length },
      ...ACTIVITY_TYPES.map((t) => ({
        value: t as ActivityTypeFilter,
        label: t,
        count: counts.get(t) ?? 0,
      })),
    ];
  }, [activities]);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activities.filter((act) => {
      if (typeFilter !== 'All' && act.activityType !== typeFilter) return false;
      if (clientFilterId && act.clientId !== clientFilterId) return false;
      if (!q) return true;
      const client = clientMap.get(act.clientId);
      const project = act.projectId ? projectMap.get(act.projectId) : undefined;
      return (
        act.description.toLowerCase().includes(q) ||
        act.activityType.toLowerCase().includes(q) ||
        (client?.fullName.toLowerCase().includes(q) ?? false) ||
        (client?.businessName.toLowerCase().includes(q) ?? false) ||
        (project?.projectName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [activities, typeFilter, clientFilterId, searchQuery, clientMap, projectMap]);

  const {
    paginatedItems: paginatedActivities,
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    setPage,
  } = usePagination(filteredActivities, [
    searchQuery,
    typeFilter,
    clientFilterId,
  ]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    typeFilter !== 'All' ||
    clientFilterId.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Client Activity History
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Internal communication log of meetings, phone calls, follow-ups, and client updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-400 tabular-nums">
            Showing{' '}
            <span className="font-mono font-medium text-slate-200">
              {filteredActivities.length}
            </span>{' '}
            of{' '}
            <span className="font-mono font-medium text-slate-200">
              {activities.length}
            </span>{' '}
            entries
          </span>
          <button
            type="button"
            onClick={onLogActivity}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Activity</span>
          </button>
        </div>
      </div>

      {/* Filters */}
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
              placeholder="Search notes, client, or project..."
              aria-label="Search client activity history"
              className="h-10 w-full rounded-xl border border-slate-800 bg-[#0D1120] pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear activity search"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            value={clientFilterId}
            onChange={(e) => onClientFilterChange(e.target.value)}
            aria-label="Filter activity by client"
            className="h-10 rounded-xl border border-slate-800 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
          >
            <option value="">All Clients</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.fullName}
              </option>
            ))}
          </select>
        </div>

        <div
          role="tablist"
          aria-label="Filter activity by interaction type"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800/80 bg-[#0D1120] p-1"
        >
          {typeTabs.map((tab) => {
            const active = typeFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTypeFilterChange(tab.value)}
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

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-white">Failed to sync activity history</p>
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

      {/* Content */}
      {isLoading ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-400" aria-hidden="true" />
          <span>Retrieving client activity history from Firestore...</span>
        </div>
      ) : filteredActivities.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-14 text-center">
          <History className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            {hasActiveFilters
              ? 'No matching activity records'
              : 'No client interactions logged yet'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            {hasActiveFilters
              ? 'Try clearing your search query or filters.'
              : 'Log meetings, phone calls, and follow-up updates to maintain a complete client timeline.'}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onTypeFilterChange('All');
                onClientFilterChange('');
              }}
              className="mt-5 inline-flex h-9 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-xs font-medium text-slate-200"
            >
              Clear Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onLogActivity}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log First Activity</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] divide-y divide-slate-800/70">
            {paginatedActivities.map((activity) => {
            const client = clientMap.get(activity.clientId) ?? null;
            const project = activity.projectId
              ? projectMap.get(activity.projectId) ?? null
              : null;
            return (
              <article
                key={activity.id}
                className="flex flex-col gap-3 px-6 py-5 transition-colors hover:bg-slate-800/20 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <ActivityTypeBadge type={activity.activityType} />
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {formatCalendarDate(activity.activityDate)}
                    </span>
                    {client && (
                      <>
                        <span className="text-slate-700" aria-hidden="true">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectClientProfile(client)}
                          className="text-xs font-semibold text-violet-300 hover:underline"
                        >
                          {client.fullName}
                        </button>
                      </>
                    )}
                    {project && (
                      <>
                        <span className="text-slate-700" aria-hidden="true">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectProject(project)}
                          className="text-xs text-slate-300 hover:text-violet-300"
                        >
                          {project.projectName}
                        </button>
                      </>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200 max-w-3xl">
                    {activity.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteActivity(activity)}
                  aria-label="Delete activity entry"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center self-end rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-rose-500/40 hover:text-rose-400 sm:self-start"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </article>
            );
          })}
          </div>
          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            itemLabel="activities"
            onPageChange={setPage}
          />
        </>
      )}
    </motion.div>
  );
}
