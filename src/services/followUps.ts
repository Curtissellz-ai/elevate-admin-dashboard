import {
  doc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  AUTHORIZED_ADMIN_UID,
  db,
  TASKS_COLLECTION,
} from '../lib/firebase';
import type {
  FollowUpInput,
  FollowUpItem,
  FollowUpMetadata,
  FollowUpSourceKind,
} from '../types/automation';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskItem,
  type TaskPriority,
} from '../types/task';
import { getTodayIsoDate } from '../utils/formatters';
import { isValidIsoDateString, normalizeIsoDateField } from './projects';
import { createTask, updateTask } from './tasks';

const FOLLOWUP_MARKER_PREFIX = '[[ELEVATE_FU:';
const FOLLOWUP_MARKER_SUFFIX = ']]';
const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

export function isValidTimeString(value: string): boolean {
  return TIME_24H_REGEX.test(value.trim());
}

/**
 * Parses structured follow-up metadata stored cleanly at the end of a task's description.
 * Keeps tasks 100% compatible with existing Firestore security rules without adding schema fields.
 */
export function parseTaskFollowUpMeta(description: string): {
  cleanNotes: string;
  meta: FollowUpMetadata;
} {
  const raw = typeof description === 'string' ? description : '';
  const markerStart = raw.lastIndexOf(FOLLOWUP_MARKER_PREFIX);
  if (markerStart === -1) {
    return {
      cleanNotes: raw.trim(),
      meta: {
        isFollowUp: false,
        dueTime: '',
        inquiryId: null,
        invoiceId: null,
        sourceKind: 'manual',
        dedupeKey: null,
      },
    };
  }

  const markerEnd = raw.indexOf(FOLLOWUP_MARKER_SUFFIX, markerStart);
  if (markerEnd === -1) {
    return {
      cleanNotes: raw.trim(),
      meta: {
        isFollowUp: false,
        dueTime: '',
        inquiryId: null,
        invoiceId: null,
        sourceKind: 'manual',
        dedupeKey: null,
      },
    };
  }

  const payload = raw
    .slice(markerStart + FOLLOWUP_MARKER_PREFIX.length, markerEnd)
    .trim();
  const cleanNotes = `${raw.slice(0, markerStart)} ${raw.slice(markerEnd + FOLLOWUP_MARKER_SUFFIX.length)}`.trim();

  let dueTime = '';
  let inquiryId: string | null = null;
  let invoiceId: string | null = null;
  let sourceKind: FollowUpSourceKind = 'manual';
  let dedupeKey: string | null = null;

  for (const part of payload.split('|')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (!val) continue;

    if (key === 'time' && isValidTimeString(val)) {
      dueTime = val;
    } else if (key === 'inquiryId') {
      inquiryId = val;
    } else if (key === 'invoiceId') {
      invoiceId = val;
    } else if (
      key === 'source' &&
      (val === 'inquiry' || val === 'client' || val === 'invoice' || val === 'manual')
    ) {
      sourceKind = val;
    } else if (key === 'key') {
      dedupeKey = val;
    }
  }

  return {
    cleanNotes,
    meta: {
      isFollowUp: true,
      dueTime,
      inquiryId,
      invoiceId,
      sourceKind,
      dedupeKey,
    },
  };
}

export function stripFollowUpMeta(description: string): string {
  return parseTaskFollowUpMeta(description).cleanNotes;
}

export function formatTaskWithFollowUpMeta(
  notes: string,
  meta: Omit<FollowUpMetadata, 'isFollowUp'>,
): string {
  const cleanedNotes = stripFollowUpMeta(notes).trim();
  const tokens: string[] = [];

  if (meta.dueTime && isValidTimeString(meta.dueTime)) {
    tokens.push(`time=${meta.dueTime.trim()}`);
  }
  if (meta.sourceKind) {
    tokens.push(`source=${meta.sourceKind}`);
  }
  if (meta.inquiryId?.trim()) {
    tokens.push(`inquiryId=${meta.inquiryId.trim()}`);
  }
  if (meta.invoiceId?.trim()) {
    tokens.push(`invoiceId=${meta.invoiceId.trim()}`);
  }
  if (meta.dedupeKey?.trim()) {
    tokens.push(`key=${meta.dedupeKey.trim()}`);
  }

  const marker = `${FOLLOWUP_MARKER_PREFIX}${tokens.join('|')}${FOLLOWUP_MARKER_SUFFIX}`;
  if (!cleanedNotes) {
    return marker;
  }

  const maxNotesLength = 4000 - marker.length - 2;
  const truncatedNotes =
    cleanedNotes.length > maxNotesLength
      ? cleanedNotes.slice(0, Math.max(0, maxNotesLength))
      : cleanedNotes;

  return `${truncatedNotes}\n\n${marker}`;
}

export function mapTaskToFollowUpItem(task: TaskItem): FollowUpItem | null {
  const { cleanNotes, meta } = parseTaskFollowUpMeta(task.description);
  const titleLooksLikeFollowUp = /^follow[\s-]?up[:\s-]/i.test(task.title);
  if (!meta.isFollowUp && !titleLooksLikeFollowUp) {
    return null;
  }

  const inferredSource: FollowUpSourceKind = meta.isFollowUp
    ? meta.sourceKind
    : task.clientId
      ? 'client'
      : 'manual';

  return {
    id: task.id,
    title: task.title,
    notes: cleanNotes,
    clientId: task.clientId,
    projectId: task.projectId,
    inquiryId: meta.inquiryId,
    invoiceId: meta.invoiceId,
    sourceKind: inferredSource,
    dedupeKey: meta.dedupeKey,
    priority: task.priority,
    status: task.status,
    dueDate: task.dueDate,
    dueTime: meta.dueTime,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

export function extractFollowUpsFromTasks(tasks: TaskItem[]): FollowUpItem[] {
  const items: FollowUpItem[] = [];
  for (const task of tasks) {
    const mapped = mapTaskToFollowUpItem(task);
    if (mapped) {
      items.push(mapped);
    }
  }
  return sortFollowUps(items);
}

export function sortFollowUps(items: FollowUpItem[]): FollowUpItem[] {
  return [...items].sort((a, b) => {
    if (a.status === 'Completed' && b.status !== 'Completed') return 1;
    if (a.status !== 'Completed' && b.status === 'Completed') return -1;
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    if (a.dueTime && b.dueTime && a.dueTime !== b.dueTime) {
      return a.dueTime.localeCompare(b.dueTime);
    }
    const timeA = (a.updatedAt ?? a.createdAt)?.getTime() ?? 0;
    const timeB = (b.updatedAt ?? b.createdAt)?.getTime() ?? 0;
    return timeB - timeA;
  });
}

export function validateFollowUpInput(
  input: FollowUpInput,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  const dueDate = input.dueDate.trim();
  const dueTime = input.dueTime.trim();
  const notes = input.notes.trim();

  if (!title) {
    errors.title = 'Follow-up title is required.';
  } else if (title.length > 160) {
    errors.title = 'Title must be 160 characters or fewer.';
  }

  if (!dueDate || !isValidIsoDateString(dueDate)) {
    errors.dueDate = 'Follow-up date is required (YYYY-MM-DD).';
  }

  if (dueTime && !isValidTimeString(dueTime)) {
    errors.dueTime = 'Follow-up time must use 24-hour HH:MM format.';
  }

  if (!TASK_PRIORITIES.includes(input.priority)) {
    errors.priority = 'Select a valid priority level.';
  }

  if (!TASK_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid follow-up status.';
  }

  if (!input.clientId?.trim() && !input.inquiryId?.trim()) {
    errors.target = 'Link this follow-up to either an inquiry or a client.';
  }

  if (notes.length > 3600) {
    errors.notes = 'Follow-up notes must be 3,600 characters or fewer.';
  }

  return errors;
}

export function isFollowUpOverdue(
  followUp: Pick<FollowUpItem, 'dueDate' | 'dueTime' | 'status'>,
  now = new Date(),
): boolean {
  if (!followUp.dueDate || followUp.status === 'Completed') return false;
  const todayIso = getTodayIsoDate(now);
  if (followUp.dueDate < todayIso) return true;
  if (followUp.dueDate > todayIso) return false;
  if (!followUp.dueTime || !isValidTimeString(followUp.dueTime)) {
    return false;
  }
  const nowHours = String(now.getHours()).padStart(2, '0');
  const nowMinutes = String(now.getMinutes()).padStart(2, '0');
  return followUp.dueTime < `${nowHours}:${nowMinutes}`;
}

export function isFollowUpDueToday(
  followUp: Pick<FollowUpItem, 'dueDate' | 'status'>,
  now = new Date(),
): boolean {
  if (!followUp.dueDate || followUp.status === 'Completed') return false;
  return followUp.dueDate === getTodayIsoDate(now);
}

export function isFollowUpUpcoming(
  followUp: Pick<FollowUpItem, 'dueDate' | 'dueTime' | 'status'>,
  now = new Date(),
): boolean {
  if (!followUp.dueDate || followUp.status === 'Completed') return false;
  return !isFollowUpOverdue(followUp, now);
}

export function formatTime24ToDisplay(time24: string): string {
  if (!time24 || !isValidTimeString(time24)) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export async function createFollowUp(input: FollowUpInput): Promise<string> {
  assertAuthorizedAdmin();
  const errors = validateFollowUpInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const sourceKind: FollowUpSourceKind =
    input.sourceKind ??
    (input.invoiceId
      ? 'invoice'
      : input.inquiryId
        ? 'inquiry'
        : input.clientId
          ? 'client'
          : 'manual');

  const packedDescription = formatTaskWithFollowUpMeta(input.notes, {
    dueTime: input.dueTime.trim(),
    inquiryId: input.inquiryId?.trim() || null,
    invoiceId: input.invoiceId?.trim() || null,
    sourceKind,
    dedupeKey: input.dedupeKey?.trim() || null,
  });

  return createTask({
    title: input.title.trim(),
    description: packedDescription,
    clientId: input.clientId?.trim() || null,
    projectId: input.projectId?.trim() || null,
    priority: input.priority as TaskPriority,
    status: input.status,
    startDate: getTodayIsoDate(),
    dueDate: normalizeIsoDateField(input.dueDate),
  });
}

export async function updateFollowUp(
  followUpId: string,
  input: FollowUpInput,
  existingStartDate = '',
): Promise<void> {
  assertAuthorizedAdmin();
  const errors = validateFollowUpInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const sourceKind: FollowUpSourceKind =
    input.sourceKind ??
    (input.invoiceId
      ? 'invoice'
      : input.inquiryId
        ? 'inquiry'
        : input.clientId
          ? 'client'
          : 'manual');

  const packedDescription = formatTaskWithFollowUpMeta(input.notes, {
    dueTime: input.dueTime.trim(),
    inquiryId: input.inquiryId?.trim() || null,
    invoiceId: input.invoiceId?.trim() || null,
    sourceKind,
    dedupeKey: input.dedupeKey?.trim() || null,
  });

  await updateTask(followUpId, {
    title: input.title.trim(),
    description: packedDescription,
    clientId: input.clientId?.trim() || null,
    projectId: input.projectId?.trim() || null,
    priority: input.priority,
    status: input.status,
    startDate: existingStartDate || getTodayIsoDate(),
    dueDate: normalizeIsoDateField(input.dueDate),
  });
}

export async function updateFollowUpStatus(
  followUpId: string,
  status: FollowUpItem['status'],
): Promise<void> {
  assertAuthorizedAdmin();
  if (!TASK_STATUSES.includes(status)) {
    throw new Error('Select a valid follow-up status.');
  }
  await updateDoc(doc(db, TASKS_COLLECTION, followUpId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Creates a follow-up task using an atomic deterministic document ID inside a Firestore transaction.
 * Guarantees duplicate follow-ups are never created even under repeated triggers or concurrent clicks.
 */
export async function createFollowUpIdempotently(
  deterministicDocId: string,
  input: FollowUpInput,
): Promise<{ created: boolean; id: string }> {
  assertAuthorizedAdmin();
  const errors = validateFollowUpInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const sourceKind: FollowUpSourceKind =
    input.sourceKind ??
    (input.invoiceId
      ? 'invoice'
      : input.inquiryId
        ? 'inquiry'
        : input.clientId
          ? 'client'
          : 'manual');

  const packedDescription = formatTaskWithFollowUpMeta(input.notes, {
    dueTime: input.dueTime.trim(),
    inquiryId: input.inquiryId?.trim() || null,
    invoiceId: input.invoiceId?.trim() || null,
    sourceKind,
    dedupeKey: input.dedupeKey?.trim() || deterministicDocId,
  });

  const taskRef = doc(db, TASKS_COLLECTION, deterministicDocId);
  let created = false;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(taskRef);
    if (snap.exists()) {
      created = false;
      return;
    }

    tx.set(taskRef, {
      title: input.title.trim().slice(0, 160),
      description: packedDescription,
      clientId: input.clientId?.trim() || null,
      projectId: input.projectId?.trim() || null,
      priority: input.priority,
      status: input.status,
      startDate: getTodayIsoDate(),
      dueDate: normalizeIsoDateField(input.dueDate),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    created = true;
  });

  return { created, id: deterministicDocId };
}
