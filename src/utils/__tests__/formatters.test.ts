import { describe, expect, it } from 'vitest';
import {
  formatCalendarDate,
  formatCompactCurrency,
  formatCurrency,
  formatInquiryDate,
  formatInquiryDateTime,
  getTodayIsoDate,
  isIsoDateBeforeToday,
  isProjectOverdue,
  isUpcomingIsoDate,
} from '@/src/utils/formatters';

describe('formatters utilities', () => {
  describe('formatInquiryDate & formatInquiryDateTime', () => {
    it('returns fallback labels when date is null', () => {
      expect(formatInquiryDate(null)).toBe('Date unavailable');
      expect(formatInquiryDateTime(null)).toBe(
        'Submission timestamp unavailable',
      );
    });

    it('formats valid Date objects deterministically', () => {
      const sample = new Date(2026, 10, 15, 14, 30, 0);
      expect(formatInquiryDate(sample)).toBe('15 Nov 2026');
      const formattedDt = formatInquiryDateTime(sample);
      expect(formattedDt).toContain('15 Nov 2026');
      expect(formattedDt).toMatch(/14:30|2:30/);
    });
  });

  describe('formatCalendarDate', () => {
    it('handles empty, invalid, and valid ISO calendar dates', () => {
      expect(formatCalendarDate('')).toBe('Not set');
      expect(formatCalendarDate('invalid-date')).toBe('invalid-date');
      expect(formatCalendarDate('2026-11-05')).toBe('05 Nov 2026');
    });
  });

  describe('getTodayIsoDate & ISO date boundary helpers', () => {
    const fixedNow = new Date(2026, 10, 15, 10, 0, 0); // 2026-11-15

    it('formats zero-padded local YYYY-MM-DD', () => {
      expect(getTodayIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
      expect(getTodayIsoDate(fixedNow)).toBe('2026-11-15');
    });

    it('detects dates strictly before today', () => {
      expect(isIsoDateBeforeToday('2026-11-14', fixedNow)).toBe(true);
      expect(isIsoDateBeforeToday('2026-11-15', fixedNow)).toBe(false);
      expect(isIsoDateBeforeToday('2026-11-16', fixedNow)).toBe(false);
      expect(isIsoDateBeforeToday('', fixedNow)).toBe(false);
      expect(isIsoDateBeforeToday('not-a-date', fixedNow)).toBe(false);
    });

    it('checks upcoming date window inclusive of today and daysAhead', () => {
      expect(isUpcomingIsoDate('2026-11-14', 7, fixedNow)).toBe(false);
      expect(isUpcomingIsoDate('2026-11-15', 7, fixedNow)).toBe(true);
      expect(isUpcomingIsoDate('2026-11-22', 7, fixedNow)).toBe(true);
      expect(isUpcomingIsoDate('2026-11-23', 7, fixedNow)).toBe(false);
      expect(isUpcomingIsoDate('', 7, fixedNow)).toBe(false);
      expect(isUpcomingIsoDate('bad', 7, fixedNow)).toBe(false);
    });
  });

  describe('isProjectOverdue', () => {
    const fixedNow = new Date(2026, 10, 15, 10, 0, 0);

    it('marks non-completed past due projects as overdue and exempts completed or missing dates', () => {
      expect(isProjectOverdue('2026-11-14', 'In Progress', fixedNow)).toBe(true);
      expect(isProjectOverdue('2026-11-14', 'Completed', fixedNow)).toBe(false);
      expect(isProjectOverdue('2026-11-15', 'Pending', fixedNow)).toBe(false);
      expect(isProjectOverdue('', 'Pending', fixedNow)).toBe(false);
    });
  });

  describe('formatCurrency & formatCompactCurrency', () => {
    it('formats UGX without decimals and USD with up to 2 decimals', () => {
      const ugx = formatCurrency(1500000, 'UGX');
      expect(ugx).toMatch(/USh|UGX/);
      expect(ugx).toContain('1,500,000');
      expect(formatCurrency(1500000.75, 'UGX')).toContain('1,500,001');

      const usd = formatCurrency(1250.5, 'USD');
      expect(usd).toContain('1,250.5');
    });

    it('handles non-finite amounts and unknown currency codes safely', () => {
      expect(formatCurrency(Number.NaN, 'UGX')).toContain('0');
      expect(formatCurrency(Number.POSITIVE_INFINITY, 'UGX')).toContain('0');
      expect(formatCurrency(420.123, 'INVALID_CODE')).toBe(
        'INVALID_CODE 420.12',
      );
    });

    it('compacts millions and thousands cleanly and falls back below 1000', () => {
      expect(formatCompactCurrency(2_500_000, 'UGX')).toBe('UGX 2.5M');
      expect(formatCompactCurrency(-1_200_000, 'USD')).toBe('USD -1.2M');
      expect(formatCompactCurrency(45_000, 'UGX')).toBe('UGX 45K');
      expect(formatCompactCurrency(750, 'UGX')).toContain('750');
      expect(formatCompactCurrency(Number.NaN, 'UGX')).toContain('0');
    });
  });
});
