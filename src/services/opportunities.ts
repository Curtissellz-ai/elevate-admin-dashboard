import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  AUTHORIZED_ADMIN_UID,
  db,
  OPPORTUNITIES_COLLECTION,
} from '../lib/firebase';
import type { Inquiry } from '../types/inquiry';
import {
  OPEN_OPPORTUNITY_STAGES,
  OPPORTUNITY_STAGES,
  type Opportunity,
  type OpportunityDateFilter,
  type OpportunityInput,
  type OpportunityStage,
  type OpportunityStageEvent,
} from '../types/opportunity';
import { TASK_PRIORITIES, type TaskPriority } from '../types/task';
import { getTodayIsoDate } from '../utils/formatters';
import { formatFirestoreError, parseCreatedAt } from './inquiries';
import { isValidIsoDateString, normalizeIsoDateField } from './projects';

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

export function normalizeOpportunityStage(raw: unknown): OpportunityStage {
  if (typeof raw !== 'string') return 'New Lead';
  const normalized = raw.trim().toLowerCase();
  const found = OPPORTUNITY_STAGES.find((s) => s.toLowerCase() === normalized);
  return found ?? 'New Lead';
}

function normalizePriority(raw: unknown): TaskPriority {
  if (typeof raw !== 'string') return 'Medium';
  const found = TASK_PRIORITIES.find(
    (p) => p.toLowerCase() === raw.trim().toLowerCase(),
  );
  return found ?? 'Medium';
}

export function validateOpportunityInput(
  input: OpportunityInput,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  const expectedCloseDate = input.expectedCloseDate.trim();
  const currency = input.currency.trim().toUpperCase();

  if (!title) {
    errors.title = 'Opportunity title is required.';
  } else if (title.length > 160) {
    errors.title = 'Title must be 160 characters or fewer.';
  }

  if (!OPPORTUNITY_STAGES.includes(input.stage)) {
    errors.stage = 'Select a valid pipeline stage.';
  }

  if (!Number.isFinite(input.value) || input.value < 0) {
    errors.value = 'Opportunity value must be 0 or greater.';
  }

  if (!currency || currency.length > 10) {
    errors.currency = 'Enter a valid currency code (e.g. UGX).';
  }

  if (expectedCloseDate && !isValidIsoDateString(expectedCloseDate)) {
    errors.expectedCloseDate = 'Expected closing date must use YYYY-MM-DD format.';
  }

  if (!TASK_PRIORITIES.includes(input.priority)) {
    errors.priority = 'Select a valid priority.';
  }

  if (input.sourceChannel.trim().length > 80) {
    errors.sourceChannel = 'Source channel must be 80 characters or fewer.';
  }

  const inquiryId = input.inquiryId?.trim() || '';
  if (inquiryId.length > 128) {
    errors.inquiryId = 'Linked inquiry ID must be 128 characters or fewer.';
  }

  const clientId = input.clientId?.trim() || '';
  if (clientId.length > 128) {
    errors.clientId = 'Linked client ID must be 128 characters or fewer.';
  }

  const serviceId = input.serviceId?.trim() || '';
  if (serviceId.length > 128) {
    errors.serviceId = 'Target service ID must be 128 characters or fewer.';
  }

  const campaignId = input.campaignId?.trim() || '';
  if (campaignId.length > 128) {
    errors.campaignId = 'Attributed campaign ID must be 128 characters or fewer.';
  }

  if (input.notes.trim().length > 4000) {
    errors.notes = 'Notes must be 4,000 characters or fewer.';
  }

  if (input.lostReason.trim().length > 500) {
    errors.lostReason = 'Lost reason must be 500 characters or fewer.';
  }

  return errors;
}

export function resolveUpdatedOpportunityInquiryId(
  existingInquiryId: string | null | undefined,
  requestedInquiryId: string | null | undefined,
): string | null {
  const locked =
    typeof existingInquiryId === 'string' && existingInquiryId.trim()
      ? existingInquiryId.trim()
      : null;
  if (locked) {
    return locked;
  }
  return typeof requestedInquiryId === 'string' && requestedInquiryId.trim()
    ? requestedInquiryId.trim()
    : null;
}

function mapOpportunityDoc(
  id: string,
  data: Record<string, unknown>,
): Opportunity {
  const rawHistory = Array.isArray(data.stageHistory) ? data.stageHistory : [];
  const stageHistory: OpportunityStageEvent[] = rawHistory
    .map((entry) => {
      const e = (entry ?? {}) as Record<string, unknown>;
      if (typeof e.changedAt !== 'string') return null;
      return {
        stage: normalizeOpportunityStage(e.stage),
        changedAt: e.changedAt,
      };
    })
    .filter((e): e is OpportunityStageEvent => Boolean(e));

  return {
    id,
    title:
      typeof data.title === 'string' && data.title.trim()
        ? data.title.trim()
        : 'Untitled Opportunity',
    inquiryId:
      typeof data.inquiryId === 'string' && data.inquiryId.trim()
        ? data.inquiryId.trim()
        : null,
    clientId:
      typeof data.clientId === 'string' && data.clientId.trim()
        ? data.clientId.trim()
        : null,
    serviceId:
      typeof data.serviceId === 'string' && data.serviceId.trim()
        ? data.serviceId.trim()
        : null,
    stage: normalizeOpportunityStage(data.stage),
    value:
      typeof data.value === 'number' && Number.isFinite(data.value)
        ? Math.max(0, data.value)
        : 0,
    currency:
      typeof data.currency === 'string' && data.currency.trim()
        ? data.currency.trim().toUpperCase()
        : 'UGX',
    expectedCloseDate:
      typeof data.expectedCloseDate === 'string'
        ? normalizeIsoDateField(data.expectedCloseDate)
        : '',
    priority: normalizePriority(data.priority),
    sourceChannel:
      typeof data.sourceChannel === 'string' && data.sourceChannel.trim()
        ? data.sourceChannel.trim()
        : 'Unknown',
    campaignId:
      typeof data.campaignId === 'string' && data.campaignId.trim()
        ? data.campaignId.trim()
        : null,
    notes: typeof data.notes === 'string' ? data.notes : '',
    lostReason: typeof data.lostReason === 'string' ? data.lostReason.trim() : '',
    stageHistory,
    createdAt: parseCreatedAt(data.createdAt),
    updatedAt: parseCreatedAt(data.updatedAt),
  };
}

function sortOpportunitiesDesc(items: Opportunity[]): Opportunity[] {
  return [...items].sort((a, b) => {
    const timeA = (a.updatedAt ?? a.createdAt)?.getTime() ?? 0;
    const timeB = (b.updatedAt ?? b.createdAt)?.getTime() ?? 0;
    if (timeB !== timeA) return timeB - timeA;
    return a.title.localeCompare(b.title);
  });
}

export function isOpenOpportunityStage(stage: OpportunityStage): boolean {
  return OPEN_OPPORTUNITY_STAGES.includes(stage);
}

export function computeOpenPipelineValue(opportunities: Opportunity[]): number {
  const total = opportunities
    .filter((o) => isOpenOpportunityStage(o.stage))
    .reduce((sum, o) => sum + o.value, 0);
  return Math.round(total * 100) / 100;
}

export function filterOpportunitiesByDateWindow(
  opportunities: Opportunity[],
  dateFilter: OpportunityDateFilter,
  now = new Date(),
): Opportunity[] {
  if (dateFilter === 'All') return opportunities;
  const todayIso = getTodayIsoDate(now);
  const currentMonthPrefix = todayIso.slice(0, 7);
  const plus30 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30);
  const plus30Iso = getTodayIsoDate(plus30);

  return opportunities.filter((opp) => {
    if (!opp.expectedCloseDate) return false;
    if (dateFilter === 'This Month') {
      return opp.expectedCloseDate.startsWith(currentMonthPrefix);
    }
    if (dateFilter === 'Next 30 Days') {
      return opp.expectedCloseDate >= todayIso && opp.expectedCloseDate <= plus30Iso;
    }
    if (dateFilter === 'Overdue') {
      return (
        isOpenOpportunityStage(opp.stage) && opp.expectedCloseDate < todayIso
      );
    }
    return true;
  });
}

export function buildOpportunityFromInquiryDocId(inquiryId: string): string {
  return `opp_inq_${inquiryId.trim()}`;
}

export async function fetchOpportunities(
  forceServer = false,
): Promise<Opportunity[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, OPPORTUNITIES_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);
  return sortOpportunitiesDesc(
    snapshot.docs.map((d) =>
      mapOpportunityDoc(d.id, d.data() as Record<string, unknown>),
    ),
  );
}

export function subscribeToOpportunities(
  onData: (opportunities: Opportunity[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, OPPORTUNITIES_COLLECTION);
  return onSnapshot(
    ref,
    (snapshot) => {
      onData(
        sortOpportunitiesDesc(
          snapshot.docs.map((d) =>
            mapOpportunityDoc(d.id, d.data() as Record<string, unknown>),
          ),
        ),
      );
    },
    (error) => onError(formatFirestoreError(error)),
  );
}

export async function createOpportunity(input: OpportunityInput): Promise<string> {
  assertAuthorizedAdmin();
  const errors = validateOpportunityInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const initialHistory: OpportunityStageEvent[] = [
    {
      stage: input.stage,
      changedAt: new Date().toISOString(),
    },
  ];

  const ref = collection(db, OPPORTUNITIES_COLLECTION);
  const docRef = await addDoc(ref, {
    title: input.title.trim(),
    inquiryId: input.inquiryId?.trim() || null,
    clientId: input.clientId?.trim() || null,
    serviceId: input.serviceId?.trim() || null,
    stage: input.stage,
    value: Math.round(input.value * 100) / 100,
    currency: (input.currency.trim() || 'UGX').toUpperCase(),
    expectedCloseDate: normalizeIsoDateField(input.expectedCloseDate),
    priority: input.priority,
    sourceChannel: input.sourceChannel.trim() || 'Unknown',
    campaignId: input.campaignId?.trim() || null,
    notes: input.notes.trim(),
    lostReason: input.stage === 'Lost' ? input.lostReason.trim() : '',
    stageHistory: initialHistory,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function createOpportunityFromInquiry(
  inquiry: Inquiry,
  options?: {
    linkedClientId?: string | null;
    defaultValue?: number;
    priority?: TaskPriority;
    sourceChannel?: string;
    campaignId?: string | null;
  },
): Promise<string> {
  assertAuthorizedAdmin();

  const cleanInquiryId = inquiry.id.trim();
  if (!cleanInquiryId || cleanInquiryId.length > 128) {
    throw new Error('Inquiry ID must be between 1 and 128 characters.');
  }

  // Check for existing opportunity referencing this inquiry
  const existingQuery = query(
    collection(db, OPPORTUNITIES_COLLECTION),
    where('inquiryId', '==', cleanInquiryId),
    limit(1),
  );
  const existingSnap = await getDocs(existingQuery);
  if (!existingSnap.empty) {
    throw new Error(
      'An opportunity already exists in the Sales Pipeline for this inquiry.',
    );
  }

  const deterministicId = buildOpportunityFromInquiryDocId(cleanInquiryId);
  const oppRef = doc(db, OPPORTUNITIES_COLLECTION, deterministicId);

  const businessLabel =
    inquiry.business && inquiry.business !== '—' ? ` — ${inquiry.business}` : '';
  const title = `${inquiry.name}${businessLabel}`.slice(0, 160);
  const stage: OpportunityStage = 'New Lead';
  const stageHistory: OpportunityStageEvent[] = [
    {
      stage,
      changedAt: new Date().toISOString(),
    },
  ];

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(oppRef);
    if (snap.exists()) {
      throw new Error(
        'An opportunity already exists in the Sales Pipeline for this inquiry.',
      );
    }

    tx.set(oppRef, {
      title,
      inquiryId: cleanInquiryId,
      clientId: options?.linkedClientId?.trim() || null,
      serviceId: null,
      stage,
      value:
        typeof options?.defaultValue === 'number' &&
        Number.isFinite(options.defaultValue)
          ? Math.max(0, Math.round(options.defaultValue))
          : 0,
      currency: 'UGX',
      expectedCloseDate: '',
      priority: options?.priority ?? 'Medium',
      sourceChannel: options?.sourceChannel?.trim() || 'Unknown',
      campaignId: options?.campaignId?.trim() || null,
      notes: inquiry.message.trim()
        ? `Inquiry brief (${cleanInquiryId}):\n${inquiry.message.trim()}`.slice(
            0,
            4000,
          )
        : `Created from inquiry ${cleanInquiryId}.`,
      lostReason: '',
      stageHistory,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  return deterministicId;
}

export async function updateOpportunity(
  opportunityId: string,
  input: OpportunityInput,
  previousOpportunity?: Opportunity | null,
): Promise<void> {
  assertAuthorizedAdmin();

  const lockedPreviousInquiryId =
    typeof previousOpportunity?.inquiryId === 'string' &&
    previousOpportunity.inquiryId.trim()
      ? previousOpportunity.inquiryId.trim()
      : null;

  const effectiveInput: OpportunityInput = {
    ...input,
    inquiryId: resolveUpdatedOpportunityInquiryId(
      lockedPreviousInquiryId,
      input.inquiryId,
    ),
  };

  const errors = validateOpportunityInput(effectiveInput);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const oppRef = doc(db, OPPORTUNITIES_COLLECTION, opportunityId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(oppRef);
    if (!snap.exists()) {
      throw new Error('Opportunity record could not be found.');
    }
    const existingData = snap.data() as Record<string, unknown>;
    const existingDbInquiryId =
      typeof existingData.inquiryId === 'string' && existingData.inquiryId.trim()
        ? existingData.inquiryId.trim()
        : null;

    const preservedInquiryId = resolveUpdatedOpportunityInquiryId(
      existingDbInquiryId ?? lockedPreviousInquiryId,
      effectiveInput.inquiryId,
    );

    const existingHistory =
      previousOpportunity?.stageHistory ??
      (Array.isArray(existingData.stageHistory)
        ? existingData.stageHistory
            .map((entry) => {
              const e = (entry ?? {}) as Record<string, unknown>;
              if (typeof e.changedAt !== 'string') return null;
              return {
                stage: normalizeOpportunityStage(e.stage),
                changedAt: e.changedAt,
              };
            })
            .filter((e): e is OpportunityStageEvent => Boolean(e))
        : []);

    const prevStage =
      previousOpportunity?.stage ?? normalizeOpportunityStage(existingData.stage);

    const nextHistory: OpportunityStageEvent[] =
      prevStage !== effectiveInput.stage
        ? [
            ...existingHistory,
            { stage: effectiveInput.stage, changedAt: new Date().toISOString() },
          ].slice(-40)
        : existingHistory.slice(-40);

    tx.update(oppRef, {
      title: effectiveInput.title.trim(),
      inquiryId: preservedInquiryId,
      clientId: effectiveInput.clientId?.trim() || null,
      serviceId: effectiveInput.serviceId?.trim() || null,
      stage: effectiveInput.stage,
      value: Math.round(effectiveInput.value * 100) / 100,
      currency: (effectiveInput.currency.trim() || 'UGX').toUpperCase(),
      expectedCloseDate: normalizeIsoDateField(effectiveInput.expectedCloseDate),
      priority: effectiveInput.priority,
      sourceChannel: effectiveInput.sourceChannel.trim() || 'Unknown',
      campaignId: effectiveInput.campaignId?.trim() || null,
      notes: effectiveInput.notes.trim(),
      lostReason:
        effectiveInput.stage === 'Lost' ? effectiveInput.lostReason.trim() : '',
      stageHistory: nextHistory,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function updateOpportunityStage(
  opportunity: Opportunity,
  nextStage: OpportunityStage,
  lostReason?: string,
): Promise<void> {
  assertAuthorizedAdmin();
  if (!OPPORTUNITY_STAGES.includes(nextStage)) {
    throw new Error('Select a valid pipeline stage.');
  }

  const nextHistory: OpportunityStageEvent[] =
    opportunity.stage !== nextStage
      ? [
          ...opportunity.stageHistory,
          { stage: nextStage, changedAt: new Date().toISOString() },
        ].slice(-40)
      : opportunity.stageHistory;

  await updateDoc(doc(db, OPPORTUNITIES_COLLECTION, opportunity.id), {
    stage: nextStage,
    lostReason:
      nextStage === 'Lost'
        ? (lostReason ?? opportunity.lostReason).trim().slice(0, 500)
        : '',
    stageHistory: nextHistory,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteOpportunityRecord(
  opportunityId: string,
): Promise<void> {
  assertAuthorizedAdmin();
  await deleteDoc(doc(db, OPPORTUNITIES_COLLECTION, opportunityId));
}
