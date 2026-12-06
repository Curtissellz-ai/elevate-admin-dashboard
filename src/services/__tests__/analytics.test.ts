import { describe, expect, it } from 'vitest';
import {
  computeBusinessAnalytics,
  createDefaultDateFilter,
} from '@/src/services/analytics';
import { evaluateInquiryIntelligence, DEFAULT_AUTOMATION_CONFIG } from '@/src/services/leadIntelligence';
import {
  createMockClient,
  createMockFollowUp,
  createMockInquiry,
  createMockInvoice,
  createMockPayment,
  createMockProject,
  createMockTask,
} from '@/src/test/factories';

describe('analytics service', () => {
  const fixedNow = new Date(2026, 10, 15, 12, 0, 0); // 2026-11-15

  describe('createDefaultDateFilter', () => {
    it('returns all preset with 30-day custom default window', () => {
      expect(createDefaultDateFilter(fixedNow)).toEqual({
        preset: 'all',
        customStart: '2026-10-17',
        customEnd: '2026-11-15',
      });
    });
  });

  describe('computeBusinessAnalytics', () => {
    const inqRecent = createMockInquiry({
      id: 'inq_recent',
      business: 'Nile Tech',
      email: 'lead@niletech.co.ug',
      message: 'Need a custom ecommerce web portal quote urgently.',
      status: 'Pending',
      createdAt: new Date(2026, 10, 10, 9, 0, 0), // within 7d
    });
    const inqPrev = createMockInquiry({
      id: 'inq_prev',
      business: 'Older Co',
      email: 'old@gmail.com',
      message: 'Consulting inquiry.',
      status: 'Completed',
      createdAt: new Date(2026, 9, 25, 9, 0, 0), // 21 days ago (outside 7d, inside 30d)
    });

    const clients = [
      createMockClient({
        id: 'cli_1',
        sourceInquiryId: 'inq_prev',
        createdAt: new Date(2026, 9, 26, 10, 0, 0),
      }),
      createMockClient({
        id: 'cli_2',
        sourceInquiryId: null,
        createdAt: new Date(2026, 10, 12, 10, 0, 0),
      }),
    ];

    const projects = [
      createMockProject({ id: 'p1', status: 'In Progress' }),
      createMockProject({ id: 'p2', status: 'Under Review' }),
      createMockProject({ id: 'p3', status: 'Completed' }),
      createMockProject({ id: 'p4', status: 'Pending' }),
    ];

    const invoices = [
      createMockInvoice({
        id: 'inv_1',
        total: 1000,
        status: 'Partially Paid',
        issueDate: '2026-11-11',
        dueDate: '2026-11-12', // overdue on Nov 15
      }),
      createMockInvoice({
        id: 'inv_cancelled',
        total: 8000,
        status: 'Cancelled',
        issueDate: '2026-11-12',
      }),
    ];

    const payments = [
      createMockPayment({
        id: 'pay_1',
        invoiceId: 'inv_1',
        amount: 400,
        paymentDate: '2026-11-13',
      }),
      createMockPayment({
        id: 'pay_old',
        invoiceId: 'inv_old',
        amount: 200,
        paymentDate: '2026-11-05', // inside previous 7d window (Nov 2..Nov 8)
      }),
    ];

    const tasks = [
      createMockTask({ id: 't1', dueDate: '2026-11-10', status: 'To Do' }),
    ];
    const followUps = [
      createMockFollowUp({
        id: 'f1',
        dueDate: '2026-11-14',
        status: 'To Do',
      }),
      createMockFollowUp({
        id: 'f2',
        dueDate: '2026-11-15',
        dueTime: '15:00',
        status: 'To Do',
      }),
    ];

    const leadIntelMap = new Map([
      [
        inqRecent.id,
        evaluateInquiryIntelligence(inqRecent, {
          linkedClient: null,
          activeFollowUps: [],
          config: DEFAULT_AUTOMATION_CONFIG,
          now: fixedNow,
        }),
      ],
    ]);

    it('computes 7d filtered metrics, period-over-period growth, and billing totals', () => {
      const summary = computeBusinessAnalytics(
        {
          inquiries: [inqRecent, inqPrev],
          clients,
          projects,
          invoices,
          payments,
          tasks,
          followUps,
          leadIntelMap,
          dateFilter: {
            preset: '7d',
            customStart: '2026-11-09',
            customEnd: '2026-11-15',
          },
        },
        fixedNow,
      );

      expect(summary.rangeLabel).toBe('Last 7 Days');
      expect(summary.totalInquiries).toBe(1);
      expect(summary.newInquiriesInPeriod).toBe(1);
      expect(summary.unansweredInquiries).toBe(1);
      expect(summary.highPriorityInquiries).toBe(1);
      expect(summary.newClientsInPeriod).toBe(1);

      expect(summary.totalProjects).toBe(4);
      expect(summary.activeProjects).toBe(2);
      expect(summary.completedProjects).toBe(1);
      expect(summary.pendingProjects).toBe(1);

      expect(summary.totalInvoicedAmount).toBe(1000);
      expect(summary.totalRecordedPayments).toBe(400);
      expect(summary.outstandingBalances).toBe(600);
      expect(summary.overdueInvoices).toBe(1);
      expect(summary.overdueTasks).toBe(1);
      expect(summary.overdueFollowUps).toBe(1);
      expect(summary.dueTodayFollowUps).toBe(1);

      // Payments: 400 current 7d vs 200 prior 7d -> +100%
      expect(summary.growth.payments).toEqual({
        current: 400,
        previous: 200,
        deltaPct: 100,
      });
      // Clients: 1 current 7d vs 0 prior 7d -> deltaPct: null
      expect(summary.growth.clients).toEqual({
        current: 1,
        previous: 0,
        deltaPct: null,
      });
    });

    it('supports custom date windows and falls back to All Time when custom bounds are invalid', () => {
      const custom = computeBusinessAnalytics(
        {
          inquiries: [inqRecent, inqPrev],
          clients,
          projects,
          invoices,
          payments,
          tasks,
          dateFilter: {
            preset: 'custom',
            customStart: '2026-10-01',
            customEnd: '2026-10-31',
          },
        },
        fixedNow,
      );
      expect(custom.rangeLabel).toBe('2026-10-01 to 2026-10-31');
      expect(custom.totalInquiries).toBe(1);
      expect(custom.convertedLeads).toBe(1);
      expect(custom.conversionRate).toBe(100);

      const invalidCustom = computeBusinessAnalytics(
        {
          inquiries: [inqRecent, inqPrev],
          clients,
          projects,
          invoices,
          payments,
          tasks,
          dateFilter: {
            preset: 'custom',
            customStart: '2026-11-20',
            customEnd: '2026-11-01', // inverted
          },
        },
        fixedNow,
      );
      expect(invalidCustom.rangeLabel).toBe('All Time');
      expect(invalidCustom.totalInquiries).toBe(2);
      expect(invalidCustom.monthlyInvoiced).toHaveLength(6);
      expect(invalidCustom.monthlyPayments).toHaveLength(6);
    });
  });
});
