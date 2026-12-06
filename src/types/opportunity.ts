import type { TaskPriority } from './task';

export type OpportunityStage =
  | 'New Lead'
  | 'Contacted'
  | 'Qualified'
  | 'Proposal Sent'
  | 'Negotiation'
  | 'Won'
  | 'Lost';

export const OPPORTUNITY_STAGES: readonly OpportunityStage[] = [
  'New Lead',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Won',
  'Lost',
] as const;

export const OPEN_OPPORTUNITY_STAGES: readonly OpportunityStage[] = [
  'New Lead',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
] as const;

export interface OpportunityStageEvent {
  stage: OpportunityStage;
  changedAt: string; // ISO timestamp
}

export interface Opportunity {
  id: string;
  title: string;
  inquiryId: string | null;
  clientId: string | null;
  serviceId: string | null;
  stage: OpportunityStage;
  value: number;
  currency: string;
  expectedCloseDate: string; // YYYY-MM-DD or ''
  priority: TaskPriority;
  sourceChannel: string;
  campaignId: string | null;
  notes: string;
  lostReason: string;
  stageHistory: OpportunityStageEvent[];
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface OpportunityInput {
  title: string;
  inquiryId: string | null;
  clientId: string | null;
  serviceId: string | null;
  stage: OpportunityStage;
  value: number;
  currency: string;
  expectedCloseDate: string;
  priority: TaskPriority;
  sourceChannel: string;
  campaignId: string | null;
  notes: string;
  lostReason: string;
}

export type OpportunityStageFilter = 'All' | OpportunityStage;
export type OpportunityDateFilter = 'All' | 'This Month' | 'Next 30 Days' | 'Overdue';
