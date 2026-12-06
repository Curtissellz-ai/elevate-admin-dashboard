import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  AUTHORIZED_ADMIN_UID,
  CAMPAIGNS_COLLECTION,
  db,
} from '../lib/firebase';
import {
  CAMPAIGN_STATUSES,
  MARKETING_CHANNELS,
  type CampaignInput,
  type CampaignStatus,
  type MarketingCampaign,
  type MarketingChannel,
} from '../types/campaign';
import { formatFirestoreError, parseCreatedAt } from './inquiries';
import { isValidIsoDateString, normalizeIsoDateField } from './projects';

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

export function normalizeMarketingChannel(raw: unknown): MarketingChannel {
  if (typeof raw !== 'string') return 'Unknown';
  const found = MARKETING_CHANNELS.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase(),
  );
  return found ?? 'Unknown';
}

export function normalizeCampaignStatus(raw: unknown): CampaignStatus {
  if (typeof raw !== 'string') return 'Active';
  const found = CAMPAIGN_STATUSES.find(
    (s) => s.toLowerCase() === raw.trim().toLowerCase(),
  );
  return found ?? 'Active';
}

export function validateCampaignInput(
  input: CampaignInput,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const startDate = input.startDate.trim();
  const endDate = input.endDate.trim();

  if (!name) {
    errors.name = 'Campaign name is required.';
  } else if (name.length > 140) {
    errors.name = 'Campaign name must be 140 characters or fewer.';
  }

  if (!MARKETING_CHANNELS.includes(input.channel)) {
    errors.channel = 'Select a valid marketing channel.';
  }

  if (!CAMPAIGN_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid campaign status.';
  }

  if (startDate && !isValidIsoDateString(startDate)) {
    errors.startDate = 'Start date must use YYYY-MM-DD format.';
  }

  if (endDate && !isValidIsoDateString(endDate)) {
    errors.endDate = 'End date must use YYYY-MM-DD format.';
  } else if (
    startDate &&
    endDate &&
    isValidIsoDateString(startDate) &&
    endDate < startDate
  ) {
    errors.endDate = 'End date cannot be earlier than the start date.';
  }

  if (!Number.isFinite(input.budgetUgx) || input.budgetUgx < 0) {
    errors.budgetUgx = 'Budget must be 0 or greater.';
  }

  const uniqueAttributedIds = Array.from(
    new Set(
      (Array.isArray(input.attributedInquiryIds)
        ? input.attributedInquiryIds
        : []
      )
        .map((id) => String(id).trim())
        .filter(Boolean),
    ),
  );
  if (uniqueAttributedIds.some((id) => id.length > 128)) {
    errors.attributedInquiryIds =
      'Each attributed inquiry ID must be 128 characters or fewer.';
  } else if (uniqueAttributedIds.length > 500) {
    errors.attributedInquiryIds =
      'A campaign can link to a maximum of 500 attributed inquiries.';
  }

  if (input.notes.trim().length > 2000) {
    errors.notes = 'Notes must be 2,000 characters or fewer.';
  }

  return errors;
}

export function sanitizeInquiryIds(ids: string[]): string[] {
  const unique = new Set<string>();
  for (const id of ids) {
    const trimmed = String(id).trim();
    if (trimmed) unique.add(trimmed);
  }
  return Array.from(unique).slice(0, 500);
}

function mapCampaignDoc(
  id: string,
  data: Record<string, unknown>,
): MarketingCampaign {
  return {
    id,
    name:
      typeof data.name === 'string' && data.name.trim()
        ? data.name.trim()
        : 'Untitled Campaign',
    channel: normalizeMarketingChannel(data.channel),
    status: normalizeCampaignStatus(data.status),
    startDate:
      typeof data.startDate === 'string'
        ? normalizeIsoDateField(data.startDate)
        : '',
    endDate:
      typeof data.endDate === 'string' ? normalizeIsoDateField(data.endDate) : '',
    budgetUgx:
      typeof data.budgetUgx === 'number' && Number.isFinite(data.budgetUgx)
        ? Math.max(0, data.budgetUgx)
        : 0,
    attributedInquiryIds: Array.isArray(data.attributedInquiryIds)
      ? sanitizeInquiryIds(data.attributedInquiryIds.map(String))
      : [],
    notes: typeof data.notes === 'string' ? data.notes : '',
    createdAt: parseCreatedAt(data.createdAt),
    updatedAt: parseCreatedAt(data.updatedAt),
  };
}

function sortCampaignsDesc(items: MarketingCampaign[]): MarketingCampaign[] {
  return [...items].sort((a, b) => {
    const timeA = (a.updatedAt ?? a.createdAt)?.getTime() ?? 0;
    const timeB = (b.updatedAt ?? b.createdAt)?.getTime() ?? 0;
    if (timeB !== timeA) return timeB - timeA;
    return a.name.localeCompare(b.name);
  });
}

export async function fetchCampaigns(
  forceServer = false,
): Promise<MarketingCampaign[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, CAMPAIGNS_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);
  return sortCampaignsDesc(
    snapshot.docs.map((d) =>
      mapCampaignDoc(d.id, d.data() as Record<string, unknown>),
    ),
  );
}

export function subscribeToCampaigns(
  onData: (campaigns: MarketingCampaign[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, CAMPAIGNS_COLLECTION);
  return onSnapshot(
    ref,
    (snapshot) => {
      onData(
        sortCampaignsDesc(
          snapshot.docs.map((d) =>
            mapCampaignDoc(d.id, d.data() as Record<string, unknown>),
          ),
        ),
      );
    },
    (error) => onError(formatFirestoreError(error)),
  );
}

export async function createCampaign(input: CampaignInput): Promise<string> {
  assertAuthorizedAdmin();
  const errors = validateCampaignInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const ref = collection(db, CAMPAIGNS_COLLECTION);
  const docRef = await addDoc(ref, {
    name: input.name.trim(),
    channel: input.channel,
    status: input.status,
    startDate: normalizeIsoDateField(input.startDate),
    endDate: normalizeIsoDateField(input.endDate),
    budgetUgx: Math.round(Math.max(0, input.budgetUgx)),
    attributedInquiryIds: sanitizeInquiryIds(input.attributedInquiryIds),
    notes: input.notes.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateCampaign(
  campaignId: string,
  input: CampaignInput,
): Promise<void> {
  assertAuthorizedAdmin();
  const errors = validateCampaignInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  await updateDoc(doc(db, CAMPAIGNS_COLLECTION, campaignId), {
    name: input.name.trim(),
    channel: input.channel,
    status: input.status,
    startDate: normalizeIsoDateField(input.startDate),
    endDate: normalizeIsoDateField(input.endDate),
    budgetUgx: Math.round(Math.max(0, input.budgetUgx)),
    attributedInquiryIds: sanitizeInquiryIds(input.attributedInquiryIds),
    notes: input.notes.trim(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCampaignRecord(campaignId: string): Promise<void> {
  assertAuthorizedAdmin();
  await deleteDoc(doc(db, CAMPAIGNS_COLLECTION, campaignId));
}
