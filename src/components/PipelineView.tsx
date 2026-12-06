import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Edit3,
  FilePlus2,
  GitBranch,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  computeOpenPipelineValue,
  filterOpportunitiesByDateWindow,
} from '../services/opportunities';
import type { Client } from '../types/client';
import {
  OPPORTUNITY_STAGES,
  type Opportunity,
  type OpportunityDateFilter,
  type OpportunityStage,
  type OpportunityStageFilter,
} from '../types/opportunity';
import type { ServiceItem } from '../types/service';
import type { TaskPriority, TaskPriorityFilter } from '../types/task';
import { formatCalendarDate, formatCompactCurrency, formatCurrency } from '../utils/formatters';

interface PipelineViewProps {
  opportunities: Opportunity[];
  clients: Client[];
  services: ServiceItem[];
  isLoading: boolean;
  error: string | null;
  updatingIds: Record<string, boolean>;
  onCreateOpportunity: () => void;
  onEditOpportunity: (opp: Opportunity) => void;
  onChangeStage: (
    opp: Opportunity,
    nextStage: OpportunityStage,
    lostReason?: string,
  ) => Promise<void>;
  onDeleteOpportunity: (opp: Opportunity) => void;
  onCreateQuotationFromOpp: (opp: Opportunity) => void;
  onSelectClientProfile: (client: Client) => void;
  onRefresh: () => void;
}

const STAGE_ACCENT: Record<OpportunityStage, string> = {
  'New Lead': 'border-t-slate-500',
  Contacted: 'border-t-sky-500',
  Qualified: 'border-t-indigo-500',
  'Proposal Sent': 'border-t-violet-500',
  Negotiation: 'border-t-amber-500',
  Won: 'border-t-emerald-500',
  Lost: 'border-t-rose-500',
};

const PRIORITY_TEXT: Record<TaskPriority, string> = {
  High: 'text-rose-400',
  Medium: 'text-amber-300',
  Low: 'text-slate-400',
};

export function PipelineView({
  opportunities,
  clients,
  services,
  isLoading,
  error,
  updatingIds,
  onCreateOpportunity,
  onEditOpportunity,
  onChangeStage,
  onDeleteOpportunity,
  onCreateQuotationFromOpp,
  onSelectClientProfile,
  onRefresh,
}: PipelineViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<OpportunityStageFilter>('All');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriorityFilter>('All');
  const [dateFilter, setDateFilter] = useState<OpportunityDateFilter>('All');
  const [draggedOppId, setDraggedOppId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<OpportunityStage | null>(null);

  // Lost reason capture modal state when dragging/switching to Lost
  const [lostPromptOpp, setLostPromptOpp] = useState<Opportunity | null>(null);
  const [lostReasonInput, setLostReasonInput] = useState('');

  const clientMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients],
  );
  const serviceMap = useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services],
  );

  const filteredOpportunities = useMemo(() => {
    const windowFiltered = filterOpportunitiesByDateWindow(
      opportunities,
      dateFilter,
    );
    const q = searchQuery.trim().toLowerCase();

    return windowFiltered.filter((opp) => {
      if (stageFilter !== 'All' && opp.stage !== stageFilter) return false;
      if (priorityFilter !== 'All' && opp.priority !== priorityFilter) {
        return false;
      }
      if (!q) return true;
      const client = opp.clientId ? clientMap.get(opp.clientId) : null;
      return (
        opp.title.toLowerCase().includes(q) ||
        (client?.fullName.toLowerCase().includes(q) ?? false) ||
        (client?.businessName.toLowerCase().includes(q) ?? false) ||
        opp.sourceChannel.toLowerCase().includes(q)
      );
    });
  }, [
    opportunities,
    dateFilter,
    searchQuery,
    stageFilter,
    priorityFilter,
    clientMap,
  ]);

  const summary = useMemo(() => {
    const openValue = computeOpenPipelineValue(opportunities);
    const openCount = opportunities.filter(
      (o) => o.stage !== 'Won' && o.stage !== 'Lost',
    ).length;
    const wonValue = opportunities
      .filter((o) => o.stage === 'Won')
      .reduce((s, o) => s + o.value, 0);
    const closedTotal = opportunities.filter(
      (o) => o.stage === 'Won' || o.stage === 'Lost',
    ).length;
    const wonCount = opportunities.filter((o) => o.stage === 'Won').length;
    const winRate =
      closedTotal > 0 ? Math.round((wonCount / closedTotal) * 1000) / 10 : 0;

    return {
      openValue,
      openCount,
      wonValue,
      wonCount,
      winRate,
    };
  }, [opportunities]);

  const visibleStages = useMemo(
    () =>
      stageFilter === 'All'
        ? OPPORTUNITY_STAGES
        : OPPORTUNITY_STAGES.filter((s) => s === stageFilter),
    [stageFilter],
  );

  const requestStageTransition = async (
    opp: Opportunity,
    nextStage: OpportunityStage,
  ) => {
    if (opp.stage === nextStage) return;
    if (nextStage === 'Lost' && !opp.lostReason.trim()) {
      setLostPromptOpp(opp);
      setLostReasonInput('');
      return;
    }
    await onChangeStage(opp, nextStage);
  };

  const handleConfirmLost = async () => {
    if (!lostPromptOpp) return;
    const target = lostPromptOpp;
    const reason = lostReasonInput.trim();
    setLostPromptOpp(null);
    setLostReasonInput('');
    await onChangeStage(target, 'Lost', reason);
  };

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
            Sales Pipeline
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Drag and drop opportunities across stages, track deal value, and convert proposals into quotations.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateOpportunity}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Opportunity</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Open Pipeline Value
          </div>
          <div className="mt-1.5 font-mono text-xl font-bold text-violet-300 tabular-nums">
            {formatCurrency(summary.openValue, 'UGX')}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {summary.openCount} active deal{summary.openCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Closed Won Value</div>
          <div className="mt-1.5 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {formatCurrency(summary.wonValue, 'UGX')}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {summary.wonCount} won deal{summary.wonCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Closed Win Rate</div>
          <div className="mt-1.5 font-mono text-xl font-bold text-slate-50 tabular-nums">
            {summary.winRate}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Won vs closed opportunities
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Filtered Opportunities
          </div>
          <div className="mt-1.5 font-mono text-xl font-bold text-slate-100 tabular-nums">
            {filteredOpportunities.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            of {opportunities.length} total records
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search deal, client, channel..."
              aria-label="Search opportunities"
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

          <select
            value={stageFilter}
            onChange={(e) =>
              setStageFilter(e.target.value as OpportunityStageFilter)
            }
            aria-label="Filter by stage"
            className="h-10 rounded-xl border border-slate-800 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">All 7 Stages</option>
            {OPPORTUNITY_STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as TaskPriorityFilter)
            }
            aria-label="Filter by priority"
            className="h-10 rounded-xl border border-slate-800 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          <select
            value={dateFilter}
            onChange={(e) =>
              setDateFilter(e.target.value as OpportunityDateFilter)
            }
            aria-label="Filter by expected closing date"
            className="h-10 rounded-xl border border-slate-800 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">All Closing Dates</option>
            <option value="This Month">Closing This Month</option>
            <option value="Next 30 Days">Next 30 Days</option>
            <option value="Overdue">Past Expected Close</option>
          </select>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-white">Pipeline sync notice</p>
              <p className="mt-0.5 text-xs text-amber-200/85">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 text-xs font-medium text-amber-100 hover:bg-amber-500/20 shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200">
          <Loader2 className="h-4 w-4 animate-spin text-violet-400" aria-hidden="true" />
          <span>Loading sales pipeline from Firestore...</span>
        </div>
      ) : opportunities.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-14 text-center">
          <GitBranch className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            No sales opportunities recorded yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            Create an opportunity manually or convert an incoming inquiry from the Inquiries page to start tracking your deals.
          </p>
          <button
            type="button"
            onClick={onCreateOpportunity}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add First Opportunity</span>
          </button>
        </div>
      ) : (
        /* Horizontal Kanban Board */
        <div className="overflow-x-auto pb-3">
          <div className="flex min-w-max gap-4">
            {visibleStages.map((stage) => {
              const stageItems = filteredOpportunities.filter(
                (o) => o.stage === stage,
              );
              const stageTotal = stageItems.reduce((s, o) => s + o.value, 0);
              const isDropTarget = dragOverStage === stage;

              return (
                <section
                  key={stage}
                  aria-label={`${stage} stage column`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverStage !== stage) setDragOverStage(stage);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === stage) setDragOverStage(null);
                  }}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setDragOverStage(null);
                    const oppId =
                      e.dataTransfer.getData('text/plain') || draggedOppId;
                    setDraggedOppId(null);
                    if (!oppId) return;
                    const dragged = opportunities.find((o) => o.id === oppId);
                    if (dragged && dragged.stage !== stage) {
                      await requestStageTransition(dragged, stage);
                    }
                  }}
                  className={`flex w-76 shrink-0 flex-col rounded-2xl border border-t-2 bg-[#0D1120] ${
                    STAGE_ACCENT[stage]
                  } ${
                    isDropTarget
                      ? 'border-violet-500/70 bg-violet-950/15'
                      : 'border-slate-800/80'
                  }`}
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3.5">
                    <div>
                      <h2 className="text-xs font-bold uppercase tracking-wide text-slate-200">
                        {stage}
                      </h2>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatCompactCurrency(stageTotal, 'UGX')}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                      {stageItems.length}
                    </span>
                  </div>

                  {/* Cards */}
                  <div className="flex-1 space-y-3 p-3 min-h-[180px]">
                    {stageItems.length === 0 ? (
                      <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-800/80 text-[11px] text-slate-600">
                        Drop opportunity here
                      </div>
                    ) : (
                      stageItems.map((opp) => {
                        const client = opp.clientId
                          ? clientMap.get(opp.clientId)
                          : null;
                        const service = opp.serviceId
                          ? serviceMap.get(opp.serviceId)
                          : null;
                        const isUpdating = Boolean(updatingIds[opp.id]);

                        return (
                          <article
                            key={opp.id}
                            draggable={!isUpdating}
                            onDragStart={(e) => {
                              setDraggedOppId(opp.id);
                              e.dataTransfer.setData('text/plain', opp.id);
                            }}
                            onDragEnd={() => {
                              setDraggedOppId(null);
                              setDragOverStage(null);
                            }}
                            className="cursor-grab active:cursor-grabbing rounded-xl border border-slate-800 bg-[#070913] p-3.5 space-y-2.5 transition-colors hover:border-violet-500/40"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-semibold text-slate-100 leading-snug line-clamp-2">
                                {opp.title}
                              </h3>
                              <span
                                className={`font-mono text-[10px] font-semibold uppercase shrink-0 ${
                                  PRIORITY_TEXT[opp.priority]
                                }`}
                              >
                                {opp.priority}
                              </span>
                            </div>

                            <div className="font-mono text-sm font-bold text-violet-300 tabular-nums">
                              {formatCurrency(opp.value, opp.currency)}
                            </div>

                            <div className="space-y-1 text-[11px] text-slate-400">
                              {client && (
                                <button
                                  type="button"
                                  onClick={() => onSelectClientProfile(client)}
                                  className="flex items-center gap-1.5 text-slate-300 hover:text-violet-300 truncate max-w-full"
                                >
                                  <User className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
                                  <span className="truncate">{client.fullName}</span>
                                </button>
                              )}
                              {service && (
                                <div className="text-slate-400 truncate">
                                  Service: {service.name}
                                </div>
                              )}
                              {opp.expectedCloseDate && (
                                <div className="flex items-center gap-1.5 font-mono tabular-nums">
                                  <Calendar className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
                                  <span>Close: {formatCalendarDate(opp.expectedCloseDate)}</span>
                                </div>
                              )}
                              {opp.stage === 'Lost' && opp.lostReason && (
                                <div className="text-rose-300/90 line-clamp-2">
                                  Reason: {opp.lostReason}
                                </div>
                              )}
                              {opp.stageHistory.length > 0 && (
                                <div
                                  className="flex items-center gap-1 text-[10px] text-slate-500"
                                  title={opp.stageHistory
                                    .map((h) => `${h.stage} (${h.changedAt.slice(0, 10)})`)
                                    .join(' → ')}
                                >
                                  <History className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span className="truncate">
                                    {opp.stageHistory.length} stage change
                                    {opp.stageHistory.length === 1 ? '' : 's'}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Accessible stage dropdown + quick actions */}
                            <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                              <select
                                value={opp.stage}
                                disabled={isUpdating}
                                aria-label={`Stage for ${opp.title}`}
                                onChange={(e) =>
                                  requestStageTransition(
                                    opp,
                                    e.target.value as OpportunityStage,
                                  )
                                }
                                className="h-8 flex-1 rounded-lg border border-slate-800 bg-[#0D1120] px-2 text-[11px] font-medium text-slate-200 focus:border-violet-500 focus:outline-none disabled:opacity-50"
                              >
                                {OPPORTUNITY_STAGES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>

                              <div className="flex items-center gap-1">
                                {opp.clientId && (
                                  <button
                                    type="button"
                                    onClick={() => onCreateQuotationFromOpp(opp)}
                                    title="Create quotation for this opportunity"
                                    aria-label={`Create quotation for ${opp.title}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#0D1120] text-violet-300 hover:border-violet-500/40 hover:text-white"
                                  >
                                    <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onEditOpportunity(opp)}
                                  title="Edit opportunity"
                                  aria-label={`Edit ${opp.title}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#0D1120] text-slate-400 hover:border-violet-500/40 hover:text-white"
                                >
                                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteOpportunity(opp)}
                                  title="Delete opportunity"
                                  aria-label={`Delete ${opp.title}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#0D1120] text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* Lost Reason Modal */}
      {lostPromptOpp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lost-reason-title"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setLostPromptOpp(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-800 bg-[#0D1120] p-6 shadow-2xl space-y-4">
            <h3 id="lost-reason-title" className="text-base font-bold text-slate-50">
              Mark Opportunity as Lost
            </h3>
            <p className="text-xs text-slate-400">
              Record why &ldquo;{lostPromptOpp.title}&rdquo; was lost for win/loss tracking (optional).
            </p>
            <input
              type="text"
              value={lostReasonInput}
              onChange={(e) => setLostReasonInput(e.target.value)}
              placeholder="e.g. Budget constraints, deferred timeline..."
              className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setLostPromptOpp(null)}
                className="h-9 rounded-xl border border-slate-800 px-4 text-xs font-medium text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmLost}
                className="h-9 rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Move to Lost
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
