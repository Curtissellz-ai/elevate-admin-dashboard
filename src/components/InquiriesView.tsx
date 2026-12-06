import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarPlus,
  Download,
  Eye,
  GitBranch,
  Inbox,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  LEAD_CATEGORIES,
  type LeadCategory,
  type LeadIntelligence,
  type LeadPriorityTier,
} from '../types/automation';
import type { Client } from '../types/client';
import type {
  Inquiry,
  InquiryStats,
  InquiryStatus,
  StatusFilter,
} from '../types/inquiry';
import type { Opportunity } from '../types/opportunity';
import { formatInquiryDate } from '../utils/formatters';
import { PaginationControls, usePagination } from './PaginationControls';
import { StatusSelector } from './StatusControl';

interface InquiriesViewProps {
  inquiries: Inquiry[];
  stats: InquiryStats;
  leadIntelMap: Map<string, LeadIntelligence>;
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (filter: StatusFilter) => void;
  updatingIds: Record<string, boolean>;
  linkedClientsByInquiryId: Map<string, Client>;
  opportunitiesByInquiryId: Map<string, Opportunity>;
  canExport: boolean;
  onExportCsv: (recordsToExport: Inquiry[]) => void;
  onUpdateStatus: (inquiryId: string, status: InquiryStatus) => Promise<void>;
  onRequestDelete: (inquiry: Inquiry) => void;
  onRequestConvertToClient: (inquiry: Inquiry) => void;
  onAddToPipeline: (inquiry: Inquiry) => void;
  onViewOpportunity: (opportunity: Opportunity) => void;
  onScheduleFollowUp: (inquiry: Inquiry) => void;
  onViewClient: (client: Client) => void;
  onSelectInquiry: (inquiry: Inquiry) => void;
  onRefresh: () => void;
}

const PRIORITY_TEXT_CLASS: Record<LeadPriorityTier, string> = {
  High: 'text-rose-400',
  Medium: 'text-amber-300',
  Low: 'text-slate-400',
};

export function InquiriesView({
  inquiries,
  stats,
  leadIntelMap,
  isLoading,
  error,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  updatingIds,
  linkedClientsByInquiryId,
  opportunitiesByInquiryId,
  canExport,
  onExportCsv,
  onUpdateStatus,
  onRequestDelete,
  onRequestConvertToClient,
  onAddToPipeline,
  onViewOpportunity,
  onScheduleFollowUp,
  onViewClient,
  onSelectInquiry,
  onRefresh,
}: InquiriesViewProps) {
  const [priorityFilter, setPriorityFilter] = useState<'All' | LeadPriorityTier>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | LeadCategory>('All');
  const [onlyUnanswered, setOnlyUnanswered] = useState(false);

  const filterTabs = useMemo<
    Array<{ value: StatusFilter; label: string; count: number }>
  >(
    () => [
      { value: 'All', label: 'All', count: stats.total },
      { value: 'Pending', label: 'Pending', count: stats.pending },
      { value: 'In Progress', label: 'In Progress', count: stats.inProgress },
      { value: 'Completed', label: 'Completed', count: stats.completed },
    ],
    [stats.total, stats.pending, stats.inProgress, stats.completed],
  );

  const intelligenceSummary = useMemo(() => {
    let highPriority = 0;
    let unanswered = 0;
    let converted = 0;
    for (const inq of inquiries) {
      const intel = leadIntelMap.get(inq.id);
      if (!intel) continue;
      if (intel.priority === 'High' && inq.status !== 'Completed') highPriority += 1;
      if (intel.isUnanswered) unanswered += 1;
      if (intel.isConverted) converted += 1;
    }
    return { highPriority, unanswered, converted };
  }, [inquiries, leadIntelMap]);

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      const matchesStatus =
        statusFilter === 'All' || item.status === statusFilter;
      if (!matchesStatus) return false;

      const intel = leadIntelMap.get(item.id);
      if (priorityFilter !== 'All' && intel?.priority !== priorityFilter) {
        return false;
      }
      if (categoryFilter !== 'All' && intel?.category !== categoryFilter) {
        return false;
      }
      if (onlyUnanswered && !intel?.isUnanswered) {
        return false;
      }

      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.business.toLowerCase().includes(q) ||
        (intel?.category.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    inquiries,
    leadIntelMap,
    searchQuery,
    statusFilter,
    priorityFilter,
    categoryFilter,
    onlyUnanswered,
  ]);

  const {
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems: paginatedInquiries,
    setPage,
  } = usePagination(filteredInquiries, [
    searchQuery,
    statusFilter,
    priorityFilter,
    categoryFilter,
    onlyUnanswered,
  ]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== 'All' ||
    priorityFilter !== 'All' ||
    categoryFilter !== 'All' ||
    onlyUnanswered;

  const clearFilters = () => {
    onSearchChange('');
    onStatusFilterChange('All');
    setPriorityFilter('All');
    setCategoryFilter('All');
    setOnlyUnanswered(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Page Title & Export Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Intelligent Lead &amp; Inquiry Management
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Automatic rule-based lead scoring, category tagging, unanswered SLA detection, and conversion tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-400 tabular-nums">
            Showing{' '}
            <span className="font-mono font-medium text-slate-200">
              {filteredInquiries.length}
            </span>{' '}
            of{' '}
            <span className="font-mono font-medium text-slate-200">{stats.total}</span>{' '}
            inquiries
          </span>
          <button
            type="button"
            onClick={() => onExportCsv(filteredInquiries)}
            disabled={!canExport || isLoading || filteredInquiries.length === 0}
            title={
              filteredInquiries.length === 0
                ? 'No inquiries available to export'
                : `Export ${filteredInquiries.length} inquiry record${filteredInquiries.length === 1 ? '' : 's'} to CSV`
            }
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-600/15 px-3.5 text-xs font-semibold text-violet-100 transition-colors hover:border-violet-400/60 hover:bg-violet-600/25 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Lead Intelligence KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            setPriorityFilter(priorityFilter === 'High' ? 'All' : 'High');
          }}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            priorityFilter === 'High'
              ? 'border-rose-500/50 bg-rose-500/10'
              : 'border-slate-800/80 bg-[#0D1120] hover:border-slate-700'
          }`}
        >
          <div className="text-xs font-medium text-slate-400">
            Open High-Priority Leads
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-rose-400 tabular-nums">
            {intelligenceSummary.highPriority}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setOnlyUnanswered((prev) => !prev)}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            onlyUnanswered
              ? 'border-amber-500/50 bg-amber-500/10'
              : 'border-slate-800/80 bg-[#0D1120] hover:border-slate-700'
          }`}
        >
          <div className="text-xs font-medium text-slate-400">
            Unanswered Inquiries (SLA Alert)
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-amber-300 tabular-nums">
            {intelligenceSummary.unanswered}
          </div>
        </button>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Converted to Clients
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {intelligenceSummary.converted}
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, email, business, category..."
              aria-label="Search inquiries"
              className="h-10 w-full rounded-xl border border-slate-800 bg-[#0D1120] pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search query"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'All' | LeadCategory)
            }
            aria-label="Filter inquiries by lead category"
            className="h-10 rounded-xl border border-slate-800 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">All Categories</option>
            {LEAD_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as 'All' | LeadPriorityTier)
            }
            aria-label="Filter inquiries by rule priority"
            className="h-10 rounded-xl border border-slate-800 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">All Priorities</option>
            <option value="High">High Score Priority</option>
            <option value="Medium">Medium Score Priority</option>
            <option value="Low">Low Score Priority</option>
          </select>
        </div>

        {/* Segmented Status Filter */}
        <div
          role="tablist"
          aria-label="Filter inquiries by status"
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

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-white">Failed to sync inquiries</p>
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

      {/* Loading Indicator & Skeleton */}
      {isLoading ? (
        <div className="space-y-3">
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-400" aria-hidden="true" />
            <span>Retrieving client inquiries from Firestore...</span>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] divide-y divide-slate-800/70">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-2">
                  <div className="h-4 w-48 animate-pulse rounded bg-slate-800/80" />
                  <div className="h-3 w-72 animate-pulse rounded bg-slate-800/50" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-9 w-32 animate-pulse rounded-lg bg-slate-800/80" />
                  <div className="h-9 w-9 animate-pulse rounded-lg bg-slate-800/80" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : filteredInquiries.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-14 text-center">
          <Inbox className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            {hasActiveFilters
              ? 'No matching inquiries found'
              : 'No inquiries in Firestore'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            {hasActiveFilters
              ? 'Try adjusting your search query, category, priority, or status filter.'
              : 'When clients submit an inquiry on the ELEVATE website, it will appear here.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 inline-flex h-9 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/50 hover:text-white"
            >
              Clear Search &amp; Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Data Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0D1120]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                    <th className="px-5 py-3.5">Lead &amp; Business</th>
                    <th className="px-5 py-3.5">Category &amp; Score</th>
                    <th className="px-5 py-3.5">Suggested Next Action</th>
                    <th className="px-5 py-3.5">Submitted</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {paginatedInquiries.map((inquiry) => {
                    const isUpdating = Boolean(updatingIds[inquiry.id]);
                    const intel = leadIntelMap.get(inquiry.id);
                    const linkedClient = linkedClientsByInquiryId.get(inquiry.id);
                    const linkedOpp = opportunitiesByInquiryId.get(inquiry.id);

                    return (
                      <tr
                        key={inquiry.id}
                        className="align-top transition-colors hover:bg-slate-800/25"
                      >
                        <td className="px-5 py-4 min-w-[190px]">
                          <div className="font-medium text-slate-100">
                            {inquiry.name}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-400">
                            {inquiry.business !== '—' ? inquiry.business : 'Individual'}
                          </div>
                          {inquiry.email && (
                            <a
                              href={`mailto:${inquiry.email}`}
                              className="mt-0.5 block text-xs text-violet-300/90 hover:text-violet-300 truncate max-w-[210px]"
                            >
                              {inquiry.email}
                            </a>
                          )}
                        </td>

                        <td className="px-5 py-4 min-w-[175px]">
                          {intel ? (
                            <div className="space-y-1">
                              <div className="text-xs font-medium text-slate-200">
                                {intel.category}
                              </div>
                              <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                                <span className={PRIORITY_TEXT_CLASS[intel.priority]}>
                                  {intel.priority} ({intel.score}/100)
                                </span>
                              </div>
                              {intel.isUnanswered && (
                                <div className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                                  <AlertCircle className="h-3 w-3" aria-hidden="true" />
                                  <span>Unanswered {intel.hoursWaiting}h</span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-500">—</span>
                          )}
                        </td>

                        <td className="px-5 py-4 max-w-xs">
                          <p className="text-xs leading-relaxed text-slate-300 line-clamp-2">
                            {intel?.suggestedAction ||
                              inquiry.message ||
                              'No project description provided.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => onSelectInquiry(inquiry)}
                            className="mt-1 text-xs font-medium text-violet-400 hover:text-violet-300"
                          >
                            Inspect brief &amp; score
                          </button>
                        </td>

                        <td className="px-5 py-4 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {formatInquiryDate(inquiry.createdAt)}
                        </td>

                        <td className="px-5 py-4">
                          <StatusSelector
                            value={inquiry.status}
                            isSaving={isUpdating}
                            ariaLabel={`Status for ${inquiry.name}`}
                            onChange={(nextStatus) =>
                              onUpdateStatus(inquiry.id, nextStatus)
                            }
                          />
                        </td>

                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onScheduleFollowUp(inquiry)}
                              title="Schedule follow-up reminder"
                              aria-label={`Schedule follow-up for ${inquiry.name}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-violet-300"
                            >
                              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                            </button>

                            {linkedOpp ? (
                              <button
                                type="button"
                                onClick={() => onViewOpportunity(linkedOpp)}
                                title={`In Pipeline: ${linkedOpp.stage}`}
                                aria-label={`View pipeline opportunity for ${inquiry.name}`}
                                className="inline-flex h-9 items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 text-xs font-medium text-indigo-300 transition-colors hover:bg-indigo-500/20"
                              >
                                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Deal</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onAddToPipeline(inquiry)}
                                title="Create Sales Pipeline opportunity from inquiry"
                                aria-label={`Add ${inquiry.name} to sales pipeline`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-indigo-500/40 hover:text-indigo-300"
                              >
                                <GitBranch className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}

                            {linkedClient ? (
                              <button
                                type="button"
                                onClick={() => onViewClient(linkedClient)}
                                title={`Converted to client: ${linkedClient.fullName}`}
                                aria-label={`View converted client ${linkedClient.fullName}`}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
                              >
                                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Client</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onRequestConvertToClient(inquiry)}
                                title="Convert inquiry to client"
                                aria-label={`Convert ${inquiry.name} to client`}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-600/15 px-2.5 text-xs font-medium text-violet-200 transition-colors hover:border-violet-400/60 hover:bg-violet-600/25"
                              >
                                <UserPlus className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                                <span>Convert</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onSelectInquiry(inquiry)}
                              aria-label={`View details for ${inquiry.name}`}
                              title="View inquiry details"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 transition-colors hover:border-violet-500/40 hover:text-slate-100"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onRequestDelete(inquiry)}
                              aria-label={`Delete inquiry from ${inquiry.name}`}
                              title="Delete inquiry"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400"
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

          {/* Mobile & Small Tablet Responsive Cards */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {paginatedInquiries.map((inquiry) => {
              const isUpdating = Boolean(updatingIds[inquiry.id]);
              const intel = leadIntelMap.get(inquiry.id);
              const linkedClient = linkedClientsByInquiryId.get(inquiry.id);
              const linkedOpp = opportunitiesByInquiryId.get(inquiry.id);

              return (
                <article
                  key={inquiry.id}
                  className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-100 truncate">
                        {inquiry.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400 truncate">
                        {inquiry.business}
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatInquiryDate(inquiry.createdAt)}
                        </span>
                      </p>
                      {intel && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          <span className="text-slate-300 font-medium">
                            {intel.category}
                          </span>
                          <span
                            className={`font-mono tabular-nums ${
                              PRIORITY_TEXT_CLASS[intel.priority]
                            }`}
                          >
                            {intel.priority} ({intel.score}/100)
                          </span>
                          {intel.isUnanswered && (
                            <span className="text-amber-300 font-medium">
                              Unanswered {intel.hoursWaiting}h
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {intel && (
                    <p className="text-xs text-violet-200/90">
                      Next: {intel.suggestedAction}
                    </p>
                  )}

                  <p className="text-sm leading-relaxed text-slate-300 line-clamp-2">
                    {inquiry.message || 'No project description provided.'}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3.5">
                    <StatusSelector
                      value={inquiry.status}
                      isSaving={isUpdating}
                      ariaLabel={`Status for ${inquiry.name}`}
                      onChange={(nextStatus) =>
                        onUpdateStatus(inquiry.id, nextStatus)
                      }
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onScheduleFollowUp(inquiry)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-200"
                      >
                        <CalendarPlus className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                        <span>Follow-Up</span>
                      </button>

                      {linkedOpp ? (
                        <button
                          type="button"
                          onClick={() => onViewOpportunity(linkedOpp)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 text-xs font-medium text-indigo-300"
                        >
                          <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Deal</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAddToPipeline(inquiry)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-200"
                        >
                          <GitBranch className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
                          <span>Pipeline</span>
                        </button>
                      )}

                      {linkedClient ? (
                        <button
                          type="button"
                          onClick={() => onViewClient(linkedClient)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-300"
                        >
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Client</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onRequestConvertToClient(inquiry)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-600/15 px-3 text-xs font-medium text-violet-200"
                        >
                          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Convert</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectInquiry(inquiry)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-200 hover:border-violet-500/40"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Details</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRequestDelete(inquiry)}
                        aria-label={`Delete inquiry from ${inquiry.name}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400"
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
            itemLabel="inquiries"
            onPageChange={setPage}
          />
        </>
      )}
    </motion.div>
  );
}
