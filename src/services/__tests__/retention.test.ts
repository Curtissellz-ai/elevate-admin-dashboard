import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeClientRetentionIntelligence,
  DEFAULT_INACTIVITY_THRESHOLD_DAYS,
  loadRetentionThresholdDays,
  saveRetentionThresholdDays,
} from '@/src/services/retention';
import {
  createMockClient,
  createMockClientActivity,
  createMockInvoice,
  createMockPayment,
  createMockProject,
} from '@/src/test/factories';

describe('retention service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('loadRetentionThresholdDays & saveRetentionThresholdDays', () => {
    it('uses default in node mode and clamps 1..365 when window.localStorage is present', () => {
      expect(loadRetentionThresholdDays()).toBe(
        DEFAULT_INACTIVITY_THRESHOLD_DAYS,
      );

      vi.stubGlobal('window', { localStorage: globalThis.localStorage });
      expect(saveRetentionThresholdDays(0)).toBe(1);
      expect(loadRetentionThresholdDays()).toBe(1);

      expect(saveRetentionThresholdDays(999)).toBe(365);
      expect(loadRetentionThresholdDays()).toBe(365);

      globalThis.localStorage.setItem(
        'elevate_retention_inactivity_days_v1',
        'bad-num',
      );
      expect(loadRetentionThresholdDays()).toBe(
        DEFAULT_INACTIVITY_THRESHOLD_DAYS,
      );
    });
  });

  describe('computeClientRetentionIntelligence', () => {
    const fixedNow = new Date(2026, 10, 15, 18, 0, 0); // 2026-11-15 18:00 local

    it('classifies Returning vs First-Time, ignores Cancelled invoices, picks latest activity, and flags inactivity at exact threshold', () => {
      const cliReturning = createMockClient({
        id: 'cli_ret',
        fullName: 'Returning Corp',
        createdAt: new Date(2026, 5, 1, 10, 0, 0),
        updatedAt: new Date(2026, 5, 1, 10, 0, 0),
      });
      const cliInactive = createMockClient({
        id: 'cli_inact',
        fullName: 'Quiet Client',
        createdAt: new Date(2026, 7, 1, 10, 0, 0),
        updatedAt: new Date(2026, 7, 1, 10, 0, 0),
      });
      const cliCancelledOnly = createMockClient({
        id: 'cli_canc',
        fullName: 'Cancelled Quotes Only',
        createdAt: new Date(2026, 10, 10, 10, 0, 0),
        updatedAt: new Date(2026, 10, 10, 10, 0, 0),
      });

      const projects = [
        createMockProject({
          id: 'p1',
          clientId: 'cli_ret',
          status: 'Completed',
          startDate: '2026-08-01',
        }),
        createMockProject({
          id: 'p2',
          clientId: 'cli_ret',
          status: 'In Progress',
          startDate: '2026-11-10',
        }),
        createMockProject({
          id: 'p3',
          clientId: 'cli_inact',
          status: 'Completed',
          startDate: '2026-09-01',
        }),
      ];

      const invoices = [
        createMockInvoice({
          id: 'i1',
          clientId: 'cli_ret',
          total: 2000,
          status: 'Paid',
          issueDate: '2026-11-01',
        }),
        createMockInvoice({
          id: 'i2',
          clientId: 'cli_inact',
          total: 1000,
          status: 'Paid',
          issueDate: '2026-09-10',
        }),
        // Two cancelled invoices must NOT promote cli_canc to Returning
        createMockInvoice({
          id: 'i3',
          clientId: 'cli_canc',
          total: 5000,
          status: 'Cancelled',
          issueDate: '2026-11-11',
        }),
        createMockInvoice({
          id: 'i4',
          clientId: 'cli_canc',
          total: 5000,
          status: 'Cancelled',
          issueDate: '2026-11-12',
        }),
      ];

      const payments = [
        createMockPayment({
          id: 'pay1',
          invoiceId: 'i1',
          clientId: 'cli_ret',
          amount: 2000,
          paymentDate: '2026-11-02',
        }),
        createMockPayment({
          id: 'pay2',
          invoiceId: 'i2',
          clientId: 'cli_inact',
          amount: 1000,
          paymentDate: '2026-09-12',
        }),
      ];

      const activities = [
        createMockClientActivity({
          id: 'a1',
          clientId: 'cli_ret',
          activityType: 'Meeting',
          activityDate: '2026-11-13',
        }),
        createMockClientActivity({
          id: 'a2',
          clientId: 'cli_inact',
          activityType: 'Phone Call',
          activityDate: '2026-10-01', // 45 days before 2026-11-15 -> exact threshold
        }),
      ];

      const summary = computeClientRetentionIntelligence({
        clients: [cliReturning, cliInactive, cliCancelledOnly],
        projects,
        invoices,
        payments,
        activities,
        inactivityDays: 45,
        now: fixedNow,
      });

      expect(summary.totalClients).toBe(3);
      expect(summary.returningClientsCount).toBe(1);
      expect(summary.firstTimeClientsCount).toBe(2);
      expect(summary.repeatBusinessRate).toBe(33.3);
      expect(summary.inactiveClientsCount).toBe(1);
      expect(summary.activeClientsCount).toBe(2);
      expect(summary.totalHistoricalRevenue).toBe(3000);
      expect(summary.averageClientRevenue).toBe(1000);

      // Inactive client sorted first
      expect(summary.profiles[0].client.id).toBe('cli_inact');
      expect(summary.profiles[0].isInactive).toBe(true);
      expect(summary.profiles[0].daysSinceLastActivity).toBe(45);
      expect(summary.profiles[0].lastActivitySource).toBe('Phone Call');

      const retProfile = summary.profiles.find(
        (p) => p.client.id === 'cli_ret',
      );
      expect(retProfile).toMatchObject({
        classification: 'Returning',
        projectCount: 2,
        activeProjectCount: 1,
        invoiceCount: 1,
        paidRevenue: 2000,
        outstandingBalance: 0,
        lastActivitySource: 'Meeting',
        daysSinceLastActivity: 2,
        isInactive: false,
      });

      const cancProfile = summary.profiles.find(
        (p) => p.client.id === 'cli_canc',
      );
      expect(cancProfile).toMatchObject({
        classification: 'First-Time',
        invoiceCount: 0,
        outstandingBalance: 0,
      });
    });

    it('classifies single-project client with >=2 non-cancelled invoices as Returning and flags outstanding balance action', () => {
      const cli = createMockClient({
        id: 'cli_inv_ret',
        createdAt: new Date(2026, 10, 10, 12, 0, 0),
        updatedAt: new Date(2026, 10, 10, 12, 0, 0),
      });
      const summary = computeClientRetentionIntelligence({
        clients: [cli],
        projects: [],
        invoices: [
          createMockInvoice({
            id: 'inv_a',
            clientId: 'cli_inv_ret',
            total: 1000,
            status: 'Sent',
            issueDate: '2026-11-11',
          }),
          createMockInvoice({
            id: 'inv_b',
            clientId: 'cli_inv_ret',
            total: 500,
            status: 'Sent',
            issueDate: '2026-11-12',
          }),
        ],
        payments: [],
        activities: [],
        now: fixedNow,
      });

      expect(summary.profiles[0].classification).toBe('Returning');
      expect(summary.profiles[0].outstandingBalance).toBe(1500);
      expect(summary.profiles[0].suggestedAction).toContain('unpaid balance');
    });
  });
});
