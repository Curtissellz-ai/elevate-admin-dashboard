export type ActivityType =
  | 'Meeting'
  | 'Phone Call'
  | 'Email Follow-up'
  | 'General Update';

export const ACTIVITY_TYPES: readonly ActivityType[] = [
  'Meeting',
  'Phone Call',
  'Email Follow-up',
  'General Update',
] as const;

export type ActivityTypeFilter = 'All' | ActivityType;

export interface ClientActivity {
  id: string;
  clientId: string;
  projectId: string | null;
  activityType: ActivityType;
  description: string;
  activityDate: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ClientActivityInput {
  clientId: string;
  projectId: string | null;
  activityType: ActivityType;
  description: string;
  activityDate: string;
}
