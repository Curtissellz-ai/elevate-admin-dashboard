import { describe, expect, it } from 'vitest';
import {
  calculateInvoiceTotals,
  calculateLineItemTotal,
  computeInvoicePaidAmount,
  computeOutstandingBalance,
  generateNextInvoiceNumber,
  isInvoiceOverdue,
  normalizeInvoiceStatus,
  normalizePaymentMethod,
  validateInvoiceInput,
  validatePaymentInput,
} from '@/src/services/invoices';
import {
  createMockInvoice,
  createMockInvoiceLineItem,
  createMockPayment,
} from '@/src/test/factories';
import type { InvoiceInput, PaymentInput } from '@/src/types/invoice';

function buildValidInvoiceInput(
  overrides: Partial<InvoiceInput> = {},
): InvoiceInput {
  return {
    invoiceNumber: 'ELV-2026-0001',
    clientId: 'cli_1',
    projectId: null,
    currency: 'UGX',
    items: [createMockInvoiceLineItem({ quantity: 2, unitPrice: 500000 })],
    status: 'Sent',
    issueDate: '2026-11-01',
    dueDate: '2026-11-15',
    notes: '',
    terms: 'Net 14 days.',
    ...overrides,
  };
}

function buildValidPaymentInput(
  overrides: Partial<PaymentInput> = {},
): PaymentInput {
  return {
    invoiceId: 'inv_1',
    clientId: 'cli_1',
    amount: 500000,
    currency: 'UGX',
    paymentDate: '2026-11-10',
    method: 'Bank Transfer',
    reference: 'REF-101',
    notes: '',
    ...overrides,
  };
}

describe('invoices service pure helpers', () => {
  describe('normalizeInvoiceStatus & normalizePaymentMethod', () => {
    it('normalizes invoice status aliases and falls back to Draft', () => {
      expect(normalizeInvoiceStatus('SENT')).toBe('Sent');
      expect(normalizeInvoiceStatus('partially_paid')).toBe('Partially Paid');
      expect(normalizeInvoiceStatus('partially-paid')).toBe('Partially Paid');
      expect(normalizeInvoiceStatus('paid')).toBe('Paid');
      expect(normalizeInvoiceStatus('overdue')).toBe('Overdue');
      expect(normalizeInvoiceStatus('canceled')).toBe('Cancelled');
      expect(normalizeInvoiceStatus('bogus')).toBe('Draft');
      expect(normalizeInvoiceStatus(null)).toBe('Draft');
    });

    it('normalizes payment methods case-insensitively and falls back appropriately', () => {
      expect(normalizePaymentMethod('mobile money')).toBe('Mobile Money');
      expect(normalizePaymentMethod('CHEQUE')).toBe('Cheque');
      expect(normalizePaymentMethod('crypto')).toBe('Other');
      expect(normalizePaymentMethod(undefined)).toBe('Bank Transfer');
    });
  });

  describe('calculateLineItemTotal & calculateInvoiceTotals', () => {
    it('multiplies and rounds to 2 decimal places, coercing negative or non-finite values to 0', () => {
      expect(calculateLineItemTotal(3, 19.99)).toBe(59.97);
      expect(calculateLineItemTotal(0.1, 0.2)).toBe(0.02);
      expect(calculateLineItemTotal(-2, 500)).toBe(0);
      expect(calculateLineItemTotal(2, -100)).toBe(0);
      expect(calculateLineItemTotal(Number.NaN, 100)).toBe(0);
      expect(calculateLineItemTotal(2, Number.POSITIVE_INFINITY)).toBe(0);
    });

    it('sums line items using quantity * unitPrice and returns rounded subtotal and total', () => {
      const totals = calculateInvoiceTotals([
        createMockInvoiceLineItem({ quantity: 2, unitPrice: 125.335, total: 0 }),
        createMockInvoiceLineItem({ quantity: 1, unitPrice: 49.33, total: 9999 }),
      ]);
      expect(totals).toEqual({ subtotal: 300, total: 300 });
      expect(calculateInvoiceTotals([])).toEqual({ subtotal: 0, total: 0 });
    });
  });

  describe('generateNextInvoiceNumber', () => {
    const nov2026 = new Date(2026, 10, 15);

    it('starts at 0001 and increments above the highest sequence for the given year', () => {
      expect(generateNextInvoiceNumber([], nov2026)).toBe('ELV-2026-0001');

      const existing = [
        createMockInvoice({ invoiceNumber: 'ELV-2025-0099' }),
        createMockInvoice({ invoiceNumber: 'ELV-2026-0002' }),
        createMockInvoice({ invoiceNumber: 'elv-2026-0005' }),
      ];
      expect(generateNextInvoiceNumber(existing, nov2026)).toBe(
        'ELV-2026-0006',
      );
    });
  });

  describe('validateInvoiceInput', () => {
    it('accepts valid input and ignores same-ID duplicate when editing', () => {
      const existing = [
        createMockInvoice({ id: 'inv_1', invoiceNumber: 'ELV-2026-0001' }),
      ];
      expect(
        validateInvoiceInput(buildValidInvoiceInput(), existing, 'inv_1'),
      ).toEqual({});
    });

    it('rejects duplicate invoice numbers, invalid dates, dueDate < issueDate, and invalid line items', () => {
      const existing = [
        createMockInvoice({ id: 'inv_1', invoiceNumber: 'ELV-2026-0001' }),
      ];
      const errors = validateInvoiceInput(
        buildValidInvoiceInput({
          invoiceNumber: ' elv-2026-0001 ',
          clientId: '',
          currency: '',
          issueDate: '2026-11-20',
          dueDate: '2026-11-10',
          items: [],
        }),
        existing,
        'inv_2',
      );
      expect(errors.invoiceNumber).toContain('already in use');
      expect(errors.clientId).toBeDefined();
      expect(errors.currency).toBeDefined();
      expect(errors.dueDate).toContain('earlier');
      expect(errors.items).toBeDefined();

      const itemErrors = validateInvoiceInput(
        buildValidInvoiceInput({
          issueDate: '2026-02-30',
          items: [
            createMockInvoiceLineItem({
              description: ' ',
              quantity: 0,
              unitPrice: -5,
            }),
          ],
        }),
      );
      expect(itemErrors.issueDate).toBeDefined();
      expect(itemErrors.items).toBeDefined();
    });
  });

  describe('validatePaymentInput', () => {
    const invoice = createMockInvoice({
      id: 'inv_1',
      total: 1000000,
      currency: 'UGX',
    });
    const existingPayments = [
      createMockPayment({ id: 'pay_1', invoiceId: 'inv_1', amount: 600000 }),
      createMockPayment({ id: 'pay_other', invoiceId: 'inv_2', amount: 900000 }),
    ];

    it('accepts valid partial or exact remaining balance payments', () => {
      expect(
        validatePaymentInput(
          buildValidPaymentInput({ amount: 400000 }),
          invoice,
          existingPayments,
        ),
      ).toEqual({});
    });

    it('rejects non-positive amounts and overpayments when creating a new payment', () => {
      expect(
        validatePaymentInput(
          buildValidPaymentInput({ amount: 0 }),
          invoice,
          existingPayments,
        ).amount,
      ).toBeDefined();

      expect(
        validatePaymentInput(
          buildValidPaymentInput({ amount: 400001 }),
          invoice,
          existingPayments,
        ).amount,
      ).toContain('cannot exceed');
    });

    it('excludes the edited payment amount and respects allowCorrectionOverride', () => {
      // pay_1 was 600k on a 1,000k invoice -> full 1,000k is allowed without override
      expect(
        validatePaymentInput(
          buildValidPaymentInput({ amount: 1000000 }),
          invoice,
          existingPayments,
          { editingPaymentId: 'pay_1', allowCorrectionOverride: false },
        ),
      ).toEqual({});

      // Exceeding 1,000k when editing pay_1 requires allowCorrectionOverride
      expect(
        validatePaymentInput(
          buildValidPaymentInput({ amount: 1200000 }),
          invoice,
          existingPayments,
          { editingPaymentId: 'pay_1', allowCorrectionOverride: false },
        ).amount,
      ).toContain('explicit balance correction');

      expect(
        validatePaymentInput(
          buildValidPaymentInput({ amount: 1200000 }),
          invoice,
          existingPayments,
          { editingPaymentId: 'pay_1', allowCorrectionOverride: true },
        ),
      ).toEqual({});
    });
  });

  describe('computeInvoicePaidAmount, computeOutstandingBalance & isInvoiceOverdue', () => {
    const fixedNow = new Date(2026, 10, 20, 9, 0, 0); // 2026-11-20

    it('sums invoice payments and clamps outstanding balance to 0 or 0 for Cancelled', () => {
      const inv = createMockInvoice({ id: 'inv_1', total: 1000.5, status: 'Sent' });
      const payments = [
        createMockPayment({ invoiceId: 'inv_1', amount: 400.25 }),
        createMockPayment({ invoiceId: 'inv_1', amount: 100.25 }),
        createMockPayment({ invoiceId: 'inv_2', amount: 500 }),
      ];

      expect(computeInvoicePaidAmount('inv_1', payments)).toBe(500.5);
      expect(computeOutstandingBalance(inv, payments)).toBe(500);

      const overpaid = [createMockPayment({ invoiceId: 'inv_1', amount: 1500 })];
      expect(computeOutstandingBalance(inv, overpaid)).toBe(0);

      const cancelled = createMockInvoice({
        id: 'inv_1',
        total: 1000,
        status: 'Cancelled',
      });
      expect(computeOutstandingBalance(cancelled, [])).toBe(0);
    });

    it('detects overdue status accurately across Draft, Sent, Paid, Cancelled, and Overdue', () => {
      const pastDueSent = createMockInvoice({
        id: 'inv_past',
        status: 'Sent',
        total: 1000,
        dueDate: '2026-11-19',
      });
      const dueTodaySent = createMockInvoice({
        id: 'inv_today',
        status: 'Sent',
        total: 1000,
        dueDate: '2026-11-20',
      });
      const pastDueDraft = createMockInvoice({
        id: 'inv_draft',
        status: 'Draft',
        total: 1000,
        dueDate: '2026-11-10',
      });
      const explicitOverdue = createMockInvoice({
        id: 'inv_ov',
        status: 'Overdue',
        total: 1000,
        dueDate: '2026-11-25',
      });

      expect(isInvoiceOverdue(pastDueSent, [], fixedNow)).toBe(true);
      expect(
        isInvoiceOverdue(
          pastDueSent,
          [createMockPayment({ invoiceId: 'inv_past', amount: 1000 })],
          fixedNow,
        ),
      ).toBe(false);
      expect(isInvoiceOverdue(dueTodaySent, [], fixedNow)).toBe(false);
      expect(isInvoiceOverdue(pastDueDraft, [], fixedNow)).toBe(false);
      expect(isInvoiceOverdue(explicitOverdue, [], fixedNow)).toBe(true);
      expect(
        isInvoiceOverdue(
          createMockInvoice({ status: 'Cancelled', dueDate: '2026-11-01' }),
          [],
          fixedNow,
        ),
      ).toBe(false);
      expect(
        isInvoiceOverdue(
          createMockInvoice({ status: 'Paid', dueDate: '2026-11-01' }),
          [],
          fixedNow,
        ),
      ).toBe(false);
    });
  });
});
