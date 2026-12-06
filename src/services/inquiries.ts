import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  Timestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  AUTHORIZED_ADMIN_UID,
  db,
  INQUIRIES_COLLECTION,
} from '../lib/firebase';
import type { Inquiry, InquiryStats, InquiryStatus } from '../types/inquiry';

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

export function normalizeInquiryStatus(rawStatus: unknown): InquiryStatus {
  if (typeof rawStatus !== 'string') {
    return 'Pending';
  }
  const normalized = rawStatus.trim().toLowerCase();
  if (normalized === 'in progress' || normalized === 'in_progress' || normalized === 'in-progress') {
    return 'In Progress';
  }
  if (normalized === 'completed' || normalized === 'complete' || normalized === 'done') {
    return 'Completed';
  }
  return 'Pending';
}

export function parseCreatedAt(raw: unknown): Date | null {
  if (!raw) {
    return null;
  }
  if (raw instanceof Timestamp) {
    return raw.toDate();
  }
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? null : raw;
  }
  if (typeof raw === 'number') {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof raw === 'string') {
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof raw === 'object' && raw !== null) {
    const maybeTimestamp = raw as { seconds?: number; toDate?: () => Date };
    if (typeof maybeTimestamp.toDate === 'function') {
      const date = maybeTimestamp.toDate();
      return Number.isNaN(date.getTime()) ? null : date;
    }
    if (typeof maybeTimestamp.seconds === 'number') {
      const date = new Date(maybeTimestamp.seconds * 1000);
      return Number.isNaN(date.getTime()) ? null : date;
    }
  }
  return null;
}

function mapInquiryDoc(id: string, data: Record<string, unknown>): Inquiry {
  const createdAt = parseCreatedAt(data.createdAt);
  return {
    id,
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'Unnamed Contact',
    email: typeof data.email === 'string' ? data.email.trim() : '',
    business: typeof data.business === 'string' && data.business.trim() ? data.business.trim() : '—',
    message: typeof data.message === 'string' ? data.message : '',
    status: normalizeInquiryStatus(data.status),
    createdAt,
    rawCreatedAt: data.createdAt,
  };
}

function sortInquiriesByDateDesc(items: Inquiry[]): Inquiry[] {
  return [...items].sort((a, b) => {
    const timeA = a.createdAt ? a.createdAt.getTime() : 0;
    const timeB = b.createdAt ? b.createdAt.getTime() : 0;
    return timeB - timeA;
  });
}

export function computeInquiryStats(inquiries: Inquiry[]): InquiryStats {
  return inquiries.reduce<InquiryStats>(
    (acc, item) => {
      acc.total += 1;
      if (item.status === 'Pending') acc.pending += 1;
      else if (item.status === 'In Progress') acc.inProgress += 1;
      else if (item.status === 'Completed') acc.completed += 1;
      return acc;
    },
    { total: 0, pending: 0, inProgress: 0, completed: 0 },
  );
}

export function formatFirestoreError(err: unknown): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'You appear to be offline. Reconnect to the internet and click Refresh to load inquiries.';
  }

  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  switch (code) {
    case 'permission-denied':
      return 'Firestore permission denied. Verify you are signed in with the authorized administrator account.';
    case 'unauthenticated':
      return 'Your administrator session expired. Please sign in again to continue.';
    case 'unavailable':
      return 'Unable to reach Firestore right now. Check your internet connection and click Refresh.';
    case 'deadline-exceeded':
      return 'The Firestore request timed out. Please try refreshing again.';
    case 'failed-precondition':
      return 'Firestore query could not be completed due to a database configuration condition.';
    case 'resource-exhausted':
      return 'Firestore request limit reached temporarily. Wait a moment and try refreshing.';
    case 'not-found':
      return 'The requested inquiry document could not be found. It may have already been removed.';
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return 'An unexpected error occurred while communicating with Firestore.';
  }
}

export async function fetchInquiries(forceServer = false): Promise<Inquiry[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, INQUIRIES_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);

  const records = snapshot.docs.map((docSnap) =>
    mapInquiryDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
  );
  return sortInquiriesByDateDesc(records);
}

export function subscribeToInquiries(
  onData: (inquiries: Inquiry[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, INQUIRIES_COLLECTION);

  return onSnapshot(
    ref,
    (snapshot) => {
      const records = snapshot.docs.map((docSnap) =>
        mapInquiryDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
      );
      onData(sortInquiriesByDateDesc(records));
    },
    (error) => {
      onError(formatFirestoreError(error));
    },
  );
}

export async function updateInquiryStatus(
  inquiryId: string,
  status: InquiryStatus,
): Promise<void> {
  assertAuthorizedAdmin();
  const docRef = doc(db, INQUIRIES_COLLECTION, inquiryId);
  await updateDoc(docRef, { status });
}

export async function deleteInquiryRecord(inquiryId: string): Promise<void> {
  assertAuthorizedAdmin();
  const docRef = doc(db, INQUIRIES_COLLECTION, inquiryId);
  await deleteDoc(docRef);
}
