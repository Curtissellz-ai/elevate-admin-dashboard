import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeRevenueForecast,
  DEFAULT_STAGE_WEIGHTS,
  loadStageWeights,
  sanitizeStageWeights,
  saveStageWeights,
} from '@/src/services/forecasting';
import {
  createMockInvoice,
  createMockOpportunity,
  createMockPayment,
} from '@/src/test/factories';

describe('forecasting service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('sanitizeStageWeights, loadStageWeights & saveStageWeights', () => {
    it('clamps stage probabilities to 0..100 and persists via localStorage when window exists', () => {
      const sanitized = sanitizeStageWeights({
        'New Lead': -5,
        Qualified: 44.6,
        Negotiation: 150,
        Won: Number.NaN,
      });
      expect(sanitized['New Lead']).toBe(0);
      expect(sanitized.Qualified).toBe(45);
      expect(sanitized.Negotiation).toBe(100);
      expect(sanitized.Won).toBe(100); // fallback default on NaN
      expect(sanitized.Lost).toBe(0);

      expect(loadStageWeights()).toEqual(DEFAULT_STAGE_WEIGHTS);

      vi.stubGlobal('window', { localStorage: globalThis.localStorage });
      const saved = saveStageWeights({ Qualified: 55 });
      expect(saved.Qualified).toBe(55);
      expect(loadStageWeights().Qualified).toBe(55);
    });
  });

  describe('computeRevenueForecast', () => {
    const fixedNow = new Date(2026, 10, 15, 12, 0, 0); // 2026-11-15 (2026-Q4)

    it('separates actual payments, unpaid receivables, open weighted pipeline, time windows, and unscheduled deals', () => {
      const invoices = [
        createMockInvoice({
          id: 'inv_1',
          total: 1000,
          status: 'Partially Paid',
        }),
        createMockInvoice({
          id: 'inv_2',
          total: 500,
          status: 'Sent',
        }),
        createMockInvoice({
          id: 'inv_cancelled',
          total: 9000,
          status: 'Cancelled',
        }),
      ];

      const payments = [
        createMockPayment({
          id: 'pay_1',
          invoiceId: 'inv_1',
          amount: 400,
          paymentDate: '2026-11-05',
        }),
        createMockPayment({
          id: 'pay_2',
          invoiceId: 'inv_prev',
          amount: 300,
          paymentDate: '2026-09-20',
        }),
      ];

      const opportunities = [
        // Open, closing this month & within next 30d (50% weight)
        createMockOpportunity({
          id: 'opp_this_month',
          stage: 'Qualified',
          value: 1000,
          expectedCloseDate: '2026-11-25',
        }),
        // Open, closing next month within 30d & same Q4 quarter (80% weight)
        createMockOpportunity({
          id: 'opp_next_month',
          stage: 'Negotiation',
          value: 2000,
          expectedCloseDate: '2026-12-10',
        }),
        // Open, closing Q1 2027 (20% weight)
        createMockOpportunity({
          id: 'opp_q1',
          stage: 'Contacted',
          value: 3000,
          expectedCloseDate: '2027-01-15',
        }),
        // Open, unscheduled (10% weight)
        createMockOpportunity({
          id: 'opp_unscheduled',
          stage: 'New Lead',
          value: 500,
          expectedCloseDate: '',
        }),
        // Closed Won & Lost (excluded from open pipeline)
        createMockOpportunity({
          id: 'opp_won',
          stage: 'Won',
          value: 4000,
          expectedCloseDate: '2026-11-10',
        }),
        createMockOpportunity({
          id: 'opp_lost',
          stage: 'Lost',
          value: 7000,
          expectedCloseDate: '2026-11-12',
        }),
      ];

      const weights = {
        ...DEFAULT_STAGE_WEIGHTS,
        Qualified: 50,
      };

      const summary = computeRevenueForecast({
        opportunities,
        payments,
        invoices,
        stageWeights: weights,
        now: fixedNow,
      });

      expect(summary.actualRevenue).toBe(700);
      expect(summary.totalInvoicedAmount).toBe(1500);
      expect(summary.unpaidReceivables).toBe(1100); // (1000 - 400) + 500

      expect(summary.openDealsCount).toBe(4);
      expect(summary.openPipelineValue).toBe(6500);
      expect(summary.wonDealsCount).toBe(1);
      expect(summary.wonDealsValue).toBe(4000);
      // 1000*0.5 + 2000*0.8 + 3000*0.2 + 500*0.1 = 500 + 1600 + 600 + 50 = 2750
      expect(summary.weightedForecastRevenue).toBe(2750);

      expect(summary.closingThisMonthValue).toBe(1000);
      expect(summary.closingThisMonthWeighted).toBe(500);
      expect(summary.closingNext30DaysValue).toBe(3000);
      expect(summary.closingNext30DaysWeighted).toBe(2100);
      expect(summary.closingThisQuarterValue).toBe(3000);
      expect(summary.closingThisQuarterWeighted).toBe(2100);
      expect(summary.unscheduledOpenValue).toBe(500);

      expect(summary.monthlyProjections).toHaveLength(6);
      expect(summary.monthlyProjections[0]).toMatchObject({
        monthKey: '2026-11',
        openUnweighted: 1000,
        weightedForecast: 500,
        opportunityCount: 1,
      });
      expect(summary.monthlyProjections[2]).toMatchObject({
        monthKey: '2027-01',
        openUnweighted: 3000,
        weightedForecast: 600,
        opportunityCount: 1,
      });

      expect(summary.quarterlyProjections.map((q) => q.quarterKey)).toEqual([
        '2026-Q4',
        '2027-Q1',
        '2027-Q2',
        '2027-Q3',
      ]);
      expect(summary.quarterlyProjections[0].weightedForecast).toBe(2100);
      expect(summary.quarterlyProjections[1].weightedForecast).toBe(600);

      expect(summary.actualVsProjectedMonthly.map((m) => m.monthKey)).toEqual([
        '2026-08',
        '2026-09',
        '2026-10',
        '2026-11',
        '2026-12',
        '2027-01',
      ]);
      expect(summary.actualVsProjectedMonthly[1].actualRevenue).toBe(300);
      expect(summary.actualVsProjectedMonthly[3]).toMatchObject({
        actualRevenue: 400,
        weightedProjected: 500,
        unweightedOpen: 1000,
      });

      const wonStageRow = summary.stageBreakdown.find((s) => s.stage === 'Won');
      expect(wonStageRow).toMatchObject({
        count: 1,
        totalValue: 4000,
        weightPercent: 100,
        weightedValue: 4000,
      });
    });

    it('handles completely empty datasets without NaN', () => {
      const empty = computeRevenueForecast({
        opportunities: [],
        payments: [],
        invoices: [],
        stageWeights: DEFAULT_STAGE_WEIGHTS,
        now: fixedNow,
      });
      expect(empty.actualRevenue).toBe(0);
      expect(empty.weightedForecastRevenue).toBe(0);
      expect(empty.unscheduledOpenValue).toBe(0);
      expect(empty.monthlyProjections).toHaveLength(6);
      expect(empty.quarterlyProjections).toHaveLength(4);
    });
  });
});
