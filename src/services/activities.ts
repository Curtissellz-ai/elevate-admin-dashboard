import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  AUTHORIZED_ADMIN_UID,
  CLIENT_ACTIVITIES_COLLECTION,
  db,
} from '../lib/firebase';
import {
  ACTIVITY_TYPES,
  type ActivityType,
  type ClientActivity,
  type ClientActivityInput,
} from '../types/activity';
import { formatFirestoreError, parseCreatedAt } from './inquiries';
import { isValidIsoDateString, normalizeIsoDateField } from './projects';

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

export function normalizeActivityType(raw: unknown): ActivityType {
  if (typeof raw !== 'string') return 'General Update';
  const found = ACTIVITY_TYPES.find(
    (t) => t.toLowerCase() === raw.trim().toLowerCase(),
  );
  return found ?? 'General Update';
}

export function validateActivityInput(
  input: ClientActivityInput,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.clientId.trim()) {
    errors.clientId = 'Select an associated client.';
  }

  if (!ACTIVITY_TYPES.includes(input.activityType)) {
    errors.activityType = 'Select a valid activity type.';
  }

  if (!input.description.trim()) {
    errors.description = 'Activity description is required.';
  } else if (input.description.trim().length > 4000) {
    errors.description = 'Description must be 4,000 characters or fewer.';
  }

  if (!input.activityDate.trim() || !isValidIsoDateString(input.activityDate.trim())) {
    errors.activityDate = 'Activity date must use YYYY-MM-DD format.';
  }

  return errors;
}

function mapActivityDoc(
  id: string,
  data: Record<string, unknown>,
): ClientActivity {
  return {
    id,
    clientId: typeof data.clientId === 'string' ? data.clientId.trim() : '',
    projectId:
      typeof data.projectId === 'string' && data.projectId.trim()
        ? data.projectId.trim()
        : null,
    activityType: normalizeActivityType(data.activityType),
    description: typeof data.description === 'string' ? data.description : '',
    activityDate:
      typeof data.activityDate === 'string'
        ? normalizeIsoDateField(data.activityDate)
        : '',
    createdAt: parseCreatedAt(data.createdAt),
    updatedAt: parseCreatedAt(data.updatedAt),
  };
}

function sortActivitiesDesc(items: ClientActivity[]): ClientActivity[] {
  return [...items].sort((a, b) => {
    if (a.activityDate && b.activityDate && a.activityDate !== b.activityDate) {
      return b.activityDate.localeCompare(a.activityDate);
    }
    const timeA = (a.createdAt ?? a.updatedAt)?.getTime() ?? 0;
    const timeB = (b.createdAt ?? b.updatedAt)?.getTime() ?? 0;
    return timeB - timeA;
  });
}

export async function fetchClientActivities(
  forceServer = false,
): Promise<ClientActivity[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, CLIENT_ACTIVITIES_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);
  return sortActivitiesDesc(
    snapshot.docs.map((d) =>
      mapActivityDoc(d.id, d.data() as Record<string, unknown>),
    ),
  );
}

export function subscribeToClientActivities(
  onData: (activities: ClientActivity[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, CLIENT_ACTIVITIES_COLLECTION);
  return onSnapshot(
    ref,
    (snapshot) => {
      onData(
        sortActivitiesDesc(
          snapshot.docs.map((d) =>
            mapActivityDoc(d.id, d.data() as Record<string, unknown>),
          ),
        ),
      );
    },
    (error) => onError(formatFirestoreError(error)),
  );
}

export async function createClientActivity(
  input: ClientActivityInput,
): Promise<string> {
  assertAuthorizedAdmin();
  const errors = validateActivityInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const docRef = await addDoc(collection(db, CLIENT_ACTIVITIES_COLLECTION), {
    clientId: input.clientId.trim(),
    projectId: input.projectId?.trim() || null,
    activityType: input.activityType,
    description: input.description.trim(),
    activityDate: normalizeIsoDateField(input.activityDate),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function deleteClientActivityRecord(activityId: string): Promise<void> {
  assertAuthorizedAdmin();
  await deleteDoc(doc(db, CLIENT_ACTIVITIES_COLLECTION, activityId));
}
