import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  MessageSquarePlus,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { ClientRetentionIntelligenceSummary } from '../services/retention';
import type { Client } from '../types/client';
import { formatCurrency, formatInquiryDate } from '../utils/formatters';
import { PaginationControls, usePagination } from './PaginationControls';

interface RetentionViewProps {
  retention: ClientRetentionIntelligenceSummary;
  onThresholdChange: (days: number) => void;
  onSelectClientProfile: (client: Client) => void;
  onScheduleFollowUpForClient: (client: Client) => void;
  onLogActivityForClient: (client: Client) => void;
}

export function RetentionView({
  retention,
  onThresholdChange,
  onSelectClientProfile,
  onScheduleFollowUpForClient,
  onLogActivityForClient,
}: RetentionViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<
    'All' | 'Returning' | 'First-Time' | 'Inactive'
  >('All');

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return retention.profiles.filter((prof) => {
      if (segmentFilter === 'Returning' && prof.classification !== 'Returning') {
        return false;
      }
      if (
        segmentFilter === 'First-Time' &&
        prof.classification !== 'First-Time'
      ) {
        return false;
      }
      if (segmentFilter === 'Inactive' && !prof.isInactive) {
        return false;
      }
      if (!q) return true;
      return (
        prof.client.fullName.toLowerCase().includes(q) ||
        prof.client.businessName.toLowerCase().includes(q) ||
        prof.client.email.toLowerCase().includes(q)
      );
    });
  }, [retention.profiles, searchQuery, segmentFilter]);

  const {
    paginatedItems: paginatedProfiles,
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    setPage,
  } = usePagination(filteredProfiles, [searchQuery, segmentFilter]);

  const inactiveProfiles = useMemo(
    () => retention.profiles.filter((p) => p.isInactive),
    [retention.profiles],
  );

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
            Client Retention Intelligence
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Repeat business rates, historical paid client value, and real inactivity detection across client records.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-3.5 py-2">
          <label
            htmlFor="retention-threshold-input"
            className="text-xs font-medium text-slate-400 whitespace-nowrap"
          >
            Inactivity threshold (days):
          </label>
          <input
            id="retention-threshold-input"
            type="number"
            min="1"
            max="365"
            value={retention.inactivityThresholdDays}
            onChange={(e) => {
              const num = Number(e.target.value);
              if (Number.isFinite(num) && num >= 1) {
                onThresholdChange(num);
              }
            }}
            className="h-7 w-16 rounded-lg border border-slate-800 bg-[#070913] px-2 font-mono text-xs text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Retention KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Total Clients</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-50 tabular-nums">
            {retention.totalClients}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Returning Clients
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {retention.returningClientsCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {retention.firstTimeClientsCount} first-time
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Repeat Business Rate
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-violet-300 tabular-nums">
            {retention.repeatBusinessRate}%
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Inactive Clients
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-amber-300 tabular-nums">
            {retention.inactiveClientsCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            &ge; {retention.inactivityThresholdDays}d since activity
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Avg. Client Paid Value
          </div>
          <div className="mt-1.5 font-mono text-lg font-bold text-slate-100 tabular-nums">
            {formatCurrency(retention.averageClientRevenue, 'UGX')}
          </div>
        </div>
      </div>

      {/* Inactive Clients Watchlist */}
      {inactiveProfiles.length > 0 && (
        <section
          aria-label="Inactive clients requiring follow-up"
          className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-amber-100">
              Inactive Clients Watchlist ({inactiveProfiles.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {inactiveProfiles.slice(0, 6).map((prof) => (
              <div
                key={prof.client.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-[#0D1120] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectClientProfile(prof.client)}
                    className="text-sm font-semibold text-slate-100 hover:text-violet-300 truncate block"
                  >
                    {prof.client.fullName}
                  </button>
                  <p className="mt-0.5 text-xs text-amber-300 font-mono tabular-nums">
                    {prof.daysSinceLastActivity} days since last activity (
                    {prof.lastActivitySource})
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {prof.suggestedAction}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onScheduleFollowUpForClient(prof.client)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-600/15 px-3 text-xs font-medium text-violet-100 hover:bg-violet-600/25"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Follow-Up</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLogActivityForClient(prof.client)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-200 hover:border-violet-500/40"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Log</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Search & Segment Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search client or business..."
            aria-label="Search retention profiles"
            className="h-10 w-full rounded-xl border border-slate-800 bg-[#0D1120] pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800/80 bg-[#0D1120] p-1">
          {(['All', 'Returning', 'First-Time', 'Inactive'] as const).map(
            (seg) => (
              <button
                key={seg}
                type="button"
                onClick={() => setSegmentFilter(seg)}
                className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                  segmentFilter === seg
                    ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                {seg}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Table */}
      {filteredProfiles.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-14 text-center">
          <Users className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            No matching client retention records
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            {retention.totalClients === 0
              ? 'Add clients or convert inquiries to begin tracking retention intelligence.'
              : 'Adjust your search query or segment filter.'}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0D1120]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                    <th className="px-5 py-3.5">Client</th>
                    <th className="px-5 py-3.5">Segment</th>
                    <th className="px-5 py-3.5">Engagement Summary</th>
                    <th className="px-5 py-3.5 text-right">Paid Revenue</th>
                    <th className="px-5 py-3.5">Last Activity</th>
                    <th className="px-5 py-3.5">Suggested Next Step</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {paginatedProfiles.map((prof) => (
                  <tr
                    key={prof.client.id}
                    className="align-top hover:bg-slate-800/25"
                  >
                    <td className="px-5 py-4 min-w-[170px]">
                      <button
                        type="button"
                        onClick={() => onSelectClientProfile(prof.client)}
                        className="text-left font-semibold text-slate-100 hover:text-violet-300"
                      >
                        {prof.client.fullName}
                      </button>
                      {prof.client.businessName && (
                        <div className="mt-0.5 text-slate-400">
                          {prof.client.businessName}
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          prof.classification === 'Returning'
                            ? 'text-emerald-400'
                            : 'text-slate-300'
                        }`}
                      >
                        {prof.classification}
                      </span>
                      {prof.isInactive && (
                        <div className="mt-0.5 font-mono text-[11px] text-amber-300">
                          Inactive ({prof.daysSinceLastActivity}d)
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-4 text-slate-300">
                      {prof.engagementSummary}
                    </td>

                    <td className="px-5 py-4 text-right font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                      <div>{formatCurrency(prof.paidRevenue, 'UGX')}</div>
                      {prof.outstandingBalance > 0 && (
                        <div className="mt-0.5 text-[11px] font-normal text-amber-300">
                          {formatCurrency(prof.outstandingBalance, 'UGX')} due
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="font-mono text-slate-200 tabular-nums">
                        {formatInquiryDate(prof.lastActivityDate)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {prof.lastActivitySource}
                      </div>
                    </td>

                    <td className="px-5 py-4 max-w-xs text-slate-300 leading-relaxed">
                      {prof.suggestedAction}
                    </td>

                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onScheduleFollowUpForClient(prof.client)}
                          title="Schedule follow-up"
                          aria-label={`Schedule follow-up for ${prof.client.fullName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-violet-300 hover:border-violet-500/40"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onLogActivityForClient(prof.client)}
                          title="Log activity"
                          aria-label={`Log activity for ${prof.client.fullName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-300 hover:border-violet-500/40"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectClientProfile(prof.client)}
                          title="Open client profile"
                          aria-label={`Open profile for ${prof.client.fullName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-300 hover:border-violet-500/40"
                        >
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            itemLabel="clients"
            onPageChange={setPage}
          />
        </>
      )}
    </motion.div>
  );
}
