import type {
  BusinessAnalyticsSummary,
  MonthlyBucket,
} from '../services/analytics';
import type { InvoiceStatus } from '../types/invoice';
import type { ProjectStatus } from '../types/project';
import { formatCompactCurrency, formatCurrency } from '../utils/formatters';

interface AnalyticsChartsProps {
  analytics: BusinessAnalyticsSummary;
  isLoading: boolean;
}

const INVOICE_BAR_COLORS: Record<InvoiceStatus, string> = {
  Draft: 'bg-slate-500',
  Sent: 'bg-indigo-500',
  'Partially Paid': 'bg-amber-500',
  Paid: 'bg-emerald-500',
  Overdue: 'bg-rose-500',
  Cancelled: 'bg-slate-700',
};

const PROJECT_BAR_COLORS: Record<ProjectStatus, string> = {
  Pending: 'bg-amber-500',
  'In Progress': 'bg-violet-500',
  'Under Review': 'bg-indigo-500',
  Completed: 'bg-emerald-500',
};

function MonthlyBarPanel({
  title,
  subtitle,
  buckets,
  barGradientClass,
  totalLabel,
  isLoading,
}: {
  title: string;
  subtitle: string;
  buckets: MonthlyBucket[];
  barGradientClass: string;
  totalLabel: string;
  isLoading: boolean;
}) {
  const maxVal = Math.max(...buckets.map((b) => b.amount), 0);

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
        </div>
        <div className="font-mono text-xs font-semibold text-slate-200 tabular-nums">
          {totalLabel}
        </div>
      </div>

      {isLoading ? (
        <div className="mt-6 grid h-44 grid-cols-6 items-end gap-3">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-t-lg bg-slate-800/70"
            />
          ))}
        </div>
      ) : maxVal === 0 ? (
        <div className="mt-6 flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-800/80 bg-[#070913]/50 px-4 text-center text-xs text-slate-500">
          No recorded values in this selected range.
        </div>
      ) : (
        <div className="mt-6 grid h-44 grid-cols-6 items-end gap-2.5 sm:gap-4">
          {buckets.map((bucket) => {
            const pct =
              maxVal > 0
                ? Math.max(6, Math.round((bucket.amount / maxVal) * 100))
                : 0;
            const heightPct = bucket.amount > 0 ? pct : 3;
            return (
              <div
                key={bucket.monthKey}
                className="flex h-full flex-col items-center justify-end gap-2"
              >
                <span className="font-mono text-[10px] text-slate-400 tabular-nums truncate max-w-full">
                  {bucket.amount > 0
                    ? formatCompactCurrency(bucket.amount, 'UGX')
                    : '0'}
                </span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    style={{ height: `${heightPct}%` }}
                    title={`${bucket.label}: ${formatCurrency(bucket.amount, 'UGX')}`}
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      bucket.amount > 0 ? barGradientClass : 'bg-slate-800/60'
                    }`}
                  />
                </div>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                  {bucket.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AnalyticsCharts({
  analytics,
  isLoading,
}: AnalyticsChartsProps) {
  const totalInvoicesForDist = analytics.totalInvoices;
  const totalProjectsForDist = analytics.totalProjects;
  const totalCategorizedInquiries = analytics.categoryPerformance.reduce(
    (sum, r) => sum + r.total,
    0,
  );

  return (
    <section aria-label="Business analytics charts" className="space-y-6">
      {/* Monthly Revenue & Collections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <MonthlyBarPanel
          title="Monthly Invoiced Amounts"
          subtitle={`Active invoices (${analytics.rangeLabel})`}
          buckets={analytics.monthlyInvoiced}
          barGradientClass="bg-gradient-to-t from-violet-700 to-purple-400"
          totalLabel={formatCurrency(analytics.totalInvoicedAmount, 'UGX')}
          isLoading={isLoading}
        />

        <MonthlyBarPanel
          title="Monthly Recorded Payments"
          subtitle={`Payment collections (${analytics.rangeLabel})`}
          buckets={analytics.monthlyPayments}
          barGradientClass="bg-gradient-to-t from-emerald-700 to-emerald-400"
          totalLabel={formatCurrency(analytics.totalRecordedPayments, 'UGX')}
          isLoading={isLoading}
        />
      </div>

      {/* Category Performance + Invoice/Project Distributions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Inquiry Category Performance */}
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Inquiry Category Performance
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Lead volume &amp; conversion by rule category ({totalCategorizedInquiries} total)
            </p>
          </div>

          <div className="mt-5 space-y-3.5">
            {analytics.categoryPerformance.map((row) => {
              const sharePct =
                totalCategorizedInquiries > 0
                  ? Math.round((row.total / totalCategorizedInquiries) * 100)
                  : 0;
              return (
                <div key={row.category} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="text-slate-200 font-medium truncate">
                      {row.category}
                    </span>
                    <span className="font-mono text-slate-400 shrink-0">
                      {row.total} · {row.converted} conv ({row.conversionRate}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      style={{ width: `${sharePct}%` }}
                      className="h-full bg-violet-500 transition-all duration-300"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Invoice Status Distribution */}
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Invoice Status Distribution
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Breakdown across {totalInvoicesForDist} invoices ({analytics.rangeLabel})
            </p>
          </div>

          <div className="mt-5 space-y-3">
            {analytics.invoiceDistribution.map((slice) => {
              const pct =
                totalInvoicesForDist > 0
                  ? Math.round((slice.count / totalInvoicesForDist) * 100)
                  : 0;
              return (
                <div key={slice.status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-300 font-medium">
                      {slice.status}
                    </span>
                    <span className="font-mono text-slate-400">
                      {slice.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full transition-all duration-300 ${INVOICE_BAR_COLORS[slice.status]}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Project Status Distribution */}
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Project Status Distribution
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Breakdown across all {totalProjectsForDist} projects
            </p>
          </div>

          <div className="mt-5 space-y-3.5">
            {analytics.projectDistribution.map((slice) => {
              const pct =
                totalProjectsForDist > 0
                  ? Math.round((slice.count / totalProjectsForDist) * 100)
                  : 0;
              return (
                <div key={slice.status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-300 font-medium">
                      {slice.status}
                    </span>
                    <span className="font-mono text-slate-400">
                      {slice.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full transition-all duration-300 ${PROJECT_BAR_COLORS[slice.status]}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
