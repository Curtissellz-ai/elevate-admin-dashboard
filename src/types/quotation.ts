export type QuotationStatus =
  | 'Draft'
  | 'Sent'
  | 'Accepted'
  | 'Rejected'
  | 'Expired';

export const QUOTATION_STATUSES: readonly QuotationStatus[] = [
  'Draft',
  'Sent',
  'Accepted',
  'Rejected',
  'Expired',
] as const;

export type DiscountType = 'fixed' | 'percent';

export interface QuotationLineItem {
  serviceId: string | null;
  packageName: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Quotation {
  id: string;
  quotationNumber: string;
  clientId: string;
  opportunityId: string | null;
  currency: string;
  items: QuotationLineItem[];
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  total: number;
  status: QuotationStatus;
  issueDate: string; // YYYY-MM-DD
  validUntil: string; // YYYY-MM-DD or ''
  terms: string;
  notes: string;
  convertedInvoiceId: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface QuotationInput {
  quotationNumber: string;
  clientId: string;
  opportunityId: string | null;
  currency: string;
  items: QuotationLineItem[];
  discountType: DiscountType;
  discountValue: number;
  status: QuotationStatus;
  issueDate: string;
  validUntil: string;
  terms: string;
  notes: string;
}

export type QuotationStatusFilter = 'All' | QuotationStatus;
