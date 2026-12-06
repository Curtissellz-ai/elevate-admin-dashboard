import type { Invoice, PaymentRecord } from '../types/invoice';
import {
  OPPORTUNITY_STAGES,
  type Opportunity,
  type OpportunityStage,
} from '../types/opportunity';
import { getTodayIsoDate } from '../utils/formatters';
import {
  buildPaidByInvoiceMap,
  computeOutstandingBalanceFromPaid,
} from './invoices';
import { isOpenOpportunityStage } from './opportunities';

const STAGE_WEIGHTS_STORAGE_KEY = 'elevate_stage_weights_v1';

export type StageProbabilityWeights = Record<OpportunityStage, number>;

export const DEFAULT_STAGE_WEIGHTS: StageProbabilityWeights = {
  'New Lead': 10,
  Contacted: 20,
  Qualified: 40,
  'Proposal Sent': 60,
  Negotiation: 80,
  Won: 100,
  Lost: 0,
};

export function sanitizeStageWeights(
  raw: Partial<Record<OpportunityStage, number>>,
): StageProbabilityWeights {
  const next: StageProbabilityWeights = { ...DEFAULT_STAGE_WEIGHTS };
  for (const stage of OPPORTUNITY_STAGES) {
    const val = raw[stage];
    if (typeof val === 'number' && Number.isFinite(val)) {
      next[stage] = Math.min(100, Math.max(0, Math.round(val)));
    }
  }
  return next;
}

export function loadStageWeights(): StageProbabilityWeights {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_STAGE_WEIGHTS };
  }
  try {
    const raw = window.localStorage.getItem(STAGE_WEIGHTS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STAGE_WEIGHTS };
    const parsed = JSON.parse(raw) as Partial<Record<OpportunityStage, number>>;
    return sanitizeStageWeights(parsed);
  } catch {
    return { ...DEFAULT_STAGE_WEIGHTS };
  }
}

export function saveStageWeights(
  weights: Partial<Record<OpportunityStage, number>>,
): StageProbabilityWeights {
  const clean = sanitizeStageWeights(weights);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        STAGE_WEIGHTS_STORAGE_KEY,
        JSON.stringify(clean),
      );
    } catch {
      // Ignore storage errors
    }
  }
  return clean;
}

export interface MonthlyProjectionPoint {
  monthKey: string;
  label: string;
  openUnweighted: number;
  weightedForecast: number;
  opportunityCount: number;
}

export interface QuarterlyProjectionPoint {
  quarterKey: string;
  label: string;
  openUnweighted: number;
  weightedForecast: number;
  opportunityCount: number;
}

export interface ActualVsProjectedPoint {
  monthKey: string;
  label: string;
  actualRevenue: number;
  weightedProjected: number;
  unweightedOpen: number;
}

export interface StageForecastBreakdown {
  stage: OpportunityStage;
  count: number;
  totalValue: number;
  weightPercent: number;
  weightedValue: number;
}

export interface RevenueForecastSummary {
  actualRevenue: number;
  totalInvoicedAmount: number;
  unpaidReceivables: number;
  openPipelineValue: number;
  openDealsCount: number;
  wonDealsValue: number;
  wonDealsCount: number;
  weightedForecastRevenue: number;
  closingThisMonthValue: number;
  closingThisMonthWeighted: number;
  closingNext30DaysValue: number;
  closingNext30DaysWeighted: number;
  closingThisQuarterValue: number;
  closingThisQuarterWeighted: number;
  unscheduledOpenValue: number;
  monthlyProjections: MonthlyProjectionPoint[];
  quarterlyProjections: QuarterlyProjectionPoint[];
  actualVsProjectedMonthly: ActualVsProjectedPoint[];
  stageBreakdown: StageForecastBreakdown[];
}

function getMonthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

function formatMonthLabel(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: '2-digit',
  }).format(new Date(year, monthIndex, 1));
}

function getQuarterKey(year: number, quarterNum: number): string {
  return `${year}-Q${quarterNum}`;
}

function parseIsoMonthKey(isoDate: string): string | null {
  if (!isoDate || isoDate.length < 7) return null;
  return /^\d{4}-\d{2}/.test(isoDate) ? isoDate.slice(0, 7) : null;
}

function parseIsoQuarterKey(isoDate: string): string | null {
  const monthKey = parseIsoMonthKey(isoDate);
  if (!monthKey) return null;
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  const quarterNum = Math.floor((month - 1) / 3) + 1;
  return getQuarterKey(year, quarterNum);
}

export function computeRevenueForecast(params: {
  opportunities: Opportunity[];
  payments: PaymentRecord[];
  invoices: Invoice[];
  stageWeights: StageProbabilityWeights;
  now?: Date;
}): RevenueForecastSummary {
  const now = params.now ?? new Date();
  const todayIso = getTodayIsoDate(now);
  const plus30Iso = getTodayIsoDate(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30),
  );
  const currentMonthKey = getMonthKey(now.getFullYear(), now.getMonth());
  const currentQuarterNum = Math.floor(now.getMonth() / 3) + 1;
  const currentQuarterKey = getQuarterKey(now.getFullYear(), currentQuarterNum);

  // 1. Actual revenue strictly from recorded payments
  const actualRevenue = Math.round(
    params.payments.reduce((sum, p) => sum + p.amount, 0),
  );

  // 2. Invoiced vs Unpaid receivables (informational only, never counted as actual revenue)
  const activeInvoices = params.invoices.filter(
    (inv) => inv.status !== 'Cancelled',
  );
  const totalInvoicedAmount = Math.round(
    activeInvoices.reduce((sum, inv) => sum + inv.total, 0),
  );
  const paidByInvoice = buildPaidByInvoiceMap(params.payments);
  const unpaidReceivables = Math.round(
    activeInvoices.reduce(
      (sum, inv) =>
        sum +
        computeOutstandingBalanceFromPaid(inv, paidByInvoice.get(inv.id) ?? 0),
      0,
    ),
  );

  // 3. Open pipeline & weighted forecast
  const openOpps = params.opportunities.filter((o) =>
    isOpenOpportunityStage(o.stage),
  );
  const wonOpps = params.opportunities.filter((o) => o.stage === 'Won');

  const openPipelineValue = Math.round(
    openOpps.reduce((sum, o) => sum + o.value, 0),
  );
  const wonDealsValue = Math.round(
    wonOpps.reduce((sum, o) => sum + o.value, 0),
  );

  const getWeighted = (opp: Opportunity): number =>
    opp.value * ((params.stageWeights[opp.stage] ?? 0) / 100);

  const weightedForecastRevenue = Math.round(
    openOpps.reduce((sum, o) => sum + getWeighted(o), 0),
  );

  let closingThisMonthValue = 0;
  let closingThisMonthWeighted = 0;
  let closingNext30DaysValue = 0;
  let closingNext30DaysWeighted = 0;
  let closingThisQuarterValue = 0;
  let closingThisQuarterWeighted = 0;
  let unscheduledOpenValue = 0;

  for (const opp of openOpps) {
    const weighted = getWeighted(opp);
    if (!opp.expectedCloseDate) {
      unscheduledOpenValue += opp.value;
      continue;
    }

    const oppMonthKey = parseIsoMonthKey(opp.expectedCloseDate);
    const oppQuarterKey = parseIsoQuarterKey(opp.expectedCloseDate);

    if (oppMonthKey === currentMonthKey) {
      closingThisMonthValue += opp.value;
      closingThisMonthWeighted += weighted;
    }
    if (
      opp.expectedCloseDate >= todayIso &&
      opp.expectedCloseDate <= plus30Iso
    ) {
      closingNext30DaysValue += opp.value;
      closingNext30DaysWeighted += weighted;
    }
    if (oppQuarterKey === currentQuarterKey) {
      closingThisQuarterValue += opp.value;
      closingThisQuarterWeighted += weighted;
    }
  }

  const openByMonth = new Map<
    string,
    { openUnweighted: number; weighted: number; count: number }
  >();
  const openByQuarter = new Map<
    string,
    { openUnweighted: number; weighted: number; count: number }
  >();
  for (const opp of openOpps) {
    const weighted = getWeighted(opp);
    const mk = parseIsoMonthKey(opp.expectedCloseDate);
    if (mk) {
      const mEntry = openByMonth.get(mk) ?? { openUnweighted: 0, weighted: 0, count: 0 };
      mEntry.openUnweighted += opp.value;
      mEntry.weighted += weighted;
      mEntry.count += 1;
      openByMonth.set(mk, mEntry);
    }
    const qk = parseIsoQuarterKey(opp.expectedCloseDate);
    if (qk) {
      const qEntry = openByQuarter.get(qk) ?? { openUnweighted: 0, weighted: 0, count: 0 };
      qEntry.openUnweighted += opp.value;
      qEntry.weighted += weighted;
      qEntry.count += 1;
      openByQuarter.set(qk, qEntry);
    }
  }

  const paidByMonth = new Map<string, number>();
  for (const p of params.payments) {
    const mk = parseIsoMonthKey(p.paymentDate);
    if (mk) {
      paidByMonth.set(mk, (paidByMonth.get(mk) ?? 0) + p.amount);
    }
  }

  // 4. Monthly projections (next 6 months starting current month)
  const monthlyProjections: MonthlyProjectionPoint[] = [];
  for (let i = 0; i < 6; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const monthKey = getMonthKey(d.getFullYear(), d.getMonth());
    const entry = openByMonth.get(monthKey);
    monthlyProjections.push({
      monthKey,
      label: formatMonthLabel(d.getFullYear(), d.getMonth()),
      openUnweighted: Math.round(entry?.openUnweighted ?? 0),
      weightedForecast: Math.round(entry?.weighted ?? 0),
      opportunityCount: entry?.count ?? 0,
    });
  }

  // 5. Quarterly projections (next 4 quarters starting current quarter)
  const quarterlyProjections: QuarterlyProjectionPoint[] = [];
  for (let i = 0; i < 4; i += 1) {
    const totalQuarters = now.getFullYear() * 4 + (currentQuarterNum - 1) + i;
    const qYear = Math.floor(totalQuarters / 4);
    const qNum = (totalQuarters % 4) + 1;
    const quarterKey = getQuarterKey(qYear, qNum);
    const entry = openByQuarter.get(quarterKey);
    quarterlyProjections.push({
      quarterKey,
      label: `Q${qNum} ${qYear}`,
      openUnweighted: Math.round(entry?.openUnweighted ?? 0),
      weightedForecast: Math.round(entry?.weighted ?? 0),
      opportunityCount: entry?.count ?? 0,
    });
  }

  // 6. Actual vs Projected monthly comparison (trailing 3 + current + next 2)
  const actualVsProjectedMonthly: ActualVsProjectedPoint[] = [];
  for (let offset = -3; offset <= 2; offset += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const monthKey = getMonthKey(d.getFullYear(), d.getMonth());
    const monthActual = paidByMonth.get(monthKey) ?? 0;
    const entry = openByMonth.get(monthKey);

    actualVsProjectedMonthly.push({
      monthKey,
      label: formatMonthLabel(d.getFullYear(), d.getMonth()),
      actualRevenue: Math.round(monthActual),
      weightedProjected: Math.round(entry?.weighted ?? 0),
      unweightedOpen: Math.round(entry?.openUnweighted ?? 0),
    });
  }

  // 7. Stage breakdown
  const stageBuckets = new Map<OpportunityStage, { count: number; totalValue: number }>();
  for (const opp of params.opportunities) {
    const bucket = stageBuckets.get(opp.stage) ?? { count: 0, totalValue: 0 };
    bucket.count += 1;
    bucket.totalValue += opp.value;
    stageBuckets.set(opp.stage, bucket);
  }
  const stageBreakdown: StageForecastBreakdown[] = OPPORTUNITY_STAGES.map(
    (stage) => {
      const entry = stageBuckets.get(stage);
      const totalValue = Math.round(entry?.totalValue ?? 0);
      const weightPercent = params.stageWeights[stage] ?? 0;
      const weightedValue = Math.round(totalValue * (weightPercent / 100));
      return {
        stage,
        count: entry?.count ?? 0,
        totalValue,
        weightPercent,
        weightedValue,
      };
    },
  );

  return {
    actualRevenue,
    totalInvoicedAmount,
    unpaidReceivables,
    openPipelineValue,
    openDealsCount: openOpps.length,
    wonDealsValue,
    wonDealsCount: wonOpps.length,
    weightedForecastRevenue,
    closingThisMonthValue: Math.round(closingThisMonthValue),
    closingThisMonthWeighted: Math.round(closingThisMonthWeighted),
    closingNext30DaysValue: Math.round(closingNext30DaysValue),
    closingNext30DaysWeighted: Math.round(closingNext30DaysWeighted),
    closingThisQuarterValue: Math.round(closingThisQuarterValue),
    closingThisQuarterWeighted: Math.round(closingThisQuarterWeighted),
    unscheduledOpenValue: Math.round(unscheduledOpenValue),
    monthlyProjections,
    quarterlyProjections,
    actualVsProjectedMonthly,
    stageBreakdown,
  };
}
