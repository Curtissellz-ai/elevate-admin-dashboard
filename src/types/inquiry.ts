export type InquiryStatus = 'Pending' | 'In Progress' | 'Completed';

export const INQUIRY_STATUSES: readonly InquiryStatus[] = [
  'Pending',
  'In Progress',
  'Completed',
] as const;

export interface Inquiry {
  id: string;
  name: string;
  email: string;
  business: string;
  message: string;
  status: InquiryStatus;
  createdAt: Date | null;
  rawCreatedAt?: unknown;
}

export interface InquiryStats {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
}

export type DashboardView =
  | 'overview'
  | 'inquiries'
  | 'follow-ups'
  | 'clients'
  | 'projects'
  | 'invoices'
  | 'tasks'
  | 'activity'
  | 'services'
  | 'pipeline'
  | 'quotations'
  | 'forecasting'
  | 'retention'
  | 'marketing';
export type StatusFilter = 'All' | InquiryStatus;
