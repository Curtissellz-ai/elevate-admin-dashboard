import {
  AlertTriangle,
  Edit3,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { MarketingPerformanceSummary } from '../services/marketingAnalytics';
import type { MarketingCampaign } from '../types/campaign';
import { formatCalendarDate, formatCurrency } from '../utils/formatters';

interface MarketingViewProps {
  performance: MarketingPerformanceSummary;
  isLoading: boolean;
  error: string | null;
  onCreateCampaign: () => void;
  onEditCampaign: (campaign: MarketingCampaign) => void;
  onDeleteCampaign: (campaign: MarketingCampaign) => void;
  onRefresh: () => void;
}

export function MarketingView({
  performance,
  isLoading,
  error,
  onCreateCampaign,
  onEditCampaign,
  onDeleteCampaign,
  onRefresh,
}: MarketingViewProps) {
  const maxTrendInquiries = Math.max(
    ...performance.monthlyTrends.map((t) => t.inquiriesCount),
    0,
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
            Marketing Performance &amp; Attribution
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Channel volumes, inquiry-to-client conversion rates, campaign tracking, and verified paid client attribution. Unattributed leads show strictly as Unknown.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateCampaign}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Campaign</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Attributed Inquiries
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-violet-300 tabular-nums">
            {performance.attributedInquiriesCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {performance.unattributedInquiriesCount} Unknown source
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Inquiry Conversion Rate
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-50 tabular-nums">
            {performance.overallConversionRate}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {performance.convertedClientsCount} of {performance.totalInquiries}{' '}
            inquiries
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Attributed Paid Revenue
          </div>
          <div className="mt-1.5 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {formatCurrency(performance.attributedPaidRevenueTotal, 'UGX')}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Verified from linked client payments
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Tracked Campaigns
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
            {performance.campaignRows.length}
          </div>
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
              <p className="font-medium text-white">Campaigns sync notice</p>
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

      {/* Channel Performance & Monthly Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Channel Table */}
        <section className="lg:col-span-2 rounded-2xl border border-slate-800/80 bg-[#0D1120] overflow-hidden">
          <div className="border-b border-slate-800/80 px-6 py-4">
            <h2 className="text-sm font-semibold text-slate-100">
              Channel Attribution Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Channels derived strictly from campaign links and pipeline opportunity sources.
            </p>
          </div>
          {performance.channelRows.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500">
              No inquiry or opportunity attribution data recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                    <th className="px-5 py-3">Channel</th>
                    <th className="px-5 py-3 text-right">Inquiries</th>
                    <th className="px-5 py-3 text-right">Converted</th>
                    <th className="px-5 py-3 text-right">Conv. Rate</th>
                    <th className="px-5 py-3 text-right">Open Pipeline</th>
                    <th className="px-5 py-3 text-right">Paid Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {performance.channelRows.map((row) => (
                    <tr key={row.channel} className="hover:bg-slate-800/20">
                      <td className="px-5 py-3.5 font-medium text-slate-100">
                        {row.channel}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                        {row.inquiriesCount}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                        {row.convertedClientsCount}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-violet-300 tabular-nums">
                        {row.conversionRate}%
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                        {formatCurrency(row.attributedPipelineValue, 'UGX')}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                        {formatCurrency(row.attributedPaidRevenue, 'UGX')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 6-Month Acquisition Trend */}
        <section className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6">
          <h2 className="text-sm font-semibold text-slate-100">
            6-Month Inquiry &amp; Attribution Trend
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Total inquiries vs campaign/channel-attributed leads
          </p>

          {maxTrendInquiries === 0 ? (
            <div className="mt-6 flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#070913]/50 text-xs text-slate-500">
              No inquiry timestamps in the last 6 months.
            </div>
          ) : (
            <div className="mt-6 grid h-44 grid-cols-6 items-end gap-2">
              {performance.monthlyTrends.map((pt) => {
                const totalH =
                  pt.inquiriesCount > 0
                    ? Math.max(
                        8,
                        Math.round((pt.inquiriesCount / maxTrendInquiries) * 100),
                      )
                    : 3;
                const attrH =
                  pt.attributedInquiriesCount > 0
                    ? Math.max(
                        8,
                        Math.round(
                          (pt.attributedInquiriesCount / maxTrendInquiries) * 100,
                        ),
                      )
                    : 3;
                return (
                  <div
                    key={pt.monthKey}
                    className="flex h-full flex-col items-center justify-end gap-1.5"
                  >
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {pt.inquiriesCount}
                    </span>
                    <div className="flex w-full flex-1 items-end justify-center gap-1">
                      <div
                        style={{ height: `${totalH}%` }}
                        title={`${pt.label}: ${pt.inquiriesCount} total inquiries`}
                        className={`w-1/2 rounded-t-md ${
                          pt.inquiriesCount > 0
                            ? 'bg-slate-600'
                            : 'bg-slate-800/50'
                        }`}
                      />
                      <div
                        style={{ height: `${attrH}%` }}
                        title={`${pt.label}: ${pt.attributedInquiriesCount} attributed`}
                        className={`w-1/2 rounded-t-md ${
                          pt.attributedInquiriesCount > 0
                            ? 'bg-violet-500'
                            : 'bg-slate-800/50'
                        }`}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {pt.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Campaign Records */}
      <section className="rounded-2xl border border-slate-800/80 bg-[#0D1120] overflow-hidden">
        <div className="border-b border-slate-800/80 px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-100">
            Marketing Campaigns
          </h2>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-3 px-6 py-8 text-xs text-violet-200">
            <Loader2 className="h-4 w-4 animate-spin text-violet-400" aria-hidden="true" />
            <span>Loading campaigns from Firestore...</span>
          </div>
        ) : performance.campaignRows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Megaphone className="mx-auto h-8 w-8 text-slate-600" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-slate-100">
              No campaigns created yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
              Create a campaign and link incoming inquiries or pipeline deals to measure real conversion rates and paid client value.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                  <th className="px-5 py-3.5">Campaign</th>
                  <th className="px-5 py-3.5">Channel &amp; Status</th>
                  <th className="px-5 py-3.5">Dates</th>
                  <th className="px-5 py-3.5 text-right">Budget</th>
                  <th className="px-5 py-3.5 text-right">Inquiries / Conv.</th>
                  <th className="px-5 py-3.5 text-right">Paid Revenue</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {performance.campaignRows.map((row) => (
                  <tr key={row.campaign.id} className="hover:bg-slate-800/20">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-100">
                        {row.campaign.name}
                      </div>
                      {row.campaign.notes && (
                        <div className="mt-0.5 text-slate-400 line-clamp-1 max-w-xs">
                          {row.campaign.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="text-slate-200">{row.campaign.channel}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-violet-300">
                        {row.campaign.status}
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                      <div>{formatCalendarDate(row.campaign.startDate)}</div>
                      <div className="text-[11px] text-slate-500">
                        to {formatCalendarDate(row.campaign.endDate)}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {formatCurrency(row.campaign.budgetUgx, 'UGX')}
                    </td>
                    <td className="px-5 py-4 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                      <div>
                        {row.inquiriesCount} lead{row.inquiriesCount === 1 ? '' : 's'}
                      </div>
                      <div className="text-[11px] text-violet-300">
                        {row.convertedClientsCount} conv. ({row.conversionRate}%)
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                      {formatCurrency(row.attributedPaidRevenue, 'UGX')}
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditCampaign(row.campaign)}
                          aria-label={`Edit ${row.campaign.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-white"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCampaign(row.campaign)}
                          aria-label={`Delete ${row.campaign.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </motion.div>
  );
}
