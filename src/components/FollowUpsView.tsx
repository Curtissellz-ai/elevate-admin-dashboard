import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  User,
  Inbox,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  formatTime24ToDisplay,
  isFollowUpDueToday,
  isFollowUpOverdue,
  isFollowUpUpcoming,
} from '../services/followUps';
import type { FollowUpFilterTab, FollowUpItem } from '../types/automation';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';
import { TASK_PRIORITIES, type TaskPriorityFilter } from '../types/task';
import { formatCalendarDate } from '../utils/formatters';
import { FollowUpCalendar } from './FollowUpCalendar';
import { PaginationControls, usePagination } from './PaginationControls';
import { TaskPriorityLabel } from './TaskStatusControl';

interface FollowUpsViewProps {
  followUps: FollowUpItem[];
  clients: Client[];
  inquiries: Inquiry[];
  isLoading: boolean;
  error: string | null;
  updatingIds: Record<string, boolean>;
  onCreateFollowUp: (defaultDate?: string | null) => void;
  onEditFollowUp: (item: FollowUpItem) => void;
  onCompleteFollowUp: (item: FollowUpItem) => Promise<void>;
  onReopenFollowUp: (item: FollowUpItem) => Promise<void>;
  onDeleteFollowUp: (item: FollowUpItem) => void;
  onSelectClient: (client: Client) => void;
  onSelectInquiry: (inquiry: Inquiry) => void;
  onRefresh: () => void;
}

export function FollowUpsView({
  followUps,
  clients,
  inquiries,
  isLoading,
  error,
  updatingIds,
  onCreateFollowUp,
  onEditFollowUp,
  onCompleteFollowUp,
  onReopenFollowUp,
  onDeleteFollowUp,
  onSelectClient,
  onSelectInquiry,
  onRefresh,
}: FollowUpsViewProps) {
  const [activeTab, setActiveTab] = useState<FollowUpFilterTab>('All');
  const [priorityFilter, setPriorityFilter] =
    useState<TaskPriorityFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<
    string | null
  >(null);

  const clientMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients],
  );
  const inquiryMap = useMemo(
    () => new Map(inquiries.map((i) => [i.id, i])),
    [inquiries],
  );

  const summary = useMemo(() => {
    let overdue = 0;
    let dueToday = 0;
    let upcoming = 0;
    let completed = 0;
    for (const f of followUps) {
      if (isFollowUpOverdue(f)) overdue += 1;
      if (isFollowUpDueToday(f)) dueToday += 1;
      if (isFollowUpUpcoming(f)) upcoming += 1;
      if (f.status === 'Completed') completed += 1;
    }
    return {
      total: followUps.length,
      overdue,
      dueToday,
      upcoming,
      completed,
    };
  }, [followUps]);

  const filterTabs = useMemo<
    Array<{
      value: FollowUpFilterTab;
      label: string;
      count: number;
    }>
  >(
    () => [
      { value: 'All', label: 'All', count: summary.total },
      { value: 'Overdue', label: 'Overdue', count: summary.overdue },
      { value: 'Due Today', label: 'Due Today', count: summary.dueToday },
      { value: 'Upcoming', label: 'Upcoming', count: summary.upcoming },
      { value: 'Completed', label: 'Completed', count: summary.completed },
    ],
    [summary],
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return followUps.filter((item) => {
      if (selectedCalendarDate && item.dueDate !== selectedCalendarDate) {
        return false;
      }
      if (activeTab === 'Overdue' && !isFollowUpOverdue(item)) return false;
      if (activeTab === 'Due Today' && !isFollowUpDueToday(item)) return false;
      if (activeTab === 'Upcoming' && !isFollowUpUpcoming(item)) return false;
      if (activeTab === 'Completed' && item.status !== 'Completed') {
        return false;
      }
      if (priorityFilter !== 'All' && item.priority !== priorityFilter) {
        return false;
      }
      if (!q) return true;
      const client = item.clientId ? clientMap.get(item.clientId) : null;
      const inquiry = item.inquiryId ? inquiryMap.get(item.inquiryId) : null;
      return (
        item.title.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        (client?.fullName.toLowerCase().includes(q) ?? false) ||
        (client?.businessName.toLowerCase().includes(q) ?? false) ||
        (inquiry?.name.toLowerCase().includes(q) ?? false) ||
        (inquiry?.business.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    followUps,
    selectedCalendarDate,
    activeTab,
    priorityFilter,
    searchQuery,
    clientMap,
    inquiryMap,
  ]);

  const {
    paginatedItems,
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    setPage,
  } = usePagination(filteredItems, [
    searchQuery,
    activeTab,
    priorityFilter,
    selectedCalendarDate,
  ]);

  const hasActiveFilters =
    Boolean(selectedCalendarDate) ||
    activeTab !== 'All' ||
    priorityFilter !== 'All' ||
    searchQuery.trim().length > 0;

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
            Smart Follow-Up Center
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Schedule inquiry and client reminders, spot overdue outreach, and track follow-up notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-400 tabular-nums">
            Showing{' '}
            <span className="font-mono font-medium text-slate-200">
              {filteredItems.length}
            </span>{' '}
            of{' '}
            <span className="font-mono font-medium text-slate-200">
              {followUps.length}
            </span>{' '}
            follow-ups
          </span>
          <button
            type="button"
            onClick={() => onCreateFollowUp(selectedCalendarDate)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Schedule Follow-Up</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('Overdue')}
          className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4 text-left transition-colors hover:border-rose-500/40"
        >
          <div className="text-xs font-medium text-slate-400">Overdue</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-rose-400 tabular-nums">
            {summary.overdue}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('Due Today')}
          className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4 text-left transition-colors hover:border-amber-500/40"
        >
          <div className="text-xs font-medium text-slate-400">Due Today</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-amber-300 tabular-nums">
            {summary.dueToday}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('Upcoming')}
          className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4 text-left transition-colors hover:border-violet-500/40"
        >
          <div className="text-xs font-medium text-slate-400">
            Upcoming Open
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-violet-300 tabular-nums">
            {summary.upcoming}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('Completed')}
          className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4 text-left transition-colors hover:border-emerald-500/40"
        >
          <div className="text-xs font-medium text-slate-400">Completed</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {summary.completed}
          </div>
        </button>
      </div>

      {/* Main Split Grid: Calendar + Agenda List */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <FollowUpCalendar
            followUps={followUps}
            selectedDate={selectedCalendarDate}
            onSelectDate={setSelectedCalendarDate}
          />
        </div>

        <div className="xl:col-span-7 space-y-4">
          {/* Search & Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search follow-up title, client, or inquiry..."
                aria-label="Search follow-ups"
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#0D1120] pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear follow-up search"
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as TaskPriorityFilter)
              }
              aria-label="Filter follow-ups by priority"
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
            aria-label="Filter follow-ups by timing"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800/80 bg-[#0D1120] p-1"
          >
            {filterTabs.map((tab) => {
              const active = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.value)}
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

          {selectedCalendarDate && (
            <div className="flex items-center justify-between rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2.5 text-xs text-violet-200">
              <span>
                Filtered to{' '}
                <strong className="font-mono">
                  {formatCalendarDate(selectedCalendarDate)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedCalendarDate(null)}
                className="font-medium text-violet-300 hover:text-white"
              >
                Show all dates
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                <div>
                  <p className="font-medium text-white">Failed to sync follow-ups</p>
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

          {isLoading ? (
            <div
              role="status"
              className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-400" aria-hidden="true" />
              <span>Loading follow-up schedule from Firestore...</span>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-12 text-center">
              <CalendarClock className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
              <h2 className="mt-3 text-base font-semibold text-slate-100">
                {hasActiveFilters
                  ? 'No follow-ups match these filters'
                  : 'No follow-up reminders scheduled yet'}
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
                {hasActiveFilters
                  ? 'Clear your active date or status filters to see all follow-ups.'
                  : 'Create reminders linked to inquiries or clients so no outreach slips through.'}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('All');
                    setPriorityFilter('All');
                    setSearchQuery('');
                    setSelectedCalendarDate(null);
                  }}
                  className="mt-5 inline-flex h-9 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-xs font-medium text-slate-200"
                >
                  Clear Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onCreateFollowUp(selectedCalendarDate)}
                  className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Schedule First Follow-Up</span>
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {paginatedItems.map((item) => {
                const overdue = isFollowUpOverdue(item);
                const dueToday = isFollowUpDueToday(item);
                const client = item.clientId ? clientMap.get(item.clientId) : null;
                const inquiry = item.inquiryId
                  ? inquiryMap.get(item.inquiryId)
                  : null;
                const isBusy = Boolean(updatingIds[item.id]);
                const timeDisplay = formatTime24ToDisplay(item.dueTime);

                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      overdue
                        ? 'border-rose-500/45 bg-[#120D18]'
                        : dueToday
                          ? 'border-amber-500/35 bg-[#0D1120]'
                          : 'border-slate-800/80 bg-[#0D1120]'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            className={`text-sm font-semibold ${
                              item.status === 'Completed'
                                ? 'line-through text-slate-500'
                                : 'text-slate-100'
                            }`}
                          >
                            {item.title}
                          </h3>
                          <TaskPriorityLabel priority={item.priority} />
                          {overdue && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400">
                              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              Overdue
                            </span>
                          )}
                          {!overdue && dueToday && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              Due Today
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                          <span className="font-mono tabular-nums text-slate-300">
                            {formatCalendarDate(item.dueDate)}
                            {timeDisplay ? ` · ${timeDisplay}` : ''}
                          </span>

                          {client && (
                            <button
                              type="button"
                              onClick={() => onSelectClient(client)}
                              className="inline-flex items-center gap-1 text-violet-300 hover:underline"
                            >
                              <User className="h-3 w-3" aria-hidden="true" />
                              <span>{client.fullName}</span>
                            </button>
                          )}

                          {inquiry && (
                            <button
                              type="button"
                              onClick={() => onSelectInquiry(inquiry)}
                              className="inline-flex items-center gap-1 text-indigo-300 hover:underline"
                            >
                              <Inbox className="h-3 w-3" aria-hidden="true" />
                              <span>Inquiry: {inquiry.name}</span>
                            </button>
                          )}
                        </div>

                        {item.notes && (
                          <p className="text-xs leading-relaxed text-slate-300 whitespace-pre-wrap pt-1">
                            {item.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {item.status === 'Completed' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onReopenFollowUp(item)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070913] px-3 text-xs font-medium text-slate-300 hover:border-violet-500/40 hover:text-white disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                            )}
                            <span>Completed (Reopen)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onCompleteFollowUp(item)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                            )}
                            <span>Mark Complete</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onEditFollowUp(item)}
                          aria-label={`Edit follow-up ${item.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-white"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteFollowUp(item)}
                          aria-label={`Delete follow-up ${item.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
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
                itemLabel="follow-ups"
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
