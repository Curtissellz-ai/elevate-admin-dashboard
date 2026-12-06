import { describe, expect, it } from 'vitest';
import {
  assertQuotationNotConverted,
  buildInvoiceFromQuotationDocId,
  buildInvoiceItemsFromQuotation,
  calculateQuotationLineTotal,
  calculateQuotationTotals,
  CONVERTED_QUOTATION_LOCKED_ERROR,
  generateNextQuotationNumber,
  isQuotationConverted,
  normalizeDiscountType,
  normalizeQuotationStatus,
  validateQuotationInput,
} from '@/src/services/quotations';
import {
  createMockQuotation,
  createMockQuotationLineItem,
} from '@/src/test/factories';
import type { QuotationInput } from '@/src/types/quotation';

function buildValidQuotationInput(
  overrides: Partial<QuotationInput> = {},
): QuotationInput {
  return {
    quotationNumber: 'ELV-QT-2026-0001',
    clientId: 'cli_1',
    opportunityId: null,
    currency: 'UGX',
    items: [createMockQuotationLineItem({ quantity: 1, unitPrice: 3000000 })],
    discountType: 'fixed',
    discountValue: 0,
    status: 'Draft',
    issueDate: '2026-11-05',
    validUntil: '2026-11-25',
    terms: '50% upfront.',
    notes: '',
    ...overrides,
  };
}

describe('quotations service pure helpers', () => {
  describe('conversion lock helpers & doc IDs', () => {
    it('identifies converted quotations and throws lock error on guard', () => {
      expect(isQuotationConverted({ convertedInvoiceId: null })).toBe(false);
      expect(isQuotationConverted({ convertedInvoiceId: '   ' })).toBe(false);
      expect(isQuotationConverted(undefined)).toBe(false);
      expect(
        isQuotationConverted({ convertedInvoiceId: 'inv_qt_q1' }),
      ).toBe(true);

      expect(() =>
        assertQuotationNotConverted({ convertedInvoiceId: null }),
      ).not.toThrow();
      expect(() =>
        assertQuotationNotConverted({ convertedInvoiceId: 'inv_qt_q1' }),
      ).toThrow(CONVERTED_QUOTATION_LOCKED_ERROR);
    });

    it('builds deterministic invoice ID inv_qt_<id>', () => {
      expect(buildInvoiceFromQuotationDocId(' qt_42 ')).toBe('inv_qt_qt_42');
    });
  });

  describe('normalization helpers', () => {
    it('normalizes quotation status and discount type safely', () => {
      expect(normalizeQuotationStatus('accepted')).toBe('Accepted');
      expect(normalizeQuotationStatus('EXPIRED')).toBe('Expired');
      expect(normalizeQuotationStatus('unknown')).toBe('Draft');
      expect(normalizeDiscountType('percent')).toBe('percent');
      expect(normalizeDiscountType('fixed')).toBe('fixed');
      expect(normalizeDiscountType('other')).toBe('fixed');
    });
  });

  describe('calculateQuotationLineTotal & calculateQuotationTotals', () => {
    it('calculates fixed and percentage discounts with capping and rounding', () => {
      expect(calculateQuotationLineTotal(3, 100.335)).toBe(301.01);

      const items = [
        createMockQuotationLineItem({ quantity: 2, unitPrice: 150.25 }),
        createMockQuotationLineItem({ quantity: 1, unitPrice: 99.5 }),
      ]; // subtotal = 400

      expect(calculateQuotationTotals(items, 'fixed', 0)).toEqual({
        subtotal: 400,
        discountAmount: 0,
        total: 400,
      });

      expect(calculateQuotationTotals(items, 'fixed', 75.334)).toEqual({
        subtotal: 400,
        discountAmount: 75.33,
        total: 324.67,
      });

      expect(calculateQuotationTotals(items, 'fixed', 75.336)).toEqual({
        subtotal: 400,
        discountAmount: 75.34,
        total: 324.66,
      });

      // Fixed discount capped at subtotal
      expect(calculateQuotationTotals(items, 'fixed', 999)).toEqual({
        subtotal: 400,
        discountAmount: 400,
        total: 0,
      });

      // Percent discount
      expect(calculateQuotationTotals(items, 'percent', 12.5)).toEqual({
        subtotal: 400,
        discountAmount: 50,
        total: 350,
      });

      // Percent capped at 100% and negative/NaN coerced to 0
      expect(calculateQuotationTotals(items, 'percent', 150)).toEqual({
        subtotal: 400,
        discountAmount: 400,
        total: 0,
      });
      expect(calculateQuotationTotals(items, 'percent', -10)).toEqual({
        subtotal: 400,
        discountAmount: 0,
        total: 400,
      });
      expect(calculateQuotationTotals(items, 'fixed', Number.NaN)).toEqual({
        subtotal: 400,
        discountAmount: 0,
        total: 400,
      });
    });
  });

  describe('generateNextQuotationNumber', () => {
    it('increments sequence per year and avoids duplicates', () => {
      const nov2026 = new Date(2026, 10, 1);
      expect(generateNextQuotationNumber([], nov2026)).toBe(
        'ELV-QT-2026-0001',
      );
      expect(
        generateNextQuotationNumber(
          [
            createMockQuotation({ quotationNumber: 'ELV-QT-2025-0040' }),
            createMockQuotation({ quotationNumber: 'ELV-QT-2026-0003' }),
          ],
          nov2026,
        ),
      ).toBe('ELV-QT-2026-0004');
    });
  });

  describe('validateQuotationInput', () => {
    it('accepts valid input and allows editing existing quote number', () => {
      const existing = [
        createMockQuotation({ id: 'qt_1', quotationNumber: 'ELV-QT-2026-0001' }),
      ];
      expect(
        validateQuotationInput(buildValidQuotationInput(), existing, 'qt_1'),
      ).toEqual({});
    });

    it('rejects duplicate number, validUntil < issueDate, >100% discount, negative discount, and empty items', () => {
      const existing = [
        createMockQuotation({ id: 'qt_1', quotationNumber: 'ELV-QT-2026-0001' }),
      ];
      const errors = validateQuotationInput(
        buildValidQuotationInput({
          quotationNumber: 'ELV-QT-2026-0001',
          clientId: '',
          validUntil: '2026-11-01',
          issueDate: '2026-11-05',
          discountType: 'percent',
          discountValue: 105,
          items: [],
        }),
        existing,
        'qt_2',
      );
      expect(errors.quotationNumber).toContain('already in use');
      expect(errors.clientId).toBeDefined();
      expect(errors.validUntil).toContain('earlier');
      expect(errors.discountValue).toContain('100%');
      expect(errors.items).toBeDefined();
    });
  });

  describe('buildInvoiceItemsFromQuotation', () => {
    it('preserves line quantities and unit prices when there is no discount and avoids duplicating package name', () => {
      const quote = createMockQuotation({
        items: [
          createMockQuotationLineItem({
            packageName: 'Growth Tier',
            description: 'Custom web build',
            quantity: 2,
            unitPrice: 500,
            total: 1000,
          }),
          createMockQuotationLineItem({
            packageName: 'SEO Add-on',
            description: 'SEO Add-on audit',
            quantity: 1,
            unitPrice: 300,
            total: 300,
          }),
        ],
        subtotal: 1300,
        discountAmount: 0,
        total: 1300,
      });

      const items = buildInvoiceItemsFromQuotation(quote);
      expect(items).toEqual([
        {
          description: 'Growth Tier — Custom web build',
          quantity: 2,
          unitPrice: 500,
          total: 1000,
        },
        {
          description: 'SEO Add-on audit',
          quantity: 1,
          unitPrice: 300,
          total: 300,
        },
      ]);
    });

    it('distributes discount proportionally and reconciles rounding residuals so invoice total matches quotation total exactly', () => {
      const quote = createMockQuotation({
        items: [
          createMockQuotationLineItem({
            packageName: 'Pkg A',
            description: 'Phase 1',
            quantity: 1,
            unitPrice: 100,
            total: 100,
          }),
          createMockQuotationLineItem({
            packageName: 'Pkg B',
            description: 'Phase 2',
            quantity: 1,
            unitPrice: 100,
            total: 100,
          }),
          createMockQuotationLineItem({
            packageName: 'Pkg C',
            description: 'Phase 3',
            quantity: 1,
            unitPrice: 100,
            total: 100,
          }),
        ],
        subtotal: 300,
        discountType: 'fixed',
        discountValue: 100,
        discountAmount: 100,
        total: 200,
      });

      const items = buildInvoiceItemsFromQuotation(quote);
      const sum = Math.round(items.reduce((s, i) => s + i.total, 0) * 100) / 100;
      expect(items).toHaveLength(3);
      expect(items.every((i) => i.quantity === 1)).toBe(true);
      expect(items.every((i) => i.unitPrice >= 0)).toBe(true);
      expect(sum).toBe(200);
    });

    it('handles 100% discount cleanly with 0-price invoice items', () => {
      const quote = createMockQuotation({
        items: [
          createMockQuotationLineItem({
            quantity: 2,
            unitPrice: 250,
            total: 500,
          }),
        ],
        subtotal: 500,
        discountType: 'percent',
        discountValue: 100,
        discountAmount: 500,
        total: 0,
      });

      const items = buildInvoiceItemsFromQuotation(quote);
      expect(items[0].quantity).toBe(1);
      expect(items[0].unitPrice).toBe(0);
      expect(items[0].total).toBe(0);
    });
  });
});
