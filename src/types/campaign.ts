export type MarketingChannel =
  | 'Website'
  | 'Google Search'
  | 'Social Media'
  | 'Referral'
  | 'Email Campaign'
  | 'Direct Outreach'
  | 'Event / Offline'
  | 'Unknown';

export const MARKETING_CHANNELS: readonly MarketingChannel[] = [
  'Website',
  'Google Search',
  'Social Media',
  'Referral',
  'Email Campaign',
  'Direct Outreach',
  'Event / Offline',
  'Unknown',
] as const;

export type CampaignStatus = 'Active' | 'Paused' | 'Completed';

export const CAMPAIGN_STATUSES: readonly CampaignStatus[] = [
  'Active',
  'Paused',
  'Completed',
] as const;

export interface MarketingCampaign {
  id: string;
  name: string;
  channel: MarketingChannel;
  status: CampaignStatus;
  startDate: string; // YYYY-MM-DD or ''
  endDate: string; // YYYY-MM-DD or ''
  budgetUgx: number;
  attributedInquiryIds: string[];
  notes: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface CampaignInput {
  name: string;
  channel: MarketingChannel;
  status: CampaignStatus;
  startDate: string;
  endDate: string;
  budgetUgx: number;
  attributedInquiryIds: string[];
  notes: string;
}
