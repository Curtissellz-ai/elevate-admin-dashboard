import { describe, expect, it } from 'vitest';
import {
  buildOpportunityFromInquiryDocId,
  computeOpenPipelineValue,
  filterOpportunitiesByDateWindow,
  isOpenOpportunityStage,
  normalizeOpportunityStage,
  resolveUpdatedOpportunityInquiryId,
  validateOpportunityInput,
} from '@/src/services/opportunities';
import { createMockOpportunity } from '@/src/test/factories';
import type { OpportunityInput } from '@/src/types/opportunity';

function buildValidOpportunityInput(
  overrides: Partial<OpportunityInput> = {},
): OpportunityInput {
  return {
    title: 'Kampala Labs — Portal',
    inquiryId: null,
    clientId: 'cli_1',
    serviceId: 'svc_1',
    stage: 'Qualified',
    value: 4500000,
    currency: 'UGX',
    expectedCloseDate: '2026-11-25',
    priority: 'High',
    sourceChannel: 'Website',
    campaignId: null,
    notes: '',
    lostReason: '',
    ...overrides,
  };
}

describe('opportunities service pure helpers', () => {
  describe('normalizeOpportunityStage & isOpenOpportunityStage', () => {
    it('normalizes stage strings and distinguishes open vs closed stages', () => {
      expect(normalizeOpportunityStage('proposal sent')).toBe('Proposal Sent');
      expect(normalizeOpportunityStage('WON')).toBe('Won');
      expect(normalizeOpportunityStage('unknown')).toBe('New Lead');

      expect(isOpenOpportunityStage('New Lead')).toBe(true);
      expect(isOpenOpportunityStage('Negotiation')).toBe(true);
      expect(isOpenOpportunityStage('Won')).toBe(false);
      expect(isOpenOpportunityStage('Lost')).toBe(false);
    });
  });

  describe('validateOpportunityInput', () => {
    it('accepts valid input and rejects invalid title, negative value, bad date, or excessive ID lengths', () => {
      expect(validateOpportunityInput(buildValidOpportunityInput())).toEqual({});

      const errors = validateOpportunityInput(
        buildValidOpportunityInput({
          title: '',
          value: -10,
          currency: '',
          expectedCloseDate: '2026-02-30',
          inquiryId: 'x'.repeat(129),
          lostReason: 'r'.repeat(501),
        }),
      );
      expect(errors.title).toBeDefined();
      expect(errors.value).toBeDefined();
      expect(errors.currency).toBeDefined();
      expect(errors.expectedCloseDate).toBeDefined();
      expect(errors.inquiryId).toBeDefined();
      expect(errors.lostReason).toBeDefined();
    });
  });

  describe('resolveUpdatedOpportunityInquiryId', () => {
    it('permanently locks existing non-null inquiryId against modification or removal', () => {
      expect(resolveUpdatedOpportunityInquiryId('inq_10', 'inq_99')).toBe('inq_10');
      expect(resolveUpdatedOpportunityInquiryId('inq_10', null)).toBe('inq_10');
      expect(resolveUpdatedOpportunityInquiryId(' inq_10 ', '')).toBe('inq_10');
    });

    it('allows setting or clearing inquiryId when no inquiry was previously linked', () => {
      expect(resolveUpdatedOpportunityInquiryId(null, ' inq_22 ')).toBe('inq_22');
      expect(resolveUpdatedOpportunityInquiryId('', null)).toBeNull();
      expect(resolveUpdatedOpportunityInquiryId('   ', '   ')).toBeNull();
    });
  });

  describe('computeOpenPipelineValue & filterOpportunitiesByDateWindow', () => {
    const fixedNow = new Date(2026, 10, 15, 10, 0, 0); // 2026-11-15

    it('sums only open pipeline opportunities', () => {
      const opps = [
        createMockOpportunity({ stage: 'Qualified', value: 1000000 }),
        createMockOpportunity({ stage: 'Negotiation', value: 2500000.5 }),
        createMockOpportunity({ stage: 'Won', value: 5000000 }),
        createMockOpportunity({ stage: 'Lost', value: 3000000 }),
      ];
      expect(computeOpenPipelineValue(opps)).toBe(3500000.5);
    });

    it('filters opportunities by All, This Month, Next 30 Days, and Overdue', () => {
      const pastOpen = createMockOpportunity({
        id: 'past_open',
        stage: 'Proposal Sent',
        expectedCloseDate: '2026-11-10',
      });
      const pastWon = createMockOpportunity({
        id: 'past_won',
        stage: 'Won',
        expectedCloseDate: '2026-11-10',
      });
      const nextWeekOpen = createMockOpportunity({
        id: 'next_week',
        stage: 'Qualified',
        expectedCloseDate: '2026-11-22',
      });
      const nextMonthOpen = createMockOpportunity({
        id: 'next_month',
        stage: 'Contacted',
        expectedCloseDate: '2026-12-10',
      });
      const unscheduled = createMockOpportunity({
        id: 'unscheduled',
        stage: 'New Lead',
        expectedCloseDate: '',
      });

      const all = [pastOpen, pastWon, nextWeekOpen, nextMonthOpen, unscheduled];

      expect(filterOpportunitiesByDateWindow(all, 'All', fixedNow)).toHaveLength(
        5,
      );
      expect(
        filterOpportunitiesByDateWindow(all, 'This Month', fixedNow).map(
          (o) => o.id,
        ),
      ).toEqual(['past_open', 'past_won', 'next_week']);
      expect(
        filterOpportunitiesByDateWindow(all, 'Next 30 Days', fixedNow).map(
          (o) => o.id,
        ),
      ).toEqual(['next_week', 'next_month']);
      expect(
        filterOpportunitiesByDateWindow(all, 'Overdue', fixedNow).map(
          (o) => o.id,
        ),
      ).toEqual(['past_open']);
    });
  });

  describe('buildOpportunityFromInquiryDocId', () => {
    it('builds deterministic opp_inq_<id>', () => {
      expect(buildOpportunityFromInquiryDocId(' inq_5 ')).toBe('opp_inq_inq_5');
    });
  });
});
