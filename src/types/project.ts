export type ProjectStatus =
  | 'Pending'
  | 'In Progress'
  | 'Under Review'
  | 'Completed';

export const PROJECT_STATUSES: readonly ProjectStatus[] = [
  'Pending',
  'In Progress',
  'Under Review',
  'Completed',
] as const;

export type ProjectStatusFilter = 'All' | ProjectStatus;

export interface Project {
  id: string;
  clientId: string;
  projectName: string;
  description: string;
  serviceType: string;
  status: ProjectStatus;
  startDate: string;
  dueDate: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ProjectInput {
  clientId: string;
  projectName: string;
  description: string;
  serviceType: string;
  status: ProjectStatus;
  startDate: string;
  dueDate: string;
}

export interface ProjectStats {
  total: number;
  active: number;
  completed: number;
  pending: number;
  underReview: number;
  inProgress: number;
}
