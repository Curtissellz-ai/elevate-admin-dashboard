import {
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  AUTHORIZED_ADMIN_UID,
  CLIENT_ACTIVITIES_COLLECTION,
  db,
} from '../lib/firebase';
import type { ActivityType, ClientActivityInput } from '../types/activity';
import type {
  AutomationRuleConfig,
  FollowUpItem,
  LeadIntelligence,
  NotificationItem,
} from '../types/automation';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';
import type { Invoice, PaymentRecord } from '../types/invoice';
import type { TaskItem } from '../types/task';
import { formatCalendarDate, formatCurrency, getTodayIsoDate } from '../utils/formatters';
import {
  createFollowUpIdempotently,
  isFollowUpDueToday,
  isFollowUpOverdue,
  mapTaskToFollowUpItem,
} from './followUps';
import {
  buildPaidByInvoiceMap,
  computeOutstandingBalance,
  computeOutstandingBalanceFromPaid,
  isInvoiceOverdueFromPaid,
} from './invoices';
import { normalizeIsoDateField } from './projects';
import { isTaskOverdue } from './tasks';

const DISMISSED_AUTO_INQUIRY_KEY = 'elevate_dismissed_auto_inquiry_fu_v1';

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

export function getDismissedAutoInquiryIds(): Set<string> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return new Set();
  }
  try {
    const raw = window.localStorage.getItem(DISMISSED_AUTO_INQUIRY_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function markAutoInquiryDismissed(inquiryId: string): void {
  if (!inquiryId || typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const set = getDismissedAutoInquiryIds();
    set.add(inquiryId);
    window.localStorage.setItem(
      DISMISSED_AUTO_INQUIRY_KEY,
      JSON.stringify(Array.from(set).slice(-500)),
    );
  } catch {
    // Ignore storage errors
  }
}

/**
 * Atomically logs a Client Activity entry using a deterministic document ID.
 * Ensures repeated actions or retries never create duplicate activity history entries.
 */
export async function logClientActivityIdempotently(
  deterministicDocId: string,
  input: ClientActivityInput,
): Promise<boolean> {
  assertAuthorizedAdmin();
  if (!input.clientId.trim() || !input.description.trim()) {
    return false;
  }

  const activityRef = doc(db, CLIENT_ACTIVITIES_COLLECTION, deterministicDocId);
  let created = false;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(activityRef);
    if (snap.exists()) {
      created = false;
      return;
    }

    tx.set(activityRef, {
      clientId: input.clientId.trim(),
      projectId: input.projectId?.trim() || null,
      activityType: input.activityType,
      description: input.description.trim().slice(0, 4000),
      activityDate: normalizeIsoDateField(input.activityDate) || getTodayIsoDate(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    created = true;
  });

  return created;
}

export function buildAutoInquiryFollowUpDocId(inquiryId: string): string {
  return `fu_inq_${inquiryId.trim()}`;
}

export function buildAutoInvoiceFollowUpDocId(invoiceId: string): string {
  return `fu_inv_${invoiceId.trim()}`;
}

export async function ensureAutoFollowUpForInquiry(
  inquiry: Inquiry,
  existingFollowUps: FollowUpItem[],
  config: AutomationRuleConfig,
  priorityOverride?: 'Low' | 'Medium' | 'High',
): Promise<{ created: boolean; id: string }> {
  const docId = buildAutoInquiryFollowUpDocId(inquiry.id);

  // Fast client-side deduplication check before touching Firestore
  const alreadyLinked = existingFollowUps.some(
    (fu) =>
      fu.id === docId ||
      fu.dedupeKey === docId ||
      (fu.inquiryId === inquiry.id && fu.status !== 'Completed'),
  );
  if (alreadyLinked) {
    return { created: false, id: docId };
  }

  const dueDate = getTodayIsoDate();
  const businessLabel =
    inquiry.business && inquiry.business !== '—' ? ` (${inquiry.business})` : '';

  return createFollowUpIdempotently(docId, {
    title: `Follow up: ${inquiry.name}${businessLabel}`,
    notes: `Auto-scheduled follow-up for incoming inquiry from ${inquiry.name}${
      inquiry.email ? ` <${inquiry.email}>` : ''
    }.`,
    clientId: null,
    projectId: null,
    inquiryId: inquiry.id,
    sourceKind: 'inquiry',
    dedupeKey: docId,
    priority: priorityOverride ?? 'Medium',
    status: 'To Do',
    dueDate,
    dueTime: config.defaultFollowUpTime || '09:00',
  });
}

export async function ensureAutoFollowUpForOverdueInvoice(
  invoice: Invoice,
  client: Client | null,
  existingFollowUps: FollowUpItem[],
  payments: PaymentRecord[],
  defaultTime = '10:00',
): Promise<{ created: boolean; id: string }> {
  const docId = buildAutoInvoiceFollowUpDocId(invoice.id);
  const alreadyExists = existingFollowUps.some(
    (fu) =>
      fu.id === docId ||
      fu.dedupeKey === docId ||
      (fu.invoiceId === invoice.id && fu.status !== 'Completed'),
  );
  if (alreadyExists) {
    return { created: false, id: docId };
  }

  const outstanding = computeOutstandingBalance(invoice, payments);
  const clientLabel = client ? client.fullName : 'Client';

  return createFollowUpIdempotently(docId, {
    title: `Overdue invoice follow-up: ${invoice.invoiceNumber} (${clientLabel})`,
    notes: `Follow up on overdue balance of ${formatCurrency(
      outstanding,
      invoice.currency,
    )} (due ${formatCalendarDate(invoice.dueDate)}).`,
    clientId: invoice.clientId || null,
    projectId: invoice.projectId || null,
    inquiryId: null,
    invoiceId: invoice.id,
    sourceKind: 'invoice',
    dedupeKey: docId,
    priority: 'High',
    status: 'To Do',
    dueDate: getTodayIsoDate(),
    dueTime: defaultTime,
  });
}

export async function runPendingInquiryFollowUpAutomation(params: {
  inquiries: Inquiry[];
  tasks: TaskItem[];
  linkedClientsByInquiryId: Map<string, Client>;
  leadIntelMap: Map<string, LeadIntelligence>;
  config: AutomationRuleConfig;
  sessionAttemptedIds: Set<string>;
}): Promise<number> {
  if (!params.config.autoCreateInquiryFollowUp) {
    return 0;
  }

  const followUps = params.tasks
    .map(mapTaskToFollowUpItem)
    .filter((f): f is FollowUpItem => Boolean(f));
  const dismissedIds = getDismissedAutoInquiryIds();
  const existingTaskIds = new Set(params.tasks.map((t) => t.id));
  const followUpInquiryIds = new Set<string>();
  for (const fu of followUps) {
    if (fu.inquiryId) followUpInquiryIds.add(fu.inquiryId);
  }
  let createdCount = 0;

  for (const inquiry of params.inquiries) {
    if (inquiry.status !== 'Pending') continue;
    if (params.linkedClientsByInquiryId.has(inquiry.id)) continue;
    if (dismissedIds.has(inquiry.id)) continue;
    if (params.sessionAttemptedIds.has(inquiry.id)) continue;

    const docId = buildAutoInquiryFollowUpDocId(inquiry.id);
    const hasTaskAlready =
      existingTaskIds.has(docId) || followUpInquiryIds.has(inquiry.id);

    params.sessionAttemptedIds.add(inquiry.id);
    if (hasTaskAlready) continue;

    const intel = params.leadIntelMap.get(inquiry.id);
    try {
      const result = await ensureAutoFollowUpForInquiry(
        inquiry,
        followUps,
        params.config,
        intel?.priority ?? 'Medium',
      );
      if (result.created) {
        createdCount += 1;
      }
    } catch {
      // Allow retry on transient network error
      params.sessionAttemptedIds.delete(inquiry.id);
    }
  }

  return createdCount;
}

export async function logKeyBusinessActivity(params: {
  eventKey: string;
  clientId: string;
  projectId?: string | null;
  activityType: ActivityType;
  description: string;
  activityDate?: string;
}): Promise<boolean> {
  const safeDocId = `act_${params.eventKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  return logClientActivityIdempotently(safeDocId, {
    clientId: params.clientId,
    projectId: params.projectId ?? null,
    activityType: params.activityType,
    description: params.description,
    activityDate: params.activityDate ?? getTodayIsoDate(),
  });
}

export function buildNotificationFeed(params: {
  followUps: FollowUpItem[];
  tasks: TaskItem[];
  inquiries: Inquiry[];
  leadIntelMap: Map<string, LeadIntelligence>;
  invoices: Invoice[];
  payments: PaymentRecord[];
  clients: Client[];
  now?: Date;
}): NotificationItem[] {
  const now = params.now ?? new Date();
  const notifications: NotificationItem[] = [];
  const clientMap = new Map(params.clients.map((c) => [c.id, c]));

  // 1. Overdue Follow-Ups
  for (const fu of params.followUps) {
    if (isFollowUpOverdue(fu, now)) {
      const client = fu.clientId ? clientMap.get(fu.clientId) : null;
      notifications.push({
        id: `notif_fu_overdue_${fu.id}`,
        severity: 'urgent',
        category: 'follow-up',
        title: `Overdue follow-up: ${fu.title}`,
        description: client
          ? `Client: ${client.fullName} · Scheduled ${formatCalendarDate(fu.dueDate)}${
              fu.dueTime ? ` at ${fu.dueTime}` : ''
            }`
          : `Scheduled ${formatCalendarDate(fu.dueDate)}${
              fu.dueTime ? ` at ${fu.dueTime}` : ''
            }`,
        dateLabel: formatCalendarDate(fu.dueDate),
        targetView: 'follow-ups',
        entityId: fu.id,
      });
    } else if (isFollowUpDueToday(fu, now)) {
      notifications.push({
        id: `notif_fu_today_${fu.id}`,
        severity: 'warning',
        category: 'follow-up',
        title: `Due today: ${fu.title}`,
        description: fu.dueTime
          ? `Scheduled today at ${fu.dueTime}`
          : 'Scheduled for today',
        dateLabel: 'Today',
        targetView: 'follow-ups',
        entityId: fu.id,
      });
    }
  }

  // 2. Unanswered High-Priority / SLA Breached Inquiries
  for (const inquiry of params.inquiries) {
    const intel = params.leadIntelMap.get(inquiry.id);
    if (!intel) continue;
    if (intel.isUnanswered) {
      notifications.push({
        id: `notif_inq_unanswered_${inquiry.id}`,
        severity: intel.priority === 'High' ? 'urgent' : 'warning',
        category: 'inquiry',
        title: `Unanswered ${intel.priority.toLowerCase()}-priority lead: ${inquiry.name}`,
        description: `${intel.category} · Waiting ${intel.hoursWaiting}h (Score ${intel.score}/100)`,
        dateLabel: `${intel.hoursWaiting}h waiting`,
        targetView: 'inquiries',
        entityId: inquiry.id,
      });
    } else if (
      inquiry.status === 'Pending' &&
      intel.priority === 'High' &&
      !intel.isConverted
    ) {
      notifications.push({
        id: `notif_inq_high_${inquiry.id}`,
        severity: 'info',
        category: 'inquiry',
        title: `High-priority inquiry: ${inquiry.name}`,
        description: `${intel.category} · Score ${intel.score}/100`,
        dateLabel: 'Pending',
        targetView: 'inquiries',
        entityId: inquiry.id,
      });
    }
  }

  // 3. Overdue Invoices (pre-indexed O(I + P) payment map)
  const paidByInvoice = buildPaidByInvoiceMap(params.payments);
  for (const inv of params.invoices) {
    const paidAmount = paidByInvoice.get(inv.id) ?? 0;
    if (isInvoiceOverdueFromPaid(inv, paidAmount, now)) {
      const client = clientMap.get(inv.clientId);
      const balance = computeOutstandingBalanceFromPaid(inv, paidAmount);
      notifications.push({
        id: `notif_inv_overdue_${inv.id}`,
        severity: 'urgent',
        category: 'invoice',
        title: `Overdue invoice ${inv.invoiceNumber}`,
        description: `${client?.fullName ?? 'Client'} · Balance ${formatCurrency(
          balance,
          inv.currency,
        )}`,
        dateLabel: formatCalendarDate(inv.dueDate),
        targetView: 'invoices',
        entityId: inv.id,
      });
    }
  }

  // 4. Non-follow-up overdue tasks
  const followUpIds = new Set(params.followUps.map((f) => f.id));
  for (const task of params.tasks) {
    if (!followUpIds.has(task.id) && isTaskOverdue(task, now)) {
      notifications.push({
        id: `notif_task_overdue_${task.id}`,
        severity: 'warning',
        category: 'task',
        title: `Overdue task: ${task.title}`,
        description: `Due ${formatCalendarDate(task.dueDate)} · Priority ${task.priority}`,
        dateLabel: formatCalendarDate(task.dueDate),
        targetView: 'tasks',
        entityId: task.id,
      });
    }
  }

  // 5. Recent conversions (last 7 days)
  const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  for (const client of params.clients) {
    if (
      client.sourceInquiryId &&
      client.createdAt &&
      client.createdAt.getTime() >= sevenDaysAgoMs
    ) {
      notifications.push({
        id: `notif_conv_${client.id}`,
        severity: 'info',
        category: 'conversion',
        title: `Lead converted: ${client.fullName}`,
        description: client.businessName
          ? `${client.businessName} added to Client Directory`
          : 'Converted from inquiry to client record',
        dateLabel: 'Converted',
        targetView: 'clients',
        entityId: client.id,
      });
    }
  }

  const severityRank: Record<NotificationItem['severity'], number> = {
    urgent: 0,
    warning: 1,
    info: 2,
  };

  return notifications.sort(
    (a, b) => severityRank[a.severity] - severityRank[b.severity],
  );
}
