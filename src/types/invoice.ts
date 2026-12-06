export type InvoiceStatus =
  | 'Draft'
  | 'Sent'
  | 'Partially Paid'
  | 'Paid'
  | 'Overdue'
  | 'Cancelled';

export const INVOICE_STATUSES: readonly InvoiceStatus[] = [
  'Draft',
  'Sent',
  'Partially Paid',
  'Paid',
  'Overdue',
  'Cancelled',
] as const;

export type InvoiceStatusFilter = 'All' | InvoiceStatus;

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  projectId: string | null;
  currency: string;
  items: InvoiceLineItem[];
  subtotal: number;
  total: number;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  notes: string;
  terms: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface InvoiceInput {
  invoiceNumber: string;
  clientId: string;
  projectId: string | null;
  currency: string;
  items: InvoiceLineItem[];
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  notes: string;
  terms: string;
}

export type PaymentMethod =
  | 'Bank Transfer'
  | 'Mobile Money'
  | 'Cash'
  | 'Cheque'
  | 'Other';

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'Bank Transfer',
  'Mobile Money',
  'Cash',
  'Cheque',
  'Other',
] as const;

export interface PaymentRecord {
  id: string;
  invoiceId: string;
  clientId: string;
  amount: number;
  currency: string;
  paymentDate: string;
  method: PaymentMethod;
  reference: string;
  notes: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface PaymentInput {
  invoiceId: string;
  clientId: string;
  amount: number;
  currency: string;
  paymentDate: string;
  method: PaymentMethod;
  reference: string;
  notes: string;
}
