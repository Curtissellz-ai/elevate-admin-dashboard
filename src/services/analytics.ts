import {
  LEAD_CATEGORIES,
  type FollowUpItem,
  type LeadCategory,
  type LeadIntelligence,
} from '../types/automation';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';
import {
  INVOICE_STATUSES,
  type Invoice,
  type InvoiceStatus,
  type PaymentRecord,
} from '../types/invoice';
import {
  PROJECT_STATUSES,
  type Project,
  type ProjectStatus,
} from '../types/project';
import type { TaskItem } from '../types/task';
import { getTodayIsoDate } from '../utils/formatters';
import { isFollowUpDueToday, isFollowUpOverdue } from './followUps';
import {
  buildPaidByInvoiceMap,
  computeOutstandingBalanceFromPaid,
  isInvoiceOverdueFromPaid,
} from './invoices';
import { categorizeInquiry } from './leadIntelligence';
import { isTaskOverdue } from './tasks';

export type AnalyticsDateRangePreset =
  | '7d'
  | '30d'
  | '90d'
  | 'ytd'
  | 'all'
  | 'custom';

export interface AnalyticsDateFilter {
  preset: AnalyticsDateRangePreset;
  customStart: string; // YYYY-MM-DD
  customEnd: string; // YYYY-MM-DD
}

export interface MonthlyBucket {
  monthKey: string; // YYYY-MM
  label: string; // e.g. Nov 26
  amount: number;
}

export interface DistributionSlice<T extends string> {
  status: T;
  count: number;
}

export interface CategoryPerformanceRow {
  category: LeadCategory;
  total: number;
  converted: number;
  conversionRate: number;
}

export interface GrowthMetric {
  current: number;
  previous: number;
  deltaPct: number | null; // null when previous == 0
}

export interface BusinessAnalyticsSummary {
  rangeLabel: string;
  comparisonLabel: string;
  totalInquiries: number;
  newInquiriesInPeriod: number;
  convertedLeads: number;
  conversionRate: number;
  unansweredInquiries: number;
  highPriorityInquiries: number;
  totalClients: number;
  newClientsInPeriod: number;
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  pendingProjects: number;
  totalInvoices: number;
  totalInvoicedAmount: number;
  totalRecordedPayments: number;
  outstandingBalances: number;
  overdueInvoices: number;
  overdueTasks: number;
  overdueFollowUps: number;
  dueTodayFollowUps: number;
  growth: {
    inquiries: GrowthMetric;
    clients: GrowthMetric;
    payments: GrowthMetric;
  };
  monthlyInvoiced: MonthlyBucket[];
  monthlyPayments: MonthlyBucket[];
  invoiceDistribution: DistributionSlice<InvoiceStatus>[];
  projectDistribution: DistributionSlice<ProjectStatus>[];
  categoryPerformance: CategoryPerformanceRow[];
}

function getLastSixMonths(now = new Date()): Array<{ monthKey: string; label: string }> {
  const buckets: Array<{ monthKey: string; label: string }> = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en-GB', {
      month: 'short',
      year: '2-digit',
    }).format(d);
    buckets.push({ monthKey, label });
  }
  return buckets;
}

function extractMonthKey(isoDate: string, fallbackDate: Date | null): string | null {
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(isoDate.trim());
  if (match) {
    return `${match[1]}-${match[2]}`;
  }
  if (fallbackDate && !Number.isNaN(fallbackDate.getTime())) {
    return `${fallbackDate.getFullYear()}-${String(fallbackDate.getMonth() + 1).padStart(2, '0')}`;
  }
  return null;
}

function parseIsoStartDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 0, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseIsoEndDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const d = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    23,
    59,
    59,
    999,
  );
  return Number.isNaN(d.getTime()) ? null : d;
}

function resolveDateBounds(
  filter: AnalyticsDateFilter,
  now: Date,
): {
  start: Date | null;
  end: Date | null;
  prevStart: Date | null;
  prevEnd: Date | null;
  rangeLabel: string;
  comparisonLabel: string;
} {
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  );

  if (filter.preset === '7d' || filter.preset === '30d' || filter.preset === '90d') {
    const days = filter.preset === '7d' ? 7 : filter.preset === '30d' ? 30 : 90;
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - (days - 1),
      0,
      0,
      0,
      0,
    );
    const prevEnd = new Date(start.getTime() - 1);
    const prevStart = new Date(
      prevEnd.getFullYear(),
      prevEnd.getMonth(),
      prevEnd.getDate() - (days - 1),
      0,
      0,
      0,
      0,
    );
    return {
      start,
      end: endOfToday,
      prevStart,
      prevEnd,
      rangeLabel: `Last ${days} Days`,
      comparisonLabel: `vs previous ${days} days`,
    };
  }

  if (filter.preset === 'ytd') {
    const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    const prevStart = new Date(now.getFullYear() - 1, 0, 1, 0, 0, 0, 0);
    const prevEnd = new Date(
      now.getFullYear() - 1,
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999,
    );
    return {
      start,
      end: endOfToday,
      prevStart,
      prevEnd,
      rangeLabel: `Year to Date (${now.getFullYear()})`,
      comparisonLabel: `vs same period ${now.getFullYear() - 1}`,
    };
  }

  if (filter.preset === 'custom') {
    const start = parseIsoStartDate(filter.customStart);
    const end = parseIsoEndDate(filter.customEnd);
    if (start && end && end >= start) {
      const spanMs = end.getTime() - start.getTime() + 1;
      const prevEnd = new Date(start.getTime() - 1);
      const prevStart = new Date(prevEnd.getTime() - spanMs + 1);
      return {
        start,
        end,
        prevStart,
        prevEnd,
        rangeLabel: `${filter.customStart} to ${filter.customEnd}`,
        comparisonLabel: 'vs preceding custom window',
      };
    }
  }

  // 'all' fallback: show all-time totals, compare last 30 days vs prior 30 days for growth indicators
  const rollingStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 29,
    0,
    0,
    0,
    0,
  );
  const rollingPrevEnd = new Date(rollingStart.getTime() - 1);
  const rollingPrevStart = new Date(
    rollingPrevEnd.getFullYear(),
    rollingPrevEnd.getMonth(),
    rollingPrevEnd.getDate() - 29,
    0,
    0,
    0,
    0,
  );

  return {
    start: null,
    end: null,
    prevStart: rollingPrevStart,
    prevEnd: rollingPrevEnd,
    rangeLabel: 'All Time',
    comparisonLabel: 'Last 30 days vs prior 30 days',
  };
}

function isDateWithin(
  date: Date | null,
  start: Date | null,
  end: Date | null,
): boolean {
  if (!start || !end) return true;
  if (!date || Number.isNaN(date.getTime())) return false;
  const ms = date.getTime();
  return ms >= start.getTime() && ms <= end.getTime();
}

function resolveRecordDate(isoDate: string, fallback: Date | null): Date | null {
  if (isoDate) {
    const parsed = parseIsoStartDate(isoDate);
    if (parsed) return parsed;
  }
  return fallback;
}

function buildGrowthMetric(current: number, previous: number): GrowthMetric {
  if (previous === 0) {
    return {
      current,
      previous,
      deltaPct: null,
    };
  }
  const deltaPct = Math.round(((current - previous) / previous) * 100);
  return { current, previous, deltaPct };
}

export function createDefaultDateFilter(now = new Date()): AnalyticsDateFilter {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
  return {
    preset: 'all',
    customStart: getTodayIsoDate(start),
    customEnd: getTodayIsoDate(now),
  };
}

export function computeBusinessAnalytics(
  params: {
    inquiries?: Inquiry[];
    clients: Client[];
    projects: Project[];
    invoices: Invoice[];
    payments: PaymentRecord[];
    tasks: TaskItem[];
    followUps?: FollowUpItem[];
    leadIntelMap?: Map<string, LeadIntelligence>;
    dateFilter?: AnalyticsDateFilter;
  },
  now = new Date(),
): BusinessAnalyticsSummary {
  const inquiries = params.inquiries ?? [];
  const followUps = params.followUps ?? [];
  const { clients, projects, invoices, payments, tasks, leadIntelMap } = params;

  const filter = params.dateFilter ?? createDefaultDateFilter(now);
  const bounds = resolveDateBounds(filter, now);

  const filteredInquiries = inquiries.filter((inq) =>
    isDateWithin(inq.createdAt, bounds.start, bounds.end),
  );
  const filteredClients = clients.filter((c) =>
    isDateWithin(c.createdAt, bounds.start, bounds.end),
  );
  const filteredInvoices = invoices.filter((inv) =>
    isDateWithin(
      resolveRecordDate(inv.issueDate, inv.createdAt),
      bounds.start,
      bounds.end,
    ),
  );
  const filteredPayments = payments.filter((pay) =>
    isDateWithin(
      resolveRecordDate(pay.paymentDate, pay.createdAt),
      bounds.start,
      bounds.end,
    ),
  );

  // Inquiries & Conversion Metrics
  const linkedClientInquiryIds = new Set(
    clients.map((c) => c.sourceInquiryId).filter((id): id is string => Boolean(id)),
  );
  const convertedLeads = filteredInquiries.filter((inq) =>
    linkedClientInquiryIds.has(inq.id),
  ).length;
  const conversionRate =
    filteredInquiries.length > 0
      ? Math.round((convertedLeads / filteredInquiries.length) * 1000) / 10
      : 0;

  let unansweredInquiries = 0;
  let highPriorityInquiries = 0;
  for (const inq of filteredInquiries) {
    const intel = leadIntelMap?.get(inq.id);
    if (intel?.isUnanswered) unansweredInquiries += 1;
    if (intel?.priority === 'High') highPriorityInquiries += 1;
  }

  // Projects
  const activeProjects = projects.filter(
    (p) => p.status === 'In Progress' || p.status === 'Under Review',
  ).length;
  const completedProjects = projects.filter(
    (p) => p.status === 'Completed',
  ).length;
  const pendingProjects = projects.filter((p) => p.status === 'Pending').length;

  // Billing & Collections (respecting date filter for invoiced & received totals;
  // outstanding balances reflects open invoices in filtered set)
  const activeFilteredInvoices = filteredInvoices.filter(
    (inv) => inv.status !== 'Cancelled',
  );
  const totalInvoicedAmount = activeFilteredInvoices.reduce(
    (sum, inv) => sum + inv.total,
    0,
  );
  const totalRecordedPayments = filteredPayments.reduce(
    (sum, p) => sum + p.amount,
    0,
  );
  const paidByInvoice = buildPaidByInvoiceMap(payments);
  const outstandingBalances = activeFilteredInvoices.reduce(
    (sum, inv) =>
      sum + computeOutstandingBalanceFromPaid(inv, paidByInvoice.get(inv.id) ?? 0),
    0,
  );

  let overdueInvoices = 0;
  for (const inv of invoices) {
    if (isInvoiceOverdueFromPaid(inv, paidByInvoice.get(inv.id) ?? 0, now)) {
      overdueInvoices += 1;
    }
  }

  const overdueTasks = tasks.filter((t) => isTaskOverdue(t, now)).length;
  const overdueFollowUps = followUps.filter((f) =>
    isFollowUpOverdue(f, now),
  ).length;
  const dueTodayFollowUps = followUps.filter((f) =>
    isFollowUpDueToday(f, now),
  ).length;

  // Period-over-Period Growth Indicators
  const currentWindowStart =
    bounds.start ??
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
  const currentWindowEnd = bounds.end ?? now;

  const currInquiriesCount = inquiries.filter((inq) =>
    isDateWithin(inq.createdAt, currentWindowStart, currentWindowEnd),
  ).length;
  const prevInquiriesCount = inquiries.filter((inq) =>
    isDateWithin(inq.createdAt, bounds.prevStart, bounds.prevEnd),
  ).length;

  const currClientsCount = clients.filter((c) =>
    isDateWithin(c.createdAt, currentWindowStart, currentWindowEnd),
  ).length;
  const prevClientsCount = clients.filter((c) =>
    isDateWithin(c.createdAt, bounds.prevStart, bounds.prevEnd),
  ).length;

  const currPaymentsSum = payments
    .filter((p) =>
      isDateWithin(
        resolveRecordDate(p.paymentDate, p.createdAt),
        currentWindowStart,
        currentWindowEnd,
      ),
    )
    .reduce((sum, p) => sum + p.amount, 0);
  const prevPaymentsSum = payments
    .filter((p) =>
      isDateWithin(
        resolveRecordDate(p.paymentDate, p.createdAt),
        bounds.prevStart,
        bounds.prevEnd,
      ),
    )
    .reduce((sum, p) => sum + p.amount, 0);

  // Monthly Revenue & Collections (Trailing 6 months)
  const months = getLastSixMonths(now);
  const invoicedByMonth = new Map<string, number>();
  const paymentsByMonth = new Map<string, number>();

  for (const inv of activeFilteredInvoices) {
    const key = extractMonthKey(inv.issueDate, inv.createdAt);
    if (key) {
      invoicedByMonth.set(key, (invoicedByMonth.get(key) ?? 0) + inv.total);
    }
  }

  for (const pay of filteredPayments) {
    const key = extractMonthKey(pay.paymentDate, pay.createdAt);
    if (key) {
      paymentsByMonth.set(key, (paymentsByMonth.get(key) ?? 0) + pay.amount);
    }
  }

  const monthlyInvoiced: MonthlyBucket[] = months.map((m) => ({
    ...m,
    amount: Math.round((invoicedByMonth.get(m.monthKey) ?? 0) * 100) / 100,
  }));

  const monthlyPayments: MonthlyBucket[] = months.map((m) => ({
    ...m,
    amount: Math.round((paymentsByMonth.get(m.monthKey) ?? 0) * 100) / 100,
  }));

  const invoiceStatusCounts = new Map<InvoiceStatus, number>();
  for (const inv of filteredInvoices) {
    invoiceStatusCounts.set(inv.status, (invoiceStatusCounts.get(inv.status) ?? 0) + 1);
  }
  const invoiceDistribution: DistributionSlice<InvoiceStatus>[] = INVOICE_STATUSES.map(
    (status) => ({
      status,
      count: invoiceStatusCounts.get(status) ?? 0,
    }),
  );

  const projectStatusCounts = new Map<ProjectStatus, number>();
  for (const p of projects) {
    projectStatusCounts.set(p.status, (projectStatusCounts.get(p.status) ?? 0) + 1);
  }
  const projectDistribution: DistributionSlice<ProjectStatus>[] = PROJECT_STATUSES.map(
    (status) => ({
      status,
      count: projectStatusCounts.get(status) ?? 0,
    }),
  );

  // Inquiry Category Performance
  const categoryStats = new Map<
    LeadCategory,
    { total: number; converted: number }
  >();
  for (const cat of LEAD_CATEGORIES) {
    categoryStats.set(cat, { total: 0, converted: 0 });
  }
  for (const inq of filteredInquiries) {
    const cat = leadIntelMap?.get(inq.id)?.category ?? categorizeInquiry(inq);
    const bucket = categoryStats.get(cat) ?? { total: 0, converted: 0 };
    bucket.total += 1;
    if (linkedClientInquiryIds.has(inq.id)) {
      bucket.converted += 1;
    }
    categoryStats.set(cat, bucket);
  }

  const categoryPerformance: CategoryPerformanceRow[] = LEAD_CATEGORIES.map(
    (category) => {
      const entry = categoryStats.get(category) ?? { total: 0, converted: 0 };
      return {
        category,
        total: entry.total,
        converted: entry.converted,
        conversionRate:
          entry.total > 0
            ? Math.round((entry.converted / entry.total) * 100)
            : 0,
      };
    },
  );

  return {
    rangeLabel: bounds.rangeLabel,
    comparisonLabel: bounds.comparisonLabel,
    totalInquiries: filteredInquiries.length,
    newInquiriesInPeriod: currInquiriesCount,
    convertedLeads,
    conversionRate,
    unansweredInquiries,
    highPriorityInquiries,
    totalClients: clients.length,
    newClientsInPeriod: filteredClients.length,
    totalProjects: projects.length,
    activeProjects,
    completedProjects,
    pendingProjects,
    totalInvoices: filteredInvoices.length,
    totalInvoicedAmount: Math.round(totalInvoicedAmount * 100) / 100,
    totalRecordedPayments: Math.round(totalRecordedPayments * 100) / 100,
    outstandingBalances: Math.round(outstandingBalances * 100) / 100,
    overdueInvoices,
    overdueTasks,
    overdueFollowUps,
    dueTodayFollowUps,
    growth: {
      inquiries: buildGrowthMetric(currInquiriesCount, prevInquiriesCount),
      clients: buildGrowthMetric(currClientsCount, prevClientsCount),
      payments: buildGrowthMetric(
        Math.round(currPaymentsSum),
        Math.round(prevPaymentsSum),
      ),
    },
    monthlyInvoiced,
    monthlyPayments,
    invoiceDistribution,
    projectDistribution,
    categoryPerformance,
  };
}
