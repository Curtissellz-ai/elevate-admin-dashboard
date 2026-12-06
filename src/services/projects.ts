import {
  addDoc,
  collection,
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
  db,
  PROJECTS_COLLECTION,
} from '../lib/firebase';
import {
  PROJECT_STATUSES,
  type Project,
  type ProjectInput,
  type ProjectStats,
  type ProjectStatus,
} from '../types/project';
import { formatFirestoreError, parseCreatedAt } from './inquiries';

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDateString(value: string): boolean {
  if (!value) return true;
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function normalizeIsoDateField(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return ISO_DATE_PATTERN.test(trimmed) ? trimmed : '';
}

export function normalizeProjectStatus(rawStatus: unknown): ProjectStatus {
  if (typeof rawStatus !== 'string') {
    return 'Pending';
  }
  const normalized = rawStatus.trim().toLowerCase();
  if (normalized === 'in progress' || normalized === 'in_progress' || normalized === 'in-progress') {
    return 'In Progress';
  }
  if (normalized === 'under review' || normalized === 'under_review' || normalized === 'under-review') {
    return 'Under Review';
  }
  if (normalized === 'completed' || normalized === 'complete' || normalized === 'done') {
    return 'Completed';
  }
  return 'Pending';
}

export function validateProjectInput(input: ProjectInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const clientId = input.clientId.trim();
  const projectName = input.projectName.trim();
  const serviceType = input.serviceType.trim();
  const description = input.description.trim();
  const startDate = input.startDate.trim();
  const dueDate = input.dueDate.trim();

  if (!clientId) {
    errors.clientId = 'Please assign this project to an existing client.';
  }

  if (!projectName) {
    errors.projectName = 'Project name is required.';
  } else if (projectName.length > 160) {
    errors.projectName = 'Project name must be 160 characters or fewer.';
  }

  if (!serviceType) {
    errors.serviceType = 'Service type is required.';
  } else if (serviceType.length > 100) {
    errors.serviceType = 'Service type must be 100 characters or fewer.';
  }

  if (!PROJECT_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid project status.';
  }

  if (description.length > 4000) {
    errors.description = 'Description must be 4,000 characters or fewer.';
  }

  if (startDate && !isValidIsoDateString(startDate)) {
    errors.startDate = 'Start date must use YYYY-MM-DD format.';
  }

  if (dueDate && !isValidIsoDateString(dueDate)) {
    errors.dueDate = 'Due date must use YYYY-MM-DD format.';
  } else if (startDate && dueDate && isValidIsoDateString(startDate) && dueDate < startDate) {
    errors.dueDate = 'Due date cannot be earlier than the start date.';
  }

  return errors;
}

function mapProjectDoc(id: string, data: Record<string, unknown>): Project {
  return {
    id,
    clientId: typeof data.clientId === 'string' ? data.clientId.trim() : '',
    projectName:
      typeof data.projectName === 'string' && data.projectName.trim()
        ? data.projectName.trim()
        : 'Untitled Project',
    description: typeof data.description === 'string' ? data.description : '',
    serviceType:
      typeof data.serviceType === 'string' && data.serviceType.trim()
        ? data.serviceType.trim()
        : 'General Consulting',
    status: normalizeProjectStatus(data.status),
    startDate:
      typeof data.startDate === 'string' ? normalizeIsoDateField(data.startDate) : '',
    dueDate:
      typeof data.dueDate === 'string' ? normalizeIsoDateField(data.dueDate) : '',
    createdAt: parseCreatedAt(data.createdAt),
    updatedAt: parseCreatedAt(data.updatedAt),
  };
}

function sortProjectsDesc(items: Project[]): Project[] {
  return [...items].sort((a, b) => {
    const timeA = (a.updatedAt ?? a.createdAt)?.getTime() ?? 0;
    const timeB = (b.updatedAt ?? b.createdAt)?.getTime() ?? 0;
    if (timeB !== timeA) return timeB - timeA;
    return a.projectName.localeCompare(b.projectName);
  });
}

export function computeProjectStats(projects: Project[]): ProjectStats {
  return projects.reduce<ProjectStats>(
    (acc, project) => {
      acc.total += 1;
      if (project.status === 'Pending') {
        acc.pending += 1;
      } else if (project.status === 'In Progress') {
        acc.inProgress += 1;
        acc.active += 1;
      } else if (project.status === 'Under Review') {
        acc.underReview += 1;
        acc.active += 1;
      } else if (project.status === 'Completed') {
        acc.completed += 1;
      }
      return acc;
    },
    {
      total: 0,
      active: 0,
      completed: 0,
      pending: 0,
      underReview: 0,
      inProgress: 0,
    },
  );
}

export async function fetchProjects(forceServer = false): Promise<Project[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, PROJECTS_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);

  const records = snapshot.docs.map((docSnap) =>
    mapProjectDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
  );
  return sortProjectsDesc(records);
}

export function subscribeToProjects(
  onData: (projects: Project[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, PROJECTS_COLLECTION);

  return onSnapshot(
    ref,
    (snapshot) => {
      const records = snapshot.docs.map((docSnap) =>
        mapProjectDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
      );
      onData(sortProjectsDesc(records));
    },
    (error) => {
      onError(formatFirestoreError(error));
    },
  );
}

export async function createProject(input: ProjectInput): Promise<string> {
  assertAuthorizedAdmin();
  const validationErrors = validateProjectInput(input);
  const firstError = Object.values(validationErrors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const ref = collection(db, PROJECTS_COLLECTION);
  const docRef = await addDoc(ref, {
    clientId: input.clientId.trim(),
    projectName: input.projectName.trim(),
    description: input.description.trim(),
    serviceType: input.serviceType.trim(),
    status: input.status,
    startDate: normalizeIsoDateField(input.startDate),
    dueDate: normalizeIsoDateField(input.dueDate),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateProject(
  projectId: string,
  input: ProjectInput,
): Promise<void> {
  assertAuthorizedAdmin();
  const validationErrors = validateProjectInput(input);
  const firstError = Object.values(validationErrors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const docRef = doc(db, PROJECTS_COLLECTION, projectId);
  await updateDoc(docRef, {
    clientId: input.clientId.trim(),
    projectName: input.projectName.trim(),
    description: input.description.trim(),
    serviceType: input.serviceType.trim(),
    status: input.status,
    startDate: normalizeIsoDateField(input.startDate),
    dueDate: normalizeIsoDateField(input.dueDate),
    updatedAt: serverTimestamp(),
  });
}

export async function updateProjectStatus(
  projectId: string,
  status: ProjectStatus,
): Promise<void> {
  assertAuthorizedAdmin();
  if (!PROJECT_STATUSES.includes(status)) {
    throw new Error('Select a valid project status.');
  }
  const docRef = doc(db, PROJECTS_COLLECTION, projectId);
  await updateDoc(docRef, {
    status,
    updatedAt: serverTimestamp(),
  });
}
