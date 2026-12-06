import {
  addDoc,
  collection,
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
  CLIENTS_COLLECTION,
  db,
} from '../lib/firebase';
import type { Client, ClientInput } from '../types/client';
import type { Inquiry } from '../types/inquiry';
import { formatFirestoreError, parseCreatedAt } from './inquiries';

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateClientInput(input: ClientInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const fullName = input.fullName.trim();
  const email = input.email.trim();
  const businessName = input.businessName.trim();
  const phone = input.phone.trim();
  const notes = input.notes.trim();

  if (!fullName) {
    errors.fullName = 'Full name is required.';
  } else if (fullName.length > 120) {
    errors.fullName = 'Full name must be 120 characters or fewer.';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    errors.email = 'Enter a valid email address (maximum 254 characters).';
  }

  // businessName is optional and may be an empty string
  if (businessName.length > 120) {
    errors.businessName = 'Business name must be 120 characters or fewer.';
  }

  if (phone.length > 40) {
    errors.phone = 'Phone number must be 40 characters or fewer.';
  }

  if (notes.length > 4000) {
    errors.notes = 'Notes must be 4,000 characters or fewer.';
  }

  return errors;
}

function mapClientDoc(id: string, data: Record<string, unknown>): Client {
  return {
    id,
    fullName:
      typeof data.fullName === 'string' && data.fullName.trim()
        ? data.fullName.trim()
        : 'Unnamed Client',
    email: typeof data.email === 'string' ? data.email.trim() : '',
    phone: typeof data.phone === 'string' ? data.phone.trim() : '',
    businessName: typeof data.businessName === 'string' ? data.businessName.trim() : '',
    notes: typeof data.notes === 'string' ? data.notes : '',
    createdAt: parseCreatedAt(data.createdAt),
    updatedAt: parseCreatedAt(data.updatedAt),
    sourceInquiryId:
      typeof data.sourceInquiryId === 'string' && data.sourceInquiryId.trim()
        ? data.sourceInquiryId.trim()
        : null,
  };
}

function sortClientsDesc(items: Client[]): Client[] {
  return [...items].sort((a, b) => {
    const timeA = a.createdAt ? a.createdAt.getTime() : 0;
    const timeB = b.createdAt ? b.createdAt.getTime() : 0;
    if (timeB !== timeA) return timeB - timeA;
    return a.fullName.localeCompare(b.fullName);
  });
}

export async function fetchClients(forceServer = false): Promise<Client[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, CLIENTS_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);

  const records = snapshot.docs.map((docSnap) =>
    mapClientDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
  );
  return sortClientsDesc(records);
}

export function subscribeToClients(
  onData: (clients: Client[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, CLIENTS_COLLECTION);

  return onSnapshot(
    ref,
    (snapshot) => {
      const records = snapshot.docs.map((docSnap) =>
        mapClientDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
      );
      onData(sortClientsDesc(records));
    },
    (error) => {
      onError(formatFirestoreError(error));
    },
  );
}

export async function createClient(input: ClientInput): Promise<string> {
  assertAuthorizedAdmin();
  const validationErrors = validateClientInput(input);
  const firstError = Object.values(validationErrors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const ref = collection(db, CLIENTS_COLLECTION);
  const docRef = await addDoc(ref, {
    fullName: input.fullName.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    businessName: input.businessName.trim(),
    notes: input.notes.trim(),
    sourceInquiryId: input.sourceInquiryId?.trim() || null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateClient(
  clientId: string,
  input: ClientInput,
): Promise<void> {
  assertAuthorizedAdmin();
  const validationErrors = validateClientInput(input);
  const firstError = Object.values(validationErrors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const docRef = doc(db, CLIENTS_COLLECTION, clientId);
  await updateDoc(docRef, {
    fullName: input.fullName.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    businessName: input.businessName.trim(),
    notes: input.notes.trim(),
    updatedAt: serverTimestamp(),
  });
}

export function buildConvertedClientDocId(inquiryId: string): string {
  return `inq_${inquiryId.trim()}`;
}

export async function convertInquiryToClient(inquiry: Inquiry): Promise<string> {
  assertAuthorizedAdmin();

  const clientsRef = collection(db, CLIENTS_COLLECTION);
  const duplicateQuery = query(
    clientsRef,
    where('sourceInquiryId', '==', inquiry.id),
    limit(1),
  );
  const existingSnapshot = await getDocs(duplicateQuery);
  if (!existingSnapshot.empty) {
    throw new Error(
      'This inquiry has already been converted to an existing client record.',
    );
  }

  const normalizedBusiness =
    inquiry.business && inquiry.business !== '—'
      ? inquiry.business.trim()
      : '';

  const initialNotes = inquiry.message.trim()
    ? `Converted from inquiry (${inquiry.id}):\n${inquiry.message.trim()}`
    : `Converted from inquiry (${inquiry.id}).`;

  const input: ClientInput = {
    fullName: inquiry.name.trim() || 'Unnamed Client',
    email: inquiry.email.trim(),
    phone: '',
    businessName: normalizedBusiness,
    notes: initialNotes,
    sourceInquiryId: inquiry.id,
  };

  const validationErrors = validateClientInput(input);
  const firstError = Object.values(validationErrors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  // Deterministic document ID + Firestore transaction atomically prevents
  // duplicate client records from repeated or concurrent conversion clicks.
  const deterministicId = buildConvertedClientDocId(inquiry.id);
  const clientDocRef = doc(db, CLIENTS_COLLECTION, deterministicId);

  await runTransaction(db, async (tx) => {
    const existingDoc = await tx.get(clientDocRef);
    if (existingDoc.exists()) {
      throw new Error(
        'This inquiry has already been converted to an existing client record.',
      );
    }

    tx.set(clientDocRef, {
      fullName: input.fullName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      businessName: input.businessName.trim(),
      notes: input.notes.trim(),
      sourceInquiryId: inquiry.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  return deterministicId;
}
