import { describe, expect, it } from 'vitest';
import {
  normalizeCampaignStatus,
  normalizeMarketingChannel,
  sanitizeInquiryIds,
  validateCampaignInput,
} from '@/src/services/campaigns';
import type { CampaignInput } from '@/src/types/campaign';

function buildValidCampaignInput(
  overrides: Partial<CampaignInput> = {},
): CampaignInput {
  return {
    name: 'Q4 Search Launch',
    channel: 'Google Search',
    status: 'Active',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    budgetUgx: 2000000,
    attributedInquiryIds: ['inq_1', 'inq_2'],
    notes: 'Search campaign.',
    ...overrides,
  };
}

describe('campaigns service pure helpers', () => {
  describe('normalizeMarketingChannel & normalizeCampaignStatus', () => {
    it('normalizes known channels and statuses case-insensitively with safe defaults', () => {
      expect(normalizeMarketingChannel('google search')).toBe('Google Search');
      expect(normalizeMarketingChannel('EVENT / OFFLINE')).toBe(
        'Event / Offline',
      );
      expect(normalizeMarketingChannel('billboard')).toBe('Unknown');
      expect(normalizeMarketingChannel(null)).toBe('Unknown');

      expect(normalizeCampaignStatus('paused')).toBe('Paused');
      expect(normalizeCampaignStatus('COMPLETED')).toBe('Completed');
      expect(normalizeCampaignStatus('invalid')).toBe('Active');
    });
  });

  describe('sanitizeInquiryIds', () => {
    it('trims, removes blanks, deduplicates, and caps at 500 IDs', () => {
      expect(sanitizeInquiryIds([' inq_1 ', '', 'inq_1', 'inq_2'])).toEqual([
        'inq_1',
        'inq_2',
      ]);

      const many = Array.from({ length: 550 }, (_, i) => `inq_${i}`);
      expect(sanitizeInquiryIds(many)).toHaveLength(500);
    });
  });

  describe('validateCampaignInput', () => {
    it('accepts valid campaign input and rejects invalid dates, negative budget, and >500 attributed inquiries', () => {
      expect(validateCampaignInput(buildValidCampaignInput())).toEqual({});

      const tooMany = Array.from({ length: 501 }, (_, i) => `inq_${i}`);
      const errors = validateCampaignInput(
        buildValidCampaignInput({
          name: ' ',
          startDate: '2026-12-01',
          endDate: '2026-11-01',
          budgetUgx: -500,
          attributedInquiryIds: tooMany,
          notes: 'n'.repeat(2001),
        }),
      );

      expect(errors.name).toBeDefined();
      expect(errors.endDate).toContain('earlier');
      expect(errors.budgetUgx).toBeDefined();
      expect(errors.attributedInquiryIds).toContain('500');
      expect(errors.notes).toBeDefined();
    });

    it('allows duplicate inquiry IDs in raw input if unique count <= 500, and rejects IDs > 128 chars', () => {
      const dedupedValid = Array.from({ length: 505 }, (_, i) =>
        i < 500 ? `inq_${i}` : 'inq_0',
      );
      expect(
        validateCampaignInput(
          buildValidCampaignInput({ attributedInquiryIds: dedupedValid }),
        ),
      ).toEqual({});

      expect(
        validateCampaignInput(
          buildValidCampaignInput({ attributedInquiryIds: ['x'.repeat(129)] }),
        ).attributedInquiryIds,
      ).toContain('128');
    });
  });
});
