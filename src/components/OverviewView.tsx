import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  FolderKanban,
  Inbox,
  Loader2,
  RefreshCw,
  Sliders,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { motion } from 'motion/react';
import type {
  AnalyticsDateFilter,
  AnalyticsDateRangePreset,
  BusinessAnalyticsSummary,
  GrowthMetric,
} from '../services/analytics';
import type { FollowUpItem, LeadIntelligence } from '../types/automation';
import type {
  DashboardView,
  Inquiry,
  InquiryStats,
  StatusFilter,
} from '../types/inquiry';
import type { InvoiceStatusFilter } from '../types/invoice';
import type { ProjectStats, ProjectStatusFilter } from '../types/project';
import { formatCurrency, formatInquiryDate } from '../utils/formatters';
import { AnalyticsCharts } from './AnalyticsCharts';
import { StatusLabel } from './StatusControl';

interface OverviewViewProps {
  inquiries: Inquiry[];
  stats: InquiryStats;
  clientsCount: number;
  projectStats: ProjectStats;
  analytics: BusinessAnalyticsSummary;
  dateFilter: AnalyticsDateFilter;
  onDateFilterChange: (nextFilter: AnalyticsDateFilter) => void;
  followUps: FollowUpItem[];
  leadIntelMap: Map<string, LeadIntelligence>;
  adminEmail: string | null;
  adminDisplayName: string | null;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOpenAutomationSettings: () => void;
  onNavigateToInquiries: (filter?: StatusFilter) => void;
  onNavigateToFollowUps: () => void;
  onNavigateToClients: () => void;
  onNavigateToProjects: (filter?: ProjectStatusFilter) => void;
  onNavigateToInvoices: (filter?: InvoiceStatusFilter) => void;
  onNavigateToTasks: () => void;
  onSelectInquiry: (inquiry: Inquiry) => void;
  onSwitchView: (view: DashboardView) => void;
}

const DATE_PRESETS: Array<{ value: AnalyticsDateRangePreset; label: string }> = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
  { value: 'ytd', label: 'YTD' },
  { value: 'all', label: 'All Time' },
  { value: 'custom', label: 'Custom' },
];

function formatGrowthDelta(metric: GrowthMetric): {
  text: string;
  toneClass: string;
} {
  if (metric.deltaPct === null) {
    if (metric.current > 0) {
      return { text: `+${metric.current} new`, toneClass: 'text-emerald-400' };
    }
    return { text: 'No prior baseline', toneClass: 'text-slate-500' };
  }
  if (metric.deltaPct > 0) {
    return { text: `+${metric.deltaPct}%`, toneClass: 'text-emerald-400' };
  }
  if (metric.deltaPct < 0) {
    return { text: `${metric.deltaPct}%`, toneClass: 'text-rose-400' };
  }
  return { text: '0%', toneClass: 'text-slate-400' };
}

export function OverviewView({
  inquiries,
  stats,
  clientsCount,
  projectStats,
  analytics,
  dateFilter,
  onDateFilterChange,
  leadIntelMap,
  adminEmail,
  adminDisplayName,
  isLoading,
  error,
  onRefresh,
  onOpenAutomationSettings,
  onNavigateToInquiries,
  onNavigateToFollowUps,
  onNavigateToClients,
  onNavigateToProjects,
  onNavigateToInvoices,
  onNavigateToTasks,
  onSelectInquiry,
}: OverviewViewProps) {
  const welcomeName =
    adminDisplayName?.trim() ||
    (adminEmail ? adminEmail.split('@')[0] : null) ||
    'Administrator';
  const recentInquiries = inquiries.slice(0, 5);

  const attentionInquiries = inquiries
    .filter((inq) => {
      const intel = leadIntelMap.get(inq.id);
      return intel && (intel.isUnanswered || (intel.priority === 'High' && inq.status === 'Pending'));
    })
    .slice(0, 4);

  const pct = (value: number) =>
    stats.total > 0 ? Math.round((value / stats.total) * 100) : 0;

  const inquiryGrowth = formatGrowthDelta(analytics.growth.inquiries);
  const clientGrowth = formatGrowthDelta(analytics.growth.clients);
  const paymentGrowth = formatGrowthDelta(analytics.growth.payments);

  const financialCards: Array<{
    label: string;
    displayValue: string;
    subtitle: string;
    onClick: () => void;
    icon: typeof FileText;
    accentClass: string;
    valueClass?: string;
  }> = [
    {
      label: 'Total Invoiced Amount',
      displayValue: formatCurrency(analytics.totalInvoicedAmount, 'UGX'),
      subtitle: `${analytics.totalInvoices} invoice${analytics.totalInvoices === 1 ? '' : 's'} (${analytics.rangeLabel})`,
      onClick: () => onNavigateToInvoices('All'),
      icon: FileText,
      accentClass: 'text-violet-400 bg-violet-500/10',
    },
    {
      label: 'Payments Received',
      displayValue: formatCurrency(analytics.totalRecordedPayments, 'UGX'),
      subtitle: `${paymentGrowth.text} · ${analytics.comparisonLabel}`,
      onClick: () => onNavigateToInvoices('Paid'),
      icon: Banknote,
      accentClass: 'text-emerald-400 bg-emerald-500/10',
      valueClass: 'text-emerald-400',
    },
    {
      label: 'Outstanding Balances',
      displayValue: formatCurrency(analytics.outstandingBalances, 'UGX'),
      subtitle: 'Remaining receivable balance',
      onClick: () => onNavigateToInvoices('Sent'),
      icon: Wallet,
      accentClass: 'text-indigo-400 bg-indigo-500/10',
      valueClass: 'text-violet-300',
    },
    {
      label: 'Overdue Invoices',
      displayValue: String(analytics.overdueInvoices),
      subtitle: 'Past due with open balance',
      onClick: () => onNavigateToInvoices('Overdue'),
      icon: AlertTriangle,
      accentClass: 'text-rose-400 bg-rose-500/10',
      valueClass: analytics.overdueInvoices > 0 ? 'text-rose-400' : 'text-slate-50',
    },
  ];

  const leadAndOpsCards: Array<{
    label: string;
    displayValue: string;
    subtitle: string;
    deltaText?: string;
    deltaClass?: string;
    onClick: () => void;
    icon: typeof Inbox;
    accentClass: string;
  }> = [
    {
      label: 'Total Inquiries',
      displayValue: String(analytics.totalInquiries),
      subtitle: `${analytics.newInquiriesInPeriod} in current window`,
      deltaText: inquiryGrowth.text,
      deltaClass: inquiryGrowth.toneClass,
      onClick: () => onNavigateToInquiries('All'),
      icon: Inbox,
      accentClass: 'text-violet-400 bg-violet-500/10',
    },
    {
      label: 'Converted Leads',
      displayValue: `${analytics.convertedLeads}`,
      subtitle: `${analytics.conversionRate}% conversion rate`,
      onClick: () => onNavigateToInquiries('All'),
      icon: UserCheck,
      accentClass: 'text-emerald-400 bg-emerald-500/10',
    },
    {
      label: 'Total Clients',
      displayValue: String(clientsCount),
      subtitle: `${analytics.newClientsInPeriod} added (${analytics.rangeLabel})`,
      deltaText: clientGrowth.text,
      deltaClass: clientGrowth.toneClass,
      onClick: onNavigateToClients,
      icon: Users,
      accentClass: 'text-indigo-400 bg-indigo-500/10',
    },
    {
      label: 'Active Projects',
      displayValue: String(projectStats.active),
      subtitle: `${projectStats.inProgress} active · ${projectStats.underReview} review`,
      onClick: () => onNavigateToProjects('In Progress'),
      icon: FolderKanban,
      accentClass: 'text-violet-400 bg-violet-500/10',
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-8"
    >
      {/* Administrator Welcome & Page Heading */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Welcome back, {welcomeName}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {adminEmail ? (
              <>
                Signed in as <span className="text-slate-200">{adminEmail}</span>
                <span className="mx-1.5 text-slate-600" aria-hidden="true">
                  ·
                </span>
              </>
            ) : null}
            Live operations, follow-ups, lead intelligence, and revenue analytics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAutomationSettings}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-3.5 text-xs font-medium text-slate-200 hover:border-violet-500/40 hover:text-white whitespace-nowrap shrink-0"
          >
            <Sliders className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
            <span>Automation Rules</span>
          </button>

          <button
            type="button"
            onClick={onNavigateToFollowUps}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-3.5 text-xs font-medium text-slate-200 hover:border-violet-500/40 hover:text-white whitespace-nowrap shrink-0"
          >
            <CalendarClock className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
            <span>Follow-Up Center</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateToInquiries('All')}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 transition-all hover:from-violet-500 hover:to-purple-500 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <span>Manage Inquiries</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Analytics Date Range Filter Bar */}
      <section
        aria-label="Analytics date range filter"
        className="flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-[#0D1120] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 mr-1">
            <TrendingUp className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
            <span>Analytics Period:</span>
          </span>
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#070913] p-1">
            {DATE_PRESETS.map((preset) => {
              const active = dateFilter.preset === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() =>
                    onDateFilterChange({ ...dateFilter, preset: preset.value })
                  }
                  className={`h-7 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {dateFilter.preset === 'custom' ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              aria-label="Analytics start date"
              value={dateFilter.customStart}
              onChange={(e) =>
                onDateFilterChange({
                  ...dateFilter,
                  customStart: e.target.value,
                })
              }
              className="h-8 rounded-lg border border-slate-800 bg-[#070913] px-2.5 font-mono text-xs text-slate-100"
            />
            <span className="text-slate-500">to</span>
            <input
              type="date"
              aria-label="Analytics end date"
              value={dateFilter.customEnd}
              onChange={(e) =>
                onDateFilterChange({
                  ...dateFilter,
                  customEnd: e.target.value,
                })
              }
              className="h-8 rounded-lg border border-slate-800 bg-[#070913] px-2.5 font-mono text-xs text-slate-100"
            />
          </div>
        ) : (
          <span className="text-xs text-slate-400">
            Growth comparison: <span className="text-slate-300">{analytics.comparisonLabel}</span>
          </span>
        )}
      </section>

      {/* Polished Loading Indicator */}
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-400" aria-hidden="true" />
          <span>Retrieving live workspace metrics from Firestore...</span>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-white">Unable to load workspace records</p>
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

      {/* Lead Conversion & Growth KPIs */}
      <section aria-label="Lead conversion and growth metrics">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200">
            Growth, Leads &amp; Delivery ({analytics.rangeLabel})
          </h2>
          <button
            type="button"
            onClick={() => onNavigateToProjects('All')}
            className="text-xs font-medium text-violet-400 hover:text-violet-300"
          >
            View all projects
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {leadAndOpsCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={card.onClick}
                className="group flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5 text-left transition-colors hover:border-violet-500/40 hover:bg-[#11162B] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-400 group-hover:text-slate-300">
                    {card.label}
                  </span>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.accentClass}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-4">
                  {isLoading ? (
                    <div className="h-9 w-16 animate-pulse rounded-lg bg-slate-800/80" />
                  ) : (
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-3xl font-semibold tracking-tight text-slate-50 tabular-nums">
                        {card.displayValue}
                      </span>
                      {card.deltaText && (
                        <span
                          className={`font-mono text-xs font-medium tabular-nums ${card.deltaClass}`}
                        >
                          {card.deltaText}
                        </span>
                      )}
                    </div>
                  )}
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    {isLoading ? 'Syncing...' : card.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Financial & Billing Operations KPIs */}
      <section aria-label="Financial and billing metrics">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200">
            Billing &amp; Collections
          </h2>
          <button
            type="button"
            onClick={() => onNavigateToInvoices('All')}
            className="text-xs font-medium text-violet-400 hover:text-violet-300"
          >
            Open invoices
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {financialCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={card.onClick}
                className="group flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5 text-left transition-colors hover:border-violet-500/40 hover:bg-[#11162B] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-400 group-hover:text-slate-300">
                    {card.label}
                  </span>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.accentClass}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-4">
                  {isLoading ? (
                    <div className="h-8 w-28 animate-pulse rounded-lg bg-slate-800/80" />
                  ) : (
                    <div
                      className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                        card.valueClass ?? 'text-slate-50'
                      }`}
                    >
                      {card.displayValue}
                    </div>
                  )}
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    {isLoading ? 'Syncing...' : card.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Follow-Up & Priority Attention Strip */}
      <section
        aria-label="Follow-ups and intelligent lead queue"
        className="grid grid-cols-1 gap-6 lg:grid-cols-2"
      >
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Follow-Up &amp; Task Health
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Automated outreach reminders and scheduled task deadlines
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToFollowUps}
              className="text-xs font-medium text-violet-400 hover:text-violet-300"
            >
              Open center
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={onNavigateToFollowUps}
              className="rounded-xl border border-slate-800 bg-[#070913] p-3.5 text-left hover:border-rose-500/40"
            >
              <div className="text-[11px] text-slate-400">Overdue Follow-Ups</div>
              <div className="mt-1 font-mono text-xl font-semibold text-rose-400 tabular-nums">
                {analytics.overdueFollowUps}
              </div>
            </button>
            <button
              type="button"
              onClick={onNavigateToFollowUps}
              className="rounded-xl border border-slate-800 bg-[#070913] p-3.5 text-left hover:border-amber-500/40"
            >
              <div className="text-[11px] text-slate-400">Due Today</div>
              <div className="mt-1 font-mono text-xl font-semibold text-amber-300 tabular-nums">
                {analytics.dueTodayFollowUps}
              </div>
            </button>
            <button
              type="button"
              onClick={onNavigateToTasks}
              className="rounded-xl border border-slate-800 bg-[#070913] p-3.5 text-left hover:border-rose-500/40"
            >
              <div className="text-[11px] text-slate-400">Overdue Tasks</div>
              <div className="mt-1 font-mono text-xl font-semibold text-rose-400 tabular-nums">
                {analytics.overdueTasks}
              </div>
            </button>
          </div>

          <div className="flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs text-slate-400">
            <span>
              Unanswered leads:{' '}
              <strong className="font-mono text-amber-300">
                {analytics.unansweredInquiries}
              </strong>{' '}
              · High-priority leads:{' '}
              <strong className="font-mono text-rose-400">
                {analytics.highPriorityInquiries}
              </strong>
            </span>
            <button
              type="button"
              onClick={onOpenAutomationSettings}
              className="text-violet-300 hover:underline"
            >
              Configure rules
            </button>
          </div>
        </div>

        {/* High-Priority & Unanswered Queue */}
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Priority &amp; Unanswered Lead Queue
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Inquiries flagged by SLA waiting time or high rule score
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToInquiries('Pending')}
              className="text-xs font-medium text-violet-400 hover:text-violet-300"
            >
              Review pending
            </button>
          </div>

          {attentionInquiries.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-800/80 bg-[#070913] px-4 py-5 text-xs text-slate-400">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>No unanswered or high-priority pending inquiries waiting right now.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {attentionInquiries.map((inq) => {
                const intel = leadIntelMap.get(inq.id);
                return (
                  <button
                    key={inq.id}
                    type="button"
                    onClick={() => onSelectInquiry(inq)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#070913] px-4 py-2.5 text-left transition-colors hover:border-violet-500/40"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {inq.name}
                        {inq.business && inq.business !== '—'
                          ? ` — ${inq.business}`
                          : ''}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                        {intel?.category} · {intel?.suggestedAction}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                      <div
                        className={
                          intel?.isUnanswered
                            ? 'text-amber-300 font-semibold'
                            : 'text-rose-400 font-semibold'
                        }
                      >
                        {intel?.isUnanswered ? (
                          <span className="inline-flex items-center gap-1">
                            <AlertCircle className="h-3 w-3" aria-hidden="true" />
                            {intel.hoursWaiting}h wait
                          </span>
                        ) : (
                          `Score ${intel?.score ?? 0}`
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Live Revenue, Payments, Category Performance & Distribution Charts */}
      <AnalyticsCharts analytics={analytics} isLoading={isLoading} />

      {/* Workflow Distribution */}
      <section
        aria-label="Workflow distribution"
        className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Pipeline Distribution
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Current share of inquiries across workflow stages ({pct(stats.completed)}% completed overall)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              Pending: <strong className="font-mono text-amber-400">{stats.pending}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-700">
              ·
            </span>
            <span>
              In Progress:{' '}
              <strong className="font-mono text-violet-300">{stats.inProgress}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-700">
              ·
            </span>
            <span>
              Completed:{' '}
              <strong className="font-mono text-emerald-400">{stats.completed}</strong>
            </span>
          </div>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-900">
          {!isLoading && stats.total > 0 && (
            <div className="flex h-full w-full">
              {stats.pending > 0 && (
                <div
                  style={{ width: `${(stats.pending / stats.total) * 100}%` }}
                  className="bg-amber-500 transition-all duration-300"
                  title={`Pending: ${stats.pending}`}
                />
              )}
              {stats.inProgress > 0 && (
                <div
                  style={{ width: `${(stats.inProgress / stats.total) * 100}%` }}
                  className="bg-violet-500 transition-all duration-300"
                  title={`In Progress: ${stats.inProgress}`}
                />
              )}
              {stats.completed > 0 && (
                <div
                  style={{ width: `${(stats.completed / stats.total) * 100}%` }}
                  className="bg-emerald-500 transition-all duration-300"
                  title={`Completed: ${stats.completed}`}
                />
              )}
            </div>
          )}
        </div>
      </section>

      {/* Recent Inquiries */}
      <section
        aria-label="Recent inquiries"
        className="rounded-2xl border border-slate-800/80 bg-[#0D1120] overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Recent Inquiries</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Latest submissions received in the inquiries collection
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateToInquiries('All')}
            className="text-xs font-medium text-violet-400 hover:text-violet-300 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded px-2 py-1"
          >
            View all
          </button>
        </div>

        {isLoading ? (
          <div className="divide-y divide-slate-800/70">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="flex items-center justify-between px-6 py-4">
                <div className="space-y-2">
                  <div className="h-4 w-44 animate-pulse rounded bg-slate-800/80" />
                  <div className="h-3 w-64 animate-pulse rounded bg-slate-800/50" />
                </div>
                <div className="h-4 w-20 animate-pulse rounded bg-slate-800/80" />
              </div>
            ))}
          </div>
        ) : recentInquiries.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Inbox className="mx-auto h-8 w-8 text-slate-600" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-medium text-slate-200">
              No inquiries recorded yet
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Client submissions from the ELEVATE website will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3">Category &amp; Score</th>
                  <th className="px-6 py-3">Submitted</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {recentInquiries.map((inquiry) => {
                  const intel = leadIntelMap.get(inquiry.id);
                  return (
                    <tr
                      key={inquiry.id}
                      className="transition-colors hover:bg-slate-800/30"
                    >
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-100">{inquiry.name}</div>
                        <div className="text-xs text-slate-400">
                          {inquiry.business !== '—'
                            ? inquiry.business
                            : inquiry.email || '—'}
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-300">
                        {intel ? (
                          <div>
                            <div>{intel.category}</div>
                            <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {intel.priority} ({intel.score}/100)
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        {formatInquiryDate(inquiry.createdAt)}
                      </td>
                      <td className="px-6 py-3.5">
                        <StatusLabel status={inquiry.status} />
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectInquiry(inquiry)}
                          className="rounded-lg border border-slate-800 bg-[#070913] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-violet-500/40 hover:text-white whitespace-nowrap"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </motion.div>
  );
}
