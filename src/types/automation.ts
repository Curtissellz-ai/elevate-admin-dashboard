import type { TaskPriority, TaskStatus } from './task';

export type FollowUpSourceKind = 'inquiry' | 'client' | 'invoice' | 'manual';

export interface FollowUpMetadata {
  isFollowUp: boolean;
  dueTime: string; // HH:MM or ''
  inquiryId: string | null;
  invoiceId: string | null;
  sourceKind: FollowUpSourceKind;
  dedupeKey: string | null;
}

export interface FollowUpItem {
  id: string;
  title: string;
  notes: string;
  clientId: string | null;
  projectId: string | null;
  inquiryId: string | null;
  invoiceId: string | null;
  sourceKind: FollowUpSourceKind;
  dedupeKey: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:MM or ''
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface FollowUpInput {
  title: string;
  notes: string;
  clientId: string | null;
  projectId: string | null;
  inquiryId: string | null;
  invoiceId?: string | null;
  sourceKind?: FollowUpSourceKind;
  dedupeKey?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:MM or ''
}

export type FollowUpFilterTab =
  | 'All'
  | 'Due Today'
  | 'Overdue'
  | 'Upcoming'
  | 'Completed';

export type LeadCategory =
  | 'Web & App Systems'
  | 'Business Consulting'
  | 'Branding & Marketing'
  | 'Enterprise Operations'
  | 'General Inquiry';

export const LEAD_CATEGORIES: readonly LeadCategory[] = [
  'Web & App Systems',
  'Business Consulting',
  'Branding & Marketing',
  'Enterprise Operations',
  'General Inquiry',
] as const;

export type LeadPriorityTier = 'Low' | 'Medium' | 'High';

export type LeadActionKind =
  | 'convert'
  | 'followup'
  | 'update_status'
  | 'view_client';

export interface LeadIntelligence {
  inquiryId: string;
  category: LeadCategory;
  score: number; // 0-100 deterministic rule score
  priority: LeadPriorityTier;
  scoreReasons: string[];
  isUnanswered: boolean;
  hoursWaiting: number;
  isConverted: boolean;
  linkedClientId: string | null;
  hasActiveFollowUp: boolean;
  suggestedAction: string;
  actionKind: LeadActionKind;
}

export interface AutomationRuleConfig {
  autoCreateInquiryFollowUp: boolean;
  autoLogClientActivities: boolean;
  inquiryResponseSlaHours: number;
  highPriorityScoreThreshold: number;
  defaultFollowUpTime: string; // HH:MM
}

export type NotificationSeverity = 'urgent' | 'warning' | 'info';

export type NotificationCategory =
  | 'follow-up'
  | 'inquiry'
  | 'invoice'
  | 'task'
  | 'conversion';

export interface NotificationItem {
  id: string;
  severity: NotificationSeverity;
  category: NotificationCategory;
  title: string;
  description: string;
  dateLabel: string;
  targetView: 'follow-ups' | 'inquiries' | 'invoices' | 'tasks' | 'clients';
  entityId?: string;
}
