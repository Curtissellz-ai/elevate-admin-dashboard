import {
  MARKETING_CHANNELS,
  type MarketingCampaign,
  type MarketingChannel,
} from '../types/campaign';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';
import type { PaymentRecord } from '../types/invoice';
import type { Opportunity } from '../types/opportunity';
import { isOpenOpportunityStage } from './opportunities';

export interface ChannelPerformanceRow {
  channel: MarketingChannel;
  inquiriesCount: number;
  convertedClientsCount: number;
  conversionRate: number;
  openDealsCount: number;
  attributedPipelineValue: number;
  attributedPaidRevenue: number;
}

export interface CampaignPerformanceRow {
  campaign: MarketingCampaign;
  inquiriesCount: number;
  convertedClientsCount: number;
  conversionRate: number;
  attributedPipelineValue: number;
  attributedPaidRevenue: number;
}

export interface MarketingMonthlyTrendPoint {
  monthKey: string;
  label: string;
  inquiriesCount: number;
  attributedInquiriesCount: number;
  convertedClientsCount: number;
  attributedPaidRevenue: number;
}

export interface MarketingPerformanceSummary {
  totalInquiries: number;
  attributedInquiriesCount: number;
  unattributedInquiriesCount: number;
  convertedClientsCount: number;
  overallConversionRate: number;
  attributedPaidRevenueTotal: number;
  channelRows: ChannelPerformanceRow[];
  campaignRows: CampaignPerformanceRow[];
  monthlyTrends: MarketingMonthlyTrendPoint[];
  inquiryChannelMap: Map<string, { channel: MarketingChannel; campaignName: string | null }>;
}

function normalizeKnownChannel(raw: string | null | undefined): MarketingChannel {
  if (!raw) return 'Unknown';
  const found = MARKETING_CHANNELS.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase(),
  );
  return found ?? 'Unknown';
}

export function computeMarketingPerformance(params: {
  inquiries: Inquiry[];
  clients: Client[];
  opportunities: Opportunity[];
  payments: PaymentRecord[];
  campaigns: MarketingCampaign[];
  now?: Date;
}): MarketingPerformanceSummary {
  const now = params.now ?? new Date();
  const campaignById = new Map(params.campaigns.map((c) => [c.id, c]));

  // Map inquiry -> campaign (first explicit campaign attributing the inquiry)
  const campaignByInquiryId = new Map<string, MarketingCampaign>();
  for (const camp of params.campaigns) {
    for (const inqId of camp.attributedInquiryIds) {
      if (!campaignByInquiryId.has(inqId)) {
        campaignByInquiryId.set(inqId, camp);
      }
    }
  }

  // Map inquiry -> opportunity (for channel/campaign set on opportunity)
  const oppByInquiryId = new Map<string, Opportunity>();
  for (const opp of params.opportunities) {
    if (opp.inquiryId && !oppByInquiryId.has(opp.inquiryId)) {
      oppByInquiryId.set(opp.inquiryId, opp);
    }
  }

  // Map clientId -> paid revenue strictly from actual payments
  const paidByClientId = new Map<string, number>();
  for (const pay of params.payments) {
    if (!pay.clientId) continue;
    paidByClientId.set(
      pay.clientId,
      (paidByClientId.get(pay.clientId) ?? 0) + pay.amount,
    );
  }

  // Resolve each inquiry's attribution strictly from records (or 'Unknown')
  const inquiryChannelMap = new Map<
    string,
    { channel: MarketingChannel; campaignId: string | null; campaignName: string | null }
  >();

  for (const inq of params.inquiries) {
    const camp = campaignByInquiryId.get(inq.id);
    if (camp) {
      inquiryChannelMap.set(inq.id, {
        channel: camp.channel,
        campaignId: camp.id,
        campaignName: camp.name,
      });
      continue;
    }

    const opp = oppByInquiryId.get(inq.id);
    if (opp) {
      const oppCamp = opp.campaignId ? campaignById.get(opp.campaignId) : null;
      const oppChannel = normalizeKnownChannel(
        oppCamp?.channel ?? opp.sourceChannel,
      );
      inquiryChannelMap.set(inq.id, {
        channel: oppChannel,
        campaignId: oppCamp?.id ?? opp.campaignId ?? null,
        campaignName: oppCamp?.name ?? null,
      });
      continue;
    }

    inquiryChannelMap.set(inq.id, {
      channel: 'Unknown',
      campaignId: null,
      campaignName: null,
    });
  }

  // Resolve each client's attribution strictly from linked inquiry or client's opportunities (or 'Unknown')
  const clientAttributionMap = new Map<
    string,
    { channel: MarketingChannel; campaignId: string | null }
  >();

  // Pre-index attributed opportunities by clientId & opportunities by campaignId
  const attributedOppByClientId = new Map<string, Opportunity>();
  const oppsByCampaignId = new Map<string, Opportunity[]>();
  const openOppsByInquiryId = new Map<string, Opportunity[]>();
  for (const opp of params.opportunities) {
    if (
      opp.clientId &&
      !attributedOppByClientId.has(opp.clientId) &&
      (opp.campaignId || (opp.sourceChannel && opp.sourceChannel !== 'Unknown'))
    ) {
      attributedOppByClientId.set(opp.clientId, opp);
    }
    if (opp.campaignId) {
      const list = oppsByCampaignId.get(opp.campaignId);
      if (list) list.push(opp);
      else oppsByCampaignId.set(opp.campaignId, [opp]);
    }
    if (isOpenOpportunityStage(opp.stage) && opp.inquiryId) {
      const list = openOppsByInquiryId.get(opp.inquiryId);
      if (list) list.push(opp);
      else openOppsByInquiryId.set(opp.inquiryId, [opp]);
    }
  }

  for (const client of params.clients) {
    if (client.sourceInquiryId) {
      const inqAttr = inquiryChannelMap.get(client.sourceInquiryId);
      if (inqAttr) {
        clientAttributionMap.set(client.id, {
          channel: inqAttr.channel,
          campaignId: inqAttr.campaignId,
        });
        continue;
      }
      const directCamp = campaignByInquiryId.get(client.sourceInquiryId);
      if (directCamp) {
        clientAttributionMap.set(client.id, {
          channel: directCamp.channel,
          campaignId: directCamp.id,
        });
        continue;
      }
    }

    const clientOpp = attributedOppByClientId.get(client.id);
    if (clientOpp) {
      const oppCamp = clientOpp.campaignId
        ? campaignById.get(clientOpp.campaignId)
        : null;
      clientAttributionMap.set(client.id, {
        channel: normalizeKnownChannel(
          oppCamp?.channel ?? clientOpp.sourceChannel,
        ),
        campaignId: oppCamp?.id ?? clientOpp.campaignId ?? null,
      });
      continue;
    }

    clientAttributionMap.set(client.id, {
      channel: 'Unknown',
      campaignId: null,
    });
  }

  // Channel metrics
  const channelAcc = new Map<
    MarketingChannel,
    {
      inquiriesCount: number;
      convertedClientsCount: number;
      openDealsCount: number;
      attributedPipelineValue: number;
      attributedPaidRevenue: number;
    }
  >();

  const ensureChannelBucket = (ch: MarketingChannel) => {
    let bucket = channelAcc.get(ch);
    if (!bucket) {
      bucket = {
        inquiriesCount: 0,
        convertedClientsCount: 0,
        openDealsCount: 0,
        attributedPipelineValue: 0,
        attributedPaidRevenue: 0,
      };
      channelAcc.set(ch, bucket);
    }
    return bucket;
  };

  for (const inq of params.inquiries) {
    const attr = inquiryChannelMap.get(inq.id);
    const ch = attr?.channel ?? 'Unknown';
    ensureChannelBucket(ch).inquiriesCount += 1;
  }

  let attributedPaidRevenueTotal = 0;
  for (const client of params.clients) {
    const attr = clientAttributionMap.get(client.id);
    const ch = attr?.channel ?? 'Unknown';
    const bucket = ensureChannelBucket(ch);
    // Converted clients counted when sourceInquiryId links to inquiry
    if (client.sourceInquiryId) {
      bucket.convertedClientsCount += 1;
    }
    const clientPaid = paidByClientId.get(client.id) ?? 0;
    bucket.attributedPaidRevenue += clientPaid;
    if (ch !== 'Unknown') {
      attributedPaidRevenueTotal += clientPaid;
    }
  }

  for (const opp of params.opportunities) {
    if (!isOpenOpportunityStage(opp.stage)) continue;
    const oppCamp = opp.campaignId ? campaignById.get(opp.campaignId) : null;
    let ch = normalizeKnownChannel(oppCamp?.channel ?? opp.sourceChannel);
    if (ch === 'Unknown' && opp.inquiryId) {
      ch = inquiryChannelMap.get(opp.inquiryId)?.channel ?? 'Unknown';
    }
    if (ch === 'Unknown' && opp.clientId) {
      ch = clientAttributionMap.get(opp.clientId)?.channel ?? 'Unknown';
    }
    const bucket = ensureChannelBucket(ch);
    bucket.openDealsCount += 1;
    bucket.attributedPipelineValue += opp.value;
  }

  const channelRows: ChannelPerformanceRow[] = Array.from(channelAcc.entries())
    .map(([channel, data]) => ({
      channel,
      inquiriesCount: data.inquiriesCount,
      convertedClientsCount: data.convertedClientsCount,
      conversionRate:
        data.inquiriesCount > 0
          ? Math.round(
              (data.convertedClientsCount / data.inquiriesCount) * 1000,
            ) / 10
          : 0,
      openDealsCount: data.openDealsCount,
      attributedPipelineValue: Math.round(data.attributedPipelineValue),
      attributedPaidRevenue: Math.round(data.attributedPaidRevenue),
    }))
    .sort((a, b) => {
      if (a.channel === 'Unknown' && b.channel !== 'Unknown') return 1;
      if (b.channel === 'Unknown' && a.channel !== 'Unknown') return -1;
      if (b.inquiriesCount !== a.inquiriesCount) {
        return b.inquiriesCount - a.inquiriesCount;
      }
      return b.attributedPaidRevenue - a.attributedPaidRevenue;
    });

  // Per-campaign metrics
  const clientBySourceInquiry = new Map<string, Client>();
  for (const client of params.clients) {
    if (client.sourceInquiryId) {
      clientBySourceInquiry.set(client.sourceInquiryId, client);
    }
  }

  const campaignRows: CampaignPerformanceRow[] = params.campaigns.map((camp) => {
    const campInqIds = new Set(camp.attributedInquiryIds);
    const campOpps = oppsByCampaignId.get(camp.id) ?? [];
    for (const opp of campOpps) {
      if (opp.inquiryId) {
        campInqIds.add(opp.inquiryId);
      }
    }

    const linkedClientIds = new Set<string>();
    for (const inqId of campInqIds) {
      const cli = clientBySourceInquiry.get(inqId);
      if (cli) linkedClientIds.add(cli.id);
    }
    for (const opp of campOpps) {
      if (opp.clientId) {
        linkedClientIds.add(opp.clientId);
      }
    }

    let attributedPaidRevenue = 0;
    for (const cliId of linkedClientIds) {
      attributedPaidRevenue += paidByClientId.get(cliId) ?? 0;
    }

    const countedOppIds = new Set<string>();
    let attributedPipelineValue = 0;
    for (const o of campOpps) {
      if (isOpenOpportunityStage(o.stage) && !countedOppIds.has(o.id)) {
        countedOppIds.add(o.id);
        attributedPipelineValue += o.value;
      }
    }
    for (const inqId of campInqIds) {
      const inqOpps = openOppsByInquiryId.get(inqId);
      if (!inqOpps) continue;
      for (const o of inqOpps) {
        if (!countedOppIds.has(o.id)) {
          countedOppIds.add(o.id);
          attributedPipelineValue += o.value;
        }
      }
    }

    const inquiriesCount = campInqIds.size;
    let convertedClientsCount = 0;
    for (const id of campInqIds) {
      if (clientBySourceInquiry.has(id)) convertedClientsCount += 1;
    }

    return {
      campaign: camp,
      inquiriesCount,
      convertedClientsCount,
      conversionRate:
        inquiriesCount > 0
          ? Math.round((convertedClientsCount / inquiriesCount) * 1000) / 10
          : 0,
      attributedPipelineValue: Math.round(attributedPipelineValue),
      attributedPaidRevenue: Math.round(attributedPaidRevenue),
    };
  });

  // Monthly trend buckets (last 6 months) via single pass over inquiries and payments
  const monthInquiryBuckets = new Map<
    string,
    { inquiriesCount: number; attributedInquiriesCount: number; convertedClientsCount: number }
  >();
  for (const inq of params.inquiries) {
    if (!inq.createdAt) continue;
    const inqKey = `${inq.createdAt.getFullYear()}-${String(
      inq.createdAt.getMonth() + 1,
    ).padStart(2, '0')}`;
    const b = monthInquiryBuckets.get(inqKey) ?? {
      inquiriesCount: 0,
      attributedInquiriesCount: 0,
      convertedClientsCount: 0,
    };
    b.inquiriesCount += 1;
    const attr = inquiryChannelMap.get(inq.id);
    if (attr && attr.channel !== 'Unknown') {
      b.attributedInquiriesCount += 1;
    }
    if (clientBySourceInquiry.has(inq.id)) {
      b.convertedClientsCount += 1;
    }
    monthInquiryBuckets.set(inqKey, b);
  }

  const monthPaidBuckets = new Map<string, number>();
  for (const pay of params.payments) {
    if (pay.paymentDate.length < 7) continue;
    const mk = pay.paymentDate.slice(0, 7);
    const cliAttr = clientAttributionMap.get(pay.clientId);
    if (cliAttr && cliAttr.channel !== 'Unknown') {
      monthPaidBuckets.set(mk, (monthPaidBuckets.get(mk) ?? 0) + pay.amount);
    }
  }

  const monthlyTrends: MarketingMonthlyTrendPoint[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      '0',
    )}`;
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      year: '2-digit',
    }).format(d);
    const inqStats = monthInquiryBuckets.get(monthKey);

    monthlyTrends.push({
      monthKey,
      label,
      inquiriesCount: inqStats?.inquiriesCount ?? 0,
      attributedInquiriesCount: inqStats?.attributedInquiriesCount ?? 0,
      convertedClientsCount: inqStats?.convertedClientsCount ?? 0,
      attributedPaidRevenue: Math.round(monthPaidBuckets.get(monthKey) ?? 0),
    });
  }

  const totalInquiries = params.inquiries.length;
  const attributedInquiriesCount = Array.from(inquiryChannelMap.values()).filter(
    (a) => a.channel !== 'Unknown',
  ).length;
  const unattributedInquiriesCount = totalInquiries - attributedInquiriesCount;
  const convertedClientsCount = params.clients.filter(
    (c) => Boolean(c.sourceInquiryId),
  ).length;
  const overallConversionRate =
    totalInquiries > 0
      ? Math.round((convertedClientsCount / totalInquiries) * 1000) / 10
      : 0;

  const publicChannelMap = new Map<
    string,
    { channel: MarketingChannel; campaignName: string | null }
  >();
  for (const [k, v] of inquiryChannelMap.entries()) {
    publicChannelMap.set(k, {
      channel: v.channel,
      campaignName: v.campaignName,
    });
  }

  return {
    totalInquiries,
    attributedInquiriesCount,
    unattributedInquiriesCount,
    convertedClientsCount,
    overallConversionRate,
    attributedPaidRevenueTotal: Math.round(attributedPaidRevenueTotal),
    channelRows,
    campaignRows,
    monthlyTrends,
    inquiryChannelMap: publicChannelMap,
  };
}
