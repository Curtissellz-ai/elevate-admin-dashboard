import { describe, expect, it } from 'vitest';
import {
  computeInquiryStats,
  formatFirestoreError,
  normalizeInquiryStatus,
  parseCreatedAt,
} from '@/src/services/inquiries';
import { createMockInquiry } from '@/src/test/factories';

describe('inquiries service pure helpers', () => {
  describe('normalizeInquiryStatus', () => {
    it('normalizes known aliases case-insensitively and defaults unknown values to Pending', () => {
      expect(normalizeInquiryStatus('in progress')).toBe('In Progress');
      expect(normalizeInquiryStatus('IN_PROGRESS')).toBe('In Progress');
      expect(normalizeInquiryStatus('in-progress')).toBe('In Progress');
      expect(normalizeInquiryStatus('completed')).toBe('Completed');
      expect(normalizeInquiryStatus('done')).toBe('Completed');
      expect(normalizeInquiryStatus('complete')).toBe('Completed');
      expect(normalizeInquiryStatus('unknown')).toBe('Pending');
      expect(normalizeInquiryStatus(null)).toBe('Pending');
    });
  });

  describe('parseCreatedAt', () => {
    it('parses Date, unix seconds/ms numbers, ISO strings, and Firestore-like timestamp objects', () => {
      const d = new Date('2026-11-10T10:00:00.000Z');
      expect(parseCreatedAt(d)).toEqual(d);
      expect(parseCreatedAt(new Date('bad'))).toBeNull();

      expect(parseCreatedAt(1_762_768_800)?.toISOString()).toBe(
        new Date(1_762_768_800 * 1000).toISOString(),
      );
      expect(parseCreatedAt(1_762_768_800_000)?.toISOString()).toBe(
        new Date(1_762_768_800_000).toISOString(),
      );
      expect(parseCreatedAt('2026-11-10T10:00:00.000Z')?.toISOString()).toBe(
        '2026-11-10T10:00:00.000Z',
      );
      expect(parseCreatedAt({ toDate: () => d })).toEqual(d);
      expect(parseCreatedAt({ seconds: 1_762_768_800 })?.toISOString()).toBe(
        new Date(1_762_768_800 * 1000).toISOString(),
      );
      expect(parseCreatedAt(null)).toBeNull();
      expect(parseCreatedAt('not-a-date')).toBeNull();
      expect(parseCreatedAt({})).toBeNull();
    });
  });

  describe('computeInquiryStats', () => {
    it('aggregates counts across Pending, In Progress, and Completed', () => {
      const stats = computeInquiryStats([
        createMockInquiry({ status: 'Pending' }),
        createMockInquiry({ status: 'Pending' }),
        createMockInquiry({ status: 'In Progress' }),
        createMockInquiry({ status: 'Completed' }),
      ]);
      expect(stats).toEqual({
        total: 4,
        pending: 2,
        inProgress: 1,
        completed: 1,
      });
    });

    it('returns zeroes for empty list', () => {
      expect(computeInquiryStats([])).toEqual({
        total: 0,
        pending: 0,
        inProgress: 0,
        completed: 0,
      });
    });
  });

  describe('formatFirestoreError', () => {
    it('maps known Firestore error codes and generic errors cleanly', () => {
      expect(formatFirestoreError({ code: 'permission-denied' })).toContain(
        'permission denied',
      );
      expect(formatFirestoreError({ code: 'unauthenticated' })).toContain(
        'session expired',
      );
      expect(formatFirestoreError({ code: 'unavailable' })).toContain(
        'Unable to reach Firestore',
      );
      expect(formatFirestoreError({ code: 'deadline-exceeded' })).toContain(
        'timed out',
      );
      expect(formatFirestoreError({ code: 'not-found' })).toContain(
        'could not be found',
      );
      expect(formatFirestoreError(new Error('Custom failure'))).toBe(
        'Custom failure',
      );
      expect(formatFirestoreError('opaque')).toBe(
        'An unexpected error occurred while communicating with Firestore.',
      );
    });
  });
});
