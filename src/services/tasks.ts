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
  db,
  TASKS_COLLECTION,
} from '../lib/firebase';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskInput,
  type TaskItem,
  type TaskPriority,
  type TaskStatus,
} from '../types/task';
import { isIsoDateBeforeToday, isUpcomingIsoDate } from '../utils/formatters';
import { formatFirestoreError, parseCreatedAt } from './inquiries';
import { isValidIsoDateString, normalizeIsoDateField } from './projects';

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

export function normalizeTaskPriority(raw: unknown): TaskPriority {
  if (typeof raw !== 'string') return 'Medium';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'high') return 'High';
  if (normalized === 'low') return 'Low';
  return 'Medium';
}

export function normalizeTaskStatus(raw: unknown): TaskStatus {
  if (typeof raw !== 'string') return 'To Do';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'in progress' || normalized === 'in_progress' || normalized === 'in-progress') {
    return 'In Progress';
  }
  if (normalized === 'completed' || normalized === 'done') {
    return 'Completed';
  }
  return 'To Do';
}

export function validateTaskInput(input: TaskInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  const description = input.description.trim();
  const startDate = input.startDate.trim();
  const dueDate = input.dueDate.trim();

  if (!title) {
    errors.title = 'Task title is required.';
  } else if (title.length > 160) {
    errors.title = 'Task title must be 160 characters or fewer.';
  }

  if (description.length > 4000) {
    errors.description = 'Description must be 4,000 characters or fewer.';
  }

  if (!TASK_PRIORITIES.includes(input.priority)) {
    errors.priority = 'Select a valid priority.';
  }

  if (!TASK_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid status.';
  }

  if (startDate && !isValidIsoDateString(startDate)) {
    errors.startDate = 'Start date must use YYYY-MM-DD format.';
  }

  if (dueDate && !isValidIsoDateString(dueDate)) {
    errors.dueDate = 'Due date must use YYYY-MM-DD format.';
  } else if (
    startDate &&
    dueDate &&
    isValidIsoDateString(startDate) &&
    dueDate < startDate
  ) {
    errors.dueDate = 'Due date cannot be earlier than the start date.';
  }

  return errors;
}

export function isTaskOverdue(task: TaskItem, now = new Date()): boolean {
  if (!task.dueDate || task.status === 'Completed') return false;
  return isIsoDateBeforeToday(task.dueDate, now);
}

export function isTaskUpcoming(
  task: TaskItem,
  daysAhead = 7,
  now = new Date(),
): boolean {
  if (!task.dueDate || task.status === 'Completed') return false;
  return isUpcomingIsoDate(task.dueDate, daysAhead, now);
}

function mapTaskDoc(id: string, data: Record<string, unknown>): TaskItem {
  return {
    id,
    title:
      typeof data.title === 'string' && data.title.trim()
        ? data.title.trim()
        : 'Untitled Task',
    description: typeof data.description === 'string' ? data.description : '',
    clientId:
      typeof data.clientId === 'string' && data.clientId.trim()
        ? data.clientId.trim()
        : null,
    projectId:
      typeof data.projectId === 'string' && data.projectId.trim()
        ? data.projectId.trim()
        : null,
    priority: normalizeTaskPriority(data.priority),
    status: normalizeTaskStatus(data.status),
    startDate:
      typeof data.startDate === 'string' ? normalizeIsoDateField(data.startDate) : '',
    dueDate:
      typeof data.dueDate === 'string' ? normalizeIsoDateField(data.dueDate) : '',
    createdAt: parseCreatedAt(data.createdAt),
    updatedAt: parseCreatedAt(data.updatedAt),
  };
}

function sortTasks(items: TaskItem[]): TaskItem[] {
  return [...items].sort((a, b) => {
    if (a.status === 'Completed' && b.status !== 'Completed') return 1;
    if (a.status !== 'Completed' && b.status === 'Completed') return -1;
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    const timeA = (a.updatedAt ?? a.createdAt)?.getTime() ?? 0;
    const timeB = (b.updatedAt ?? b.createdAt)?.getTime() ?? 0;
    return timeB - timeA;
  });
}

export async function fetchTasks(forceServer = false): Promise<TaskItem[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, TASKS_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);
  return sortTasks(
    snapshot.docs.map((d) => mapTaskDoc(d.id, d.data() as Record<string, unknown>)),
  );
}

export function subscribeToTasks(
  onData: (tasks: TaskItem[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, TASKS_COLLECTION);
  return onSnapshot(
    ref,
    (snapshot) => {
      onData(
        sortTasks(
          snapshot.docs.map((d) =>
            mapTaskDoc(d.id, d.data() as Record<string, unknown>),
          ),
        ),
      );
    },
    (error) => onError(formatFirestoreError(error)),
  );
}

export async function createTask(input: TaskInput): Promise<string> {
  assertAuthorizedAdmin();
  const errors = validateTaskInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const docRef = await addDoc(collection(db, TASKS_COLLECTION), {
    title: input.title.trim(),
    description: input.description.trim(),
    clientId: input.clientId?.trim() || null,
    projectId: input.projectId?.trim() || null,
    priority: input.priority,
    status: input.status,
    startDate: normalizeIsoDateField(input.startDate),
    dueDate: normalizeIsoDateField(input.dueDate),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateTask(taskId: string, input: TaskInput): Promise<void> {
  assertAuthorizedAdmin();
  const errors = validateTaskInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  await updateDoc(doc(db, TASKS_COLLECTION, taskId), {
    title: input.title.trim(),
    description: input.description.trim(),
    clientId: input.clientId?.trim() || null,
    projectId: input.projectId?.trim() || null,
    priority: input.priority,
    status: input.status,
    startDate: normalizeIsoDateField(input.startDate),
    dueDate: normalizeIsoDateField(input.dueDate),
    updatedAt: serverTimestamp(),
  });
}

export async function updateTaskStatus(
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  assertAuthorizedAdmin();
  if (!TASK_STATUSES.includes(status)) {
    throw new Error('Select a valid task status.');
  }
  await updateDoc(doc(db, TASKS_COLLECTION, taskId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTaskRecord(taskId: string): Promise<void> {
  assertAuthorizedAdmin();
  await deleteDoc(doc(db, TASKS_COLLECTION, taskId));
}
