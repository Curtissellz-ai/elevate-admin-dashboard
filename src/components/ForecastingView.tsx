import { useState } from 'react';
import { RotateCcw, SlidersHorizontal, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';
import {
  DEFAULT_STAGE_WEIGHTS,
  type RevenueForecastSummary,
  type StageProbabilityWeights,
} from '../services/forecasting';
import {
  OPPORTUNITY_STAGES,
  type OpportunityStage,
} from '../types/opportunity';
import { formatCompactCurrency, formatCurrency } from '../utils/formatters';

interface ForecastingViewProps {
  forecast: RevenueForecastSummary;
  stageWeights: StageProbabilityWeights;
  onSaveStageWeights: (next: StageProbabilityWeights) => void;
  onNavigateToPipeline: () => void;
}

export function ForecastingView({
  forecast,
  stageWeights,
  onSaveStageWeights,
  onNavigateToPipeline,
}: ForecastingViewProps) {
  const [weightsOpen, setWeightsOpen] = useState(false);
  const [draftWeights, setDraftWeights] =
    useState<StageProbabilityWeights>(stageWeights);

  const handleOpenWeights = () => {
    setDraftWeights(stageWeights);
    setWeightsOpen((prev) => !prev);
  };

  const handleWeightChange = (stage: OpportunityStage, val: string) => {
    const num = Number(val);
    setDraftWeights((prev) => ({
      ...prev,
      [stage]: Number.isFinite(num)
        ? Math.min(100, Math.max(0, Math.round(num)))
        : 0,
    }));
  };

  const handleApplyWeights = () => {
    onSaveStageWeights(draftWeights);
    setWeightsOpen(false);
  };

  const handleResetDefaults = () => {
    setDraftWeights({ ...DEFAULT_STAGE_WEIGHTS });
    onSaveStageWeights({ ...DEFAULT_STAGE_WEIGHTS });
  };

  const maxMonthlyProj = Math.max(
    ...forecast.monthlyProjections.map((m) =>
      Math.max(m.openUnweighted, m.weightedForecast),
    ),
    0,
  );

  const maxComparison = Math.max(
    ...forecast.actualVsProjectedMonthly.map((m) =>
      Math.max(m.actualRevenue, m.weightedProjected),
    ),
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
            Revenue Forecasting
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Actual collected revenue from payments separated from open pipeline and probability-weighted sales projections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenWeights}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-4 text-xs font-medium text-slate-200 hover:border-violet-500/40 hover:text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
            <span>Stage Weights</span>
          </button>
          <button
            type="button"
            onClick={onNavigateToPipeline}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-600/15 px-4 text-xs font-semibold text-violet-100 hover:bg-violet-600/25"
          >
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View Pipeline</span>
          </button>
        </div>
      </div>

      {/* Stage Probability Configurator Drawer */}
      {weightsOpen && (
        <section
          aria-label="Configure stage probability weights"
          className="rounded-2xl border border-violet-500/30 bg-[#0D1120] p-5 space-y-4"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Stage Probability Weights (%)
              </h2>
              <p className="text-xs text-slate-400">
                Customize how each pipeline stage weights open deal value in your weighted revenue forecast.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex h-8 items-center gap-1.5 self-start rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {OPPORTUNITY_STAGES.map((stage) => (
              <div
                key={stage}
                className="rounded-xl border border-slate-800 bg-[#070913] p-3"
              >
                <label className="block text-[11px] font-medium text-slate-400 truncate">
                  {stage}
                </label>
                <div className="mt-1.5 flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={draftWeights[stage]}
                    onChange={(e) => handleWeightChange(stage, e.target.value)}
                    aria-label={`Probability weight for ${stage}`}
                    className="h-8 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-2 font-mono text-xs text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
                  />
                  <span className="font-mono text-xs text-slate-500">%</span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setWeightsOpen(false)}
              className="h-9 rounded-xl border border-slate-800 px-4 text-xs text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApplyWeights}
              className="h-9 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white"
            >
              Save Weights
            </button>
          </div>
        </section>
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/30 bg-[#0D1120] p-5">
          <div className="text-xs font-medium text-slate-400">
            Actual Revenue (Collected Payments)
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {formatCurrency(forecast.actualRevenue, 'UGX')}
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Unpaid invoiced receivables:{' '}
            <span className="font-mono text-slate-200">
              {formatCompactCurrency(forecast.unpaidReceivables, 'UGX')}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-violet-500/30 bg-[#0D1120] p-5">
          <div className="text-xs font-medium text-slate-400">
            Weighted Open Pipeline Forecast
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-violet-300 tabular-nums">
            {formatCurrency(forecast.weightedForecastRevenue, 'UGX')}
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Probability-weighted across {forecast.openDealsCount} open deal
            {forecast.openDealsCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5">
          <div className="text-xs font-medium text-slate-400">
            Open Pipeline (Unweighted)
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {formatCurrency(forecast.openPipelineValue, 'UGX')}
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            No closing date set:{' '}
            <span className="font-mono text-slate-300">
              {formatCompactCurrency(forecast.unscheduledOpenValue, 'UGX')}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5">
          <div className="text-xs font-medium text-slate-400">
            Expected Closing (Next 30 Days)
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-indigo-300 tabular-nums">
            {formatCurrency(forecast.closingNext30DaysWeighted, 'UGX')}
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Unweighted:{' '}
            <span className="font-mono text-slate-200">
              {formatCompactCurrency(forecast.closingNext30DaysValue, 'UGX')}
            </span>
          </div>
        </div>
      </div>

      {/* Closing Horizon Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-400">
              Expected Closing This Month
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
              {formatCurrency(forecast.closingThisMonthWeighted, 'UGX')}
            </div>
          </div>
          <div className="text-right font-mono text-xs text-slate-400 tabular-nums">
            <div>Open</div>
            <div className="text-slate-200">
              {formatCompactCurrency(forecast.closingThisMonthValue, 'UGX')}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-400">
              Expected Closing This Quarter
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
              {formatCurrency(forecast.closingThisQuarterWeighted, 'UGX')}
            </div>
          </div>
          <div className="text-right font-mono text-xs text-slate-400 tabular-nums">
            <div>Open</div>
            <div className="text-slate-200">
              {formatCompactCurrency(forecast.closingThisQuarterValue, 'UGX')}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-400">
              Closed Won Deals Value
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-emerald-400 tabular-nums">
              {formatCurrency(forecast.wonDealsValue, 'UGX')}
            </div>
          </div>
          <div className="text-right font-mono text-xs text-slate-400 tabular-nums">
            <div>{forecast.wonDealsCount} won</div>
            <div className="text-slate-500">Tracked in pipeline</div>
          </div>
        </div>
      </div>

      {/* Charts Grid: Actual vs Projected & Monthly Forecast */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Actual vs Projected */}
        <section className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Actual Payments vs Weighted Projections
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Trailing 3 months, current month, and next 2 months
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                Actual Paid
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-violet-500" />
                Weighted Forecast
              </span>
            </div>
          </div>

          {maxComparison === 0 ? (
            <div className="mt-6 flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#070913]/50 text-xs text-slate-500">
              Record payments or set expected close dates on open deals to populate comparison data.
            </div>
          ) : (
            <div className="mt-6 grid h-48 grid-cols-6 items-end gap-2.5 sm:gap-4">
              {forecast.actualVsProjectedMonthly.map((pt) => {
                const actualH =
                  pt.actualRevenue > 0
                    ? Math.max(6, Math.round((pt.actualRevenue / maxComparison) * 100))
                    : 3;
                const projH =
                  pt.weightedProjected > 0
                    ? Math.max(
                        6,
                        Math.round((pt.weightedProjected / maxComparison) * 100),
                      )
                    : 3;
                return (
                  <div
                    key={pt.monthKey}
                    className="flex h-full flex-col items-center justify-end gap-2"
                  >
                    <div className="flex w-full flex-1 items-end justify-center gap-1">
                      <div
                        style={{ height: `${actualH}%` }}
                        title={`${pt.label} Actual: ${formatCurrency(pt.actualRevenue, 'UGX')}`}
                        className={`w-1/2 rounded-t-md ${
                          pt.actualRevenue > 0
                            ? 'bg-emerald-500'
                            : 'bg-slate-800/60'
                        }`}
                      />
                      <div
                        style={{ height: `${projH}%` }}
                        title={`${pt.label} Projected: ${formatCurrency(pt.weightedProjected, 'UGX')}`}
                        className={`w-1/2 rounded-t-md ${
                          pt.weightedProjected > 0
                            ? 'bg-violet-500'
                            : 'bg-slate-800/60'
                        }`}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                      {pt.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 6-Month Forward Pipeline Projection */}
        <section className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                6-Month Forward Pipeline Projection
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Weighted vs unweighted open opportunities by expected close month
              </p>
            </div>
          </div>

          {maxMonthlyProj === 0 ? (
            <div className="mt-6 flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#070913]/50 text-xs text-slate-500">
              No open opportunities with expected close dates in the next 6 months.
            </div>
          ) : (
            <div className="mt-6 grid h-48 grid-cols-6 items-end gap-2.5 sm:gap-4">
              {forecast.monthlyProjections.map((pt) => {
                const openH =
                  pt.openUnweighted > 0
                    ? Math.max(
                        6,
                        Math.round((pt.openUnweighted / maxMonthlyProj) * 100),
                      )
                    : 3;
                const wH =
                  pt.weightedForecast > 0
                    ? Math.max(
                        6,
                        Math.round((pt.weightedForecast / maxMonthlyProj) * 100),
                      )
                    : 3;
                return (
                  <div
                    key={pt.monthKey}
                    className="flex h-full flex-col items-center justify-end gap-2"
                  >
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums truncate max-w-full">
                      {pt.weightedForecast > 0
                        ? formatCompactCurrency(pt.weightedForecast, 'UGX')
                        : '0'}
                    </span>
                    <div className="flex w-full flex-1 items-end justify-center gap-1">
                      <div
                        style={{ height: `${openH}%` }}
                        title={`${pt.label} Open Unweighted: ${formatCurrency(pt.openUnweighted, 'UGX')}`}
                        className={`w-1/2 rounded-t-md ${
                          pt.openUnweighted > 0
                            ? 'bg-slate-600'
                            : 'bg-slate-800/50'
                        }`}
                      />
                      <div
                        style={{ height: `${wH}%` }}
                        title={`${pt.label} Weighted: ${formatCurrency(pt.weightedForecast, 'UGX')}`}
                        className={`w-1/2 rounded-t-md ${
                          pt.weightedForecast > 0
                            ? 'bg-gradient-to-t from-violet-600 to-purple-400'
                            : 'bg-slate-800/50'
                        }`}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                      {pt.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Quarterly Projections & Stage Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800/80 bg-[#0D1120] overflow-hidden">
          <div className="border-b border-slate-800/80 px-6 py-4">
            <h2 className="text-sm font-semibold text-slate-100">
              Quarterly Projections (Next 4 Quarters)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                  <th className="px-5 py-3">Quarter</th>
                  <th className="px-5 py-3 text-right">Deals</th>
                  <th className="px-5 py-3 text-right">Open Value</th>
                  <th className="px-5 py-3 text-right">Weighted Forecast</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {forecast.quarterlyProjections.map((q) => (
                  <tr key={q.quarterKey} className="hover:bg-slate-800/20">
                    <td className="px-5 py-3.5 font-mono font-semibold text-slate-200">
                      {q.label}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                      {q.opportunityCount}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                      {formatCurrency(q.openUnweighted, 'UGX')}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-violet-300 tabular-nums">
                      {formatCurrency(q.weightedForecast, 'UGX')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800/80 bg-[#0D1120] overflow-hidden">
          <div className="border-b border-slate-800/80 px-6 py-4">
            <h2 className="text-sm font-semibold text-slate-100">
              Pipeline Stage Weighting Breakdown
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                  <th className="px-5 py-3">Stage</th>
                  <th className="px-5 py-3 text-right">Deals</th>
                  <th className="px-5 py-3 text-right">Weight</th>
                  <th className="px-5 py-3 text-right">Stage Value</th>
                  <th className="px-5 py-3 text-right">Weighted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {forecast.stageBreakdown.map((row) => (
                  <tr key={row.stage} className="hover:bg-slate-800/20">
                    <td className="px-5 py-3 font-medium text-slate-200">
                      {row.stage}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {row.count}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-slate-400 tabular-nums">
                      {row.weightPercent}%
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {formatCurrency(row.totalValue, 'UGX')}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold text-violet-300 tabular-nums">
                      {formatCurrency(row.weightedValue, 'UGX')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </motion.div>
  );
}
