import { describe, expect, it } from 'vitest';
import { computeMarketingPerformance } from '@/src/services/marketingAnalytics';
import {
  createMockCampaign,
  createMockClient,
  createMockInquiry,
  createMockOpportunity,
  createMockPayment,
} from '@/src/test/factories';

describe('marketingAnalytics service', () => {
  const fixedNow = new Date(2026, 10, 15, 12, 0, 0); // 2026-11-15

  it('resolves attribution precedence (campaign > opportunity > Unknown), deduplicates campaign client revenue, and tracks 6-month trends', () => {
    const inquiries = [
      createMockInquiry({
        id: 'inq_camp',
        createdAt: new Date(2026, 10, 2, 10, 0, 0),
      }),
      createMockInquiry({
        id: 'inq_opp',
        createdAt: new Date(2026, 10, 4, 10, 0, 0),
      }),
      createMockInquiry({
        id: 'inq_unknown',
        createdAt: new Date(2026, 9, 12, 10, 0, 0),
      }),
    ];

    const campaigns = [
      createMockCampaign({
        id: 'cmp_1',
        name: 'Nov Search Ads',
        channel: 'Google Search',
        budgetUgx: 1000000,
        attributedInquiryIds: ['inq_camp'],
      }),
    ];

    const clients = [
      createMockClient({
        id: 'cli_camp',
        sourceInquiryId: 'inq_camp',
      }),
      createMockClient({
        id: 'cli_opp',
        sourceInquiryId: 'inq_opp',
      }),
      createMockClient({
        id: 'cli_direct_opp',
        sourceInquiryId: null,
      }),
    ];

    const opportunities = [
      // Linked both by inquiryId and campaignId to cli_camp
      createMockOpportunity({
        id: 'opp_1',
        inquiryId: 'inq_camp',
        clientId: 'cli_camp',
        campaignId: 'cmp_1',
        sourceChannel: 'Website', // campaign channel ('Google Search') takes precedence
        stage: 'Proposal Sent',
        value: 3000000,
      }),
      createMockOpportunity({
        id: 'opp_2',
        inquiryId: 'inq_opp',
        clientId: 'cli_opp',
        campaignId: null,
        sourceChannel: 'Referral',
        stage: 'Qualified',
        value: 2000000,
      }),
      createMockOpportunity({
        id: 'opp_3',
        inquiryId: null,
        clientId: 'cli_direct_opp',
        campaignId: null,
        sourceChannel: 'Social Media',
        stage: 'Won',
        value: 1500000,
      }),
    ];

    const payments = [
      createMockPayment({
        id: 'pay_1',
        clientId: 'cli_camp',
        amount: 1200000,
        paymentDate: '2026-11-10',
      }),
      createMockPayment({
        id: 'pay_2',
        clientId: 'cli_opp',
        amount: 800000,
        paymentDate: '2026-11-11',
      }),
      createMockPayment({
        id: 'pay_3',
        clientId: 'cli_direct_opp',
        amount: 500000,
        paymentDate: '2026-10-20',
      }),
    ];

    const result = computeMarketingPerformance({
      inquiries,
      clients,
      opportunities,
      payments,
      campaigns,
      now: fixedNow,
    });

    expect(result.totalInquiries).toBe(3);
    expect(result.attributedInquiriesCount).toBe(2);
    expect(result.unattributedInquiriesCount).toBe(1);
    expect(result.convertedClientsCount).toBe(2);
    expect(result.overallConversionRate).toBe(66.7);
    expect(result.attributedPaidRevenueTotal).toBe(2500000);

    expect(result.inquiryChannelMap.get('inq_camp')).toEqual({
      channel: 'Google Search',
      campaignName: 'Nov Search Ads',
    });
    expect(result.inquiryChannelMap.get('inq_opp')).toEqual({
      channel: 'Referral',
      campaignName: null,
    });
    expect(result.inquiryChannelMap.get('inq_unknown')).toEqual({
      channel: 'Unknown',
      campaignName: null,
    });

    // Unknown channel is sorted last
    expect(result.channelRows[result.channelRows.length - 1].channel).toBe(
      'Unknown',
    );
    const searchRow = result.channelRows.find(
      (r) => r.channel === 'Google Search',
    );
    expect(searchRow).toMatchObject({
      inquiriesCount: 1,
      convertedClientsCount: 1,
      conversionRate: 100,
      openDealsCount: 1,
      attributedPipelineValue: 3000000,
      attributedPaidRevenue: 1200000,
    });

    // cli_camp is linked via both sourceInquiryId and opp_1.clientId -> revenue counted once (1,200,000)
    expect(result.campaignRows[0]).toMatchObject({
      inquiriesCount: 1,
      convertedClientsCount: 1,
      conversionRate: 100,
      attributedPipelineValue: 3000000,
      attributedPaidRevenue: 1200000,
    });

    expect(result.monthlyTrends).toHaveLength(6);
    const oct = result.monthlyTrends.find((m) => m.monthKey === '2026-10');
    const nov = result.monthlyTrends.find((m) => m.monthKey === '2026-11');
    expect(oct).toMatchObject({
      inquiriesCount: 1,
      attributedInquiriesCount: 0,
      attributedPaidRevenue: 500000,
    });
    expect(nov).toMatchObject({
      inquiriesCount: 2,
      attributedInquiriesCount: 2,
      convertedClientsCount: 2,
      attributedPaidRevenue: 2000000,
    });
  });

  it('handles empty inputs safely', () => {
    const empty = computeMarketingPerformance({
      inquiries: [],
      clients: [],
      opportunities: [],
      payments: [],
      campaigns: [],
      now: fixedNow,
    });
    expect(empty.totalInquiries).toBe(0);
    expect(empty.overallConversionRate).toBe(0);
    expect(empty.attributedPaidRevenueTotal).toBe(0);
    expect(empty.channelRows).toEqual([]);
    expect(empty.monthlyTrends).toHaveLength(6);
  });
});
