export type TaskPriority = 'Low' | 'Medium' | 'High';

export const TASK_PRIORITIES: readonly TaskPriority[] = [
  'Low',
  'Medium',
  'High',
] as const;

export type TaskStatus = 'To Do' | 'In Progress' | 'Completed';

export const TASK_STATUSES: readonly TaskStatus[] = [
  'To Do',
  'In Progress',
  'Completed',
] as const;

export type TaskStatusFilter = 'All' | TaskStatus;
export type TaskPriorityFilter = 'All' | TaskPriority;

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  clientId: string | null;
  projectId: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  startDate: string;
  dueDate: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface TaskInput {
  title: string;
  description: string;
  clientId: string | null;
  projectId: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  startDate: string;
  dueDate: string;
}
