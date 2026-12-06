import type { ClientActivity } from '../types/activity';
import type { Client } from '../types/client';
import type { Invoice, PaymentRecord } from '../types/invoice';
import type { Project } from '../types/project';
import { formatCurrency } from '../utils/formatters';
import {
  buildPaidByInvoiceMap,
  computeOutstandingBalanceFromPaid,
} from './invoices';

export const DEFAULT_INACTIVITY_THRESHOLD_DAYS = 45;
const RETENTION_THRESHOLD_STORAGE_KEY = 'elevate_retention_inactivity_days_v1';

export function loadRetentionThresholdDays(): number {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_INACTIVITY_THRESHOLD_DAYS;
  }
  try {
    const raw = window.localStorage.getItem(RETENTION_THRESHOLD_STORAGE_KEY);
    if (!raw) return DEFAULT_INACTIVITY_THRESHOLD_DAYS;
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 1) {
      return DEFAULT_INACTIVITY_THRESHOLD_DAYS;
    }
    return Math.min(365, Math.round(num));
  } catch {
    return DEFAULT_INACTIVITY_THRESHOLD_DAYS;
  }
}

export function saveRetentionThresholdDays(days: number): number {
  const safe = Number.isFinite(days)
    ? Math.min(365, Math.max(1, Math.round(days)))
    : DEFAULT_INACTIVITY_THRESHOLD_DAYS;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(RETENTION_THRESHOLD_STORAGE_KEY, String(safe));
    } catch {
      // Ignore storage errors
    }
  }
  return safe;
}

export type ClientRetentionClassification = 'Returning' | 'First-Time';

export interface ClientRetentionProfile {
  client: Client;
  classification: ClientRetentionClassification;
  projectCount: number;
  activeProjectCount: number;
  invoiceCount: number;
  paidRevenue: number;
  outstandingBalance: number;
  activityLogCount: number;
  lastActivityDate: Date | null;
  lastActivitySource: string;
  daysSinceLastActivity: number | null;
  isInactive: boolean;
  engagementSummary: string;
  suggestedAction: string;
}

export interface ClientRetentionIntelligenceSummary {
  inactivityThresholdDays: number;
  totalClients: number;
  returningClientsCount: number;
  firstTimeClientsCount: number;
  repeatBusinessRate: number;
  inactiveClientsCount: number;
  activeClientsCount: number;
  totalHistoricalRevenue: number;
  averageClientRevenue: number;
  profiles: ClientRetentionProfile[];
}

function parseIsoToLocalDate(isoDate: string): Date | null {
  if (!isoDate) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const d = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    12,
    0,
    0,
  );
  return Number.isNaN(d.getTime()) ? null : d;
}

function pickLatestDate(
  candidates: Array<{ date: Date | null; source: string }>,
): { date: Date | null; source: string } {
  let latest: { date: Date | null; source: string } = {
    date: null,
    source: 'No activity recorded',
  };
  for (const cand of candidates) {
    if (!cand.date) continue;
    if (!latest.date || cand.date.getTime() > latest.date.getTime()) {
      latest = cand;
    }
  }
  return latest;
}

export function computeClientRetentionIntelligence(params: {
  clients: Client[];
  projects: Project[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  activities: ClientActivity[];
  inactivityDays?: number;
  now?: Date;
}): ClientRetentionIntelligenceSummary {
  const now = params.now ?? new Date();
  const inactivityThresholdDays =
    typeof params.inactivityDays === 'number' &&
    Number.isFinite(params.inactivityDays)
      ? Math.max(1, Math.round(params.inactivityDays))
      : DEFAULT_INACTIVITY_THRESHOLD_DAYS;

  const projectsByClient = new Map<string, Project[]>();
  for (const p of params.projects) {
    const arr = projectsByClient.get(p.clientId);
    if (arr) arr.push(p);
    else projectsByClient.set(p.clientId, [p]);
  }

  const invoicesByClient = new Map<string, Invoice[]>();
  for (const inv of params.invoices) {
    if (inv.status === 'Cancelled') continue;
    const arr = invoicesByClient.get(inv.clientId);
    if (arr) arr.push(inv);
    else invoicesByClient.set(inv.clientId, [inv]);
  }

  const paymentsByClient = new Map<string, PaymentRecord[]>();
  for (const pay of params.payments) {
    const arr = paymentsByClient.get(pay.clientId);
    if (arr) arr.push(pay);
    else paymentsByClient.set(pay.clientId, [pay]);
  }

  const activitiesByClient = new Map<string, ClientActivity[]>();
  for (const act of params.activities) {
    const arr = activitiesByClient.get(act.clientId);
    if (arr) arr.push(act);
    else activitiesByClient.set(act.clientId, [act]);
  }

  const paidByInvoice = buildPaidByInvoiceMap(params.payments);

  const profiles: ClientRetentionProfile[] = params.clients.map((client) => {
    const clientProjects = projectsByClient.get(client.id) ?? [];
    const clientInvoices = invoicesByClient.get(client.id) ?? [];
    const clientPayments = paymentsByClient.get(client.id) ?? [];
    const clientActivities = activitiesByClient.get(client.id) ?? [];

    let activeProjectCount = 0;
    for (const p of clientProjects) {
      if (p.status !== 'Completed') activeProjectCount += 1;
    }

    let paidSum = 0;
    for (const p of clientPayments) paidSum += p.amount;
    const paidRevenue = Math.round(paidSum);

    let outstandingSum = 0;
    for (const inv of clientInvoices) {
      outstandingSum += computeOutstandingBalanceFromPaid(
        inv,
        paidByInvoice.get(inv.id) ?? 0,
      );
    }
    const outstandingBalance = Math.round(outstandingSum);

    // Returning client strictly derived from repeat projects or multiple non-cancelled invoices
    const isReturning =
      clientProjects.length >= 2 || clientInvoices.length >= 2;
    const classification: ClientRetentionClassification = isReturning
      ? 'Returning'
      : 'First-Time';

    const dateCandidates: Array<{ date: Date | null; source: string }> = [
      { date: client.createdAt, source: 'Client added' },
      { date: client.updatedAt, source: 'Client profile updated' },
    ];

    for (const proj of clientProjects) {
      dateCandidates.push({
        date: parseIsoToLocalDate(proj.startDate) ?? proj.updatedAt ?? proj.createdAt,
        source: `Project: ${proj.projectName}`,
      });
    }
    for (const inv of clientInvoices) {
      dateCandidates.push({
        date: parseIsoToLocalDate(inv.issueDate) ?? inv.createdAt,
        source: `Invoice ${inv.invoiceNumber}`,
      });
    }
    for (const pay of clientPayments) {
      dateCandidates.push({
        date: parseIsoToLocalDate(pay.paymentDate) ?? pay.createdAt,
        source: `Payment recorded (${formatCurrency(pay.amount, pay.currency)})`,
      });
    }
    for (const act of clientActivities) {
      dateCandidates.push({
        date: parseIsoToLocalDate(act.activityDate) ?? act.createdAt,
        source: `${act.activityType}`,
      });
    }

    const latest = pickLatestDate(dateCandidates);
    const daysSinceLastActivity = latest.date
      ? Math.max(
          0,
          Math.floor(
            (now.getTime() - latest.date.getTime()) / (1000 * 60 * 60 * 24),
          ),
        )
      : null;

    const isInactive =
      daysSinceLastActivity !== null &&
      daysSinceLastActivity >= inactivityThresholdDays;

    const engagementSummary = `${clientProjects.length} project${
      clientProjects.length === 1 ? '' : 's'
    } · ${clientInvoices.length} invoice${
      clientInvoices.length === 1 ? '' : 's'
    } · ${clientActivities.length} logged touchpoint${
      clientActivities.length === 1 ? '' : 's'
    }`;

    let suggestedAction = 'Maintain periodic relationship check-in.';
    if (outstandingBalance > 0) {
      suggestedAction = `Follow up on ${formatCurrency(
        outstandingBalance,
      )} unpaid balance.`;
    } else if (isInactive) {
      suggestedAction = `No activity for ${daysSinceLastActivity}d — schedule a reactivation call or proposal check-in.`;
    } else if (classification === 'First-Time' && clientProjects.length > 0 && activeProjectCount === 0) {
      suggestedAction =
        'Project completed — propose support retainer or phase-2 upgrade package.';
    } else if (clientProjects.length === 0 && clientInvoices.length === 0) {
      suggestedAction =
        'Send tailored service quotation to convert client into an active project.';
    }

    return {
      client,
      classification,
      projectCount: clientProjects.length,
      activeProjectCount,
      invoiceCount: clientInvoices.length,
      paidRevenue,
      outstandingBalance,
      activityLogCount: clientActivities.length,
      lastActivityDate: latest.date,
      lastActivitySource: latest.source,
      daysSinceLastActivity,
      isInactive,
      engagementSummary,
      suggestedAction,
    };
  });

  // Sort: inactive clients or highest historical revenue first for clear visibility
  profiles.sort((a, b) => {
    if (a.isInactive !== b.isInactive) return a.isInactive ? -1 : 1;
    if (b.paidRevenue !== a.paidRevenue) return b.paidRevenue - a.paidRevenue;
    return (b.daysSinceLastActivity ?? 0) - (a.daysSinceLastActivity ?? 0);
  });

  const totalClients = profiles.length;
  const returningClientsCount = profiles.filter(
    (p) => p.classification === 'Returning',
  ).length;
  const firstTimeClientsCount = totalClients - returningClientsCount;
  const repeatBusinessRate =
    totalClients > 0
      ? Math.round((returningClientsCount / totalClients) * 1000) / 10
      : 0;
  const inactiveClientsCount = profiles.filter((p) => p.isInactive).length;
  const activeClientsCount = totalClients - inactiveClientsCount;
  const totalHistoricalRevenue = Math.round(
    profiles.reduce((sum, p) => sum + p.paidRevenue, 0),
  );
  const averageClientRevenue =
    totalClients > 0 ? Math.round(totalHistoricalRevenue / totalClients) : 0;

  return {
    inactivityThresholdDays,
    totalClients,
    returningClientsCount,
    firstTimeClientsCount,
    repeatBusinessRate,
    inactiveClientsCount,
    activeClientsCount,
    totalHistoricalRevenue,
    averageClientRevenue,
    profiles,
  };
}
