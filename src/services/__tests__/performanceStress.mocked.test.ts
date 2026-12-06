import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInMemoryFirestore } from '@/src/test/inMemoryFirestore';
import {
  createMockCampaign,
  createMockClient,
  createMockClientActivity,
  createMockFollowUp,
  createMockInquiry,
  createMockInvoice,
  createMockOpportunity,
  createMockPayment,
  createMockProject,
  createMockQuotation,
  createMockTask,
  resetFactoryIds,
} from '@/src/test/factories';

const harness = vi.hoisted(() => ({
  instance: null as ReturnType<typeof createInMemoryFirestore> | null,
}));

vi.mock('firebase/firestore', async () => {
  const { createInMemoryFirestore: createHarness } = await import(
    '@/src/test/inMemoryFirestore'
  );
  if (!harness.instance) {
    harness.instance = createHarness();
  }
  return harness.instance.firestoreModule;
});

vi.mock('@/src/lib/firebase', async () => {
  const { createInMemoryFirestore: createHarness } = await import(
    '@/src/test/inMemoryFirestore'
  );
  if (!harness.instance) {
    harness.instance = createHarness();
  }
  const db = harness.instance.firestoreModule.getFirestore();
  return {
    AUTHORIZED_ADMIN_UID: 'QdOepojzpPV8cTB8jSqgU003lGL2',
    INQUIRIES_COLLECTION: 'inquiries',
    CLIENTS_COLLECTION: 'clients',
    PROJECTS_COLLECTION: 'projects',
    INVOICES_COLLECTION: 'invoices',
    PAYMENTS_COLLECTION: 'payments',
    TASKS_COLLECTION: 'tasks',
    CLIENT_ACTIVITIES_COLLECTION: 'clientActivities',
    SERVICES_COLLECTION: 'services',
    OPPORTUNITIES_COLLECTION: 'opportunities',
    QUOTATIONS_COLLECTION: 'quotations',
    CAMPAIGNS_COLLECTION: 'campaigns',
    isFirebaseConfigured: () => true,
    auth: harness.instance.authState,
    db,
  };
});

import { computeBusinessAnalytics, createDefaultDateFilter } from '../analytics';
import {
  buildNotificationFeed,
  logKeyBusinessActivity,
  runPendingInquiryFollowUpAutomation,
} from '../automation';
import { convertInquiryToClient, fetchClients } from '../clients';
import { createFollowUpIdempotently } from '../followUps';
import { computeRevenueForecast, DEFAULT_STAGE_WEIGHTS } from '../forecasting';
import { fetchInquiries, subscribeToInquiries } from '../inquiries';
import {
  computeInvoicePaidAmount,
  computeOutstandingBalance,
  fetchInvoices,
  isInvoiceOverdue,
} from '../invoices';
import {
  buildLeadIntelligenceMap,
  DEFAULT_AUTOMATION_CONFIG,
} from '../leadIntelligence';
import { computeMarketingPerformance } from '../marketingAnalytics';
import {
  convertAcceptedQuotationToInvoice,
  createQuotation,
  fetchQuotations,
} from '../quotations';
import { computeClientRetentionIntelligence } from '../retention';
import { serializeInquiriesToCsv } from '@/src/utils/csvExport';
import type { InquiryStatus } from '@/src/types/inquiry';
import type { InvoiceStatus } from '@/src/types/invoice';
import type { OpportunityStage } from '@/src/types/opportunity';
import type { ProjectStatus } from '@/src/types/project';

function getHarness() {
  if (!harness.instance) {
    throw new Error('In-memory Firestore harness not initialized.');
  }
  return harness.instance;
}

function buildLargeDataset() {
  resetFactoryIds();
  const baseDate = new Date('2026-11-29T10:00:00.000Z');

  const inquiries = Array.from({ length: 1000 }, (_, i) => {
    const status: InquiryStatus =
      i % 3 === 0 ? 'Pending' : i % 3 === 1 ? 'In Progress' : 'Completed';
    return createMockInquiry({
      id: `inq_${i + 1}`,
      name: `Lead Contact ${i + 1}`,
      email: i % 4 === 0 ? `lead${i + 1}@gmail.com` : `lead${i + 1}@enterprise${i % 50}.co.ug`,
      business: `Enterprise Co ${i + 1}`,
      message:
        i % 2 === 0
          ? 'Urgent web portal and CRM workflow quote needed with timeline and enterprise budget.'
          : 'Looking for branding and marketing advisory.',
      status,
      createdAt: new Date(baseDate.getTime() - (i % 90) * 24 * 60 * 60 * 1000),
    });
  });

  const clients = Array.from({ length: 500 }, (_, i) =>
    createMockClient({
      id: `cli_${i + 1}`,
      fullName: `Client Name ${i + 1}`,
      email: `client${i + 1}@enterprise${i % 50}.co.ug`,
      businessName: `Business Group ${i + 1}`,
      sourceInquiryId: i < 300 ? `inq_${i + 1}` : null,
      createdAt: new Date(baseDate.getTime() - (i % 120) * 24 * 60 * 60 * 1000),
      updatedAt: new Date(baseDate.getTime() - (i % 60) * 24 * 60 * 60 * 1000),
    }),
  );

  const projects = Array.from({ length: 500 }, (_, i) => {
    const status: ProjectStatus =
      i % 4 === 0
        ? 'In Progress'
        : i % 4 === 1
          ? 'Under Review'
          : i % 4 === 2
            ? 'Completed'
            : 'Pending';
    return createMockProject({
      id: `prj_${i + 1}`,
      clientId: `cli_${(i % 500) + 1}`,
      projectName: `Digital System Rollout ${i + 1}`,
      status,
      startDate: '2026-10-01',
      dueDate: i % 5 === 0 ? '2026-10-20' : '2026-12-20',
    });
  });

  const invoices = Array.from({ length: 1000 }, (_, i) => {
    const status: InvoiceStatus =
      i % 5 === 0
        ? 'Paid'
        : i % 5 === 1
          ? 'Partially Paid'
          : i % 5 === 2
            ? 'Sent'
            : i % 5 === 3
              ? 'Overdue'
              : 'Draft';
    return createMockInvoice({
      id: `inv_${i + 1}`,
      invoiceNumber: `ELV-2026-${String(i + 1).padStart(4, '0')}`,
      clientId: `cli_${(i % 500) + 1}`,
      projectId: `prj_${(i % 500) + 1}`,
      total: 2_000_000,
      subtotal: 2_000_000,
      status,
      issueDate: '2026-11-01',
      dueDate: i % 3 === 0 ? '2026-11-10' : '2026-12-15',
    });
  });

  const payments = Array.from({ length: 1000 }, (_, i) =>
    createMockPayment({
      id: `pay_${i + 1}`,
      invoiceId: `inv_${i + 1}`,
      clientId: `cli_${(i % 500) + 1}`,
      amount: i % 5 === 0 ? 2_000_000 : 800_000,
      paymentDate: `2026-11-${String((i % 28) + 1).padStart(2, '0')}`,
    }),
  );

  const quotations = Array.from({ length: 500 }, (_, i) =>
    createMockQuotation({
      id: `qt_${i + 1}`,
      quotationNumber: `ELV-QT-2026-${String(i + 1).padStart(4, '0')}`,
      clientId: `cli_${(i % 500) + 1}`,
      status: i % 4 === 0 ? 'Accepted' : i % 4 === 1 ? 'Sent' : 'Draft',
      total: 3_500_000,
      subtotal: 3_500_000,
    }),
  );

  const activities = Array.from({ length: 1000 }, (_, i) =>
    createMockClientActivity({
      id: `act_${i + 1}`,
      clientId: `cli_${(i % 500) + 1}`,
      projectId: `prj_${(i % 500) + 1}`,
      description: `Client review session #${i + 1} covering milestones and invoices.`,
      activityDate: `2026-${i % 2 === 0 ? '11' : '09'}-${String((i % 28) + 1).padStart(2, '0')}`,
    }),
  );

  const tasks = Array.from({ length: 500 }, (_, i) =>
    createMockTask({
      id: `tsk_${i + 1}`,
      clientId: `cli_${(i % 500) + 1}`,
      projectId: `prj_${(i % 500) + 1}`,
      title: `Deliverable Task ${i + 1}`,
      status: i % 3 === 0 ? 'Completed' : 'To Do',
      dueDate: i % 4 === 0 ? '2026-11-10' : '2026-12-10',
    }),
  );

  const followUps = Array.from({ length: 500 }, (_, i) =>
    createMockFollowUp({
      id: `fu_${i + 1}`,
      inquiryId: `inq_${(i % 1000) + 1}`,
      clientId: i < 250 ? `cli_${i + 1}` : null,
      title: `Follow up #${i + 1}`,
      status: i % 3 === 0 ? 'Completed' : 'To Do',
      dueDate: i % 4 === 0 ? '2026-11-15' : '2026-11-29',
    }),
  );

  const stages: OpportunityStage[] = [
    'New Lead',
    'Contacted',
    'Qualified',
    'Proposal Sent',
    'Negotiation',
    'Won',
    'Lost',
  ];
  const opportunities = Array.from({ length: 300 }, (_, i) =>
    createMockOpportunity({
      id: `opp_${i + 1}`,
      inquiryId: i < 200 ? `inq_${i + 1}` : null,
      clientId: `cli_${(i % 500) + 1}`,
      campaignId: `cmp_${(i % 25) + 1}`,
      stage: stages[i % stages.length],
      value: 4_000_000,
      expectedCloseDate: '2026-12-15',
    }),
  );

  const campaigns = Array.from({ length: 25 }, (_, i) =>
    createMockCampaign({
      id: `cmp_${i + 1}`,
      name: `Campaign ${i + 1}`,
      attributedInquiryIds: [`inq_${i + 1}`, `inq_${i + 26}`],
    }),
  );

  return {
    now: baseDate,
    inquiries,
    clients,
    projects,
    invoices,
    payments,
    quotations,
    activities,
    tasks,
    followUps,
    opportunities,
    campaigns,
  };
}

describe('ELEVATE Stage 6: Performance Stress & Network Resilience (Isolated Mocks)', () => {
  beforeEach(() => {
    const dbHarness = getHarness();
    dbHarness.reset(new Date('2026-11-29T10:00:00.000Z'));
    dbHarness.signInAsAdmin();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Phase B: Large Dataset Service & Aggregation Benchmarks', () => {
    it('processes 1,000 inquiries, 500 clients, 500 projects, 1,000 invoices/payments, 500 quotations, and 1,000 activities accurately within tight latency budgets', () => {
      const ds = buildLargeDataset();
      const linkedClientsByInquiryId = new Map(
        ds.clients
          .filter((c) => c.sourceInquiryId)
          .map((c) => [c.sourceInquiryId as string, c]),
      );

      const t0 = performance.now();
      const leadIntelMap = buildLeadIntelligenceMap({
        inquiries: ds.inquiries,
        linkedClientsByInquiryId,
        followUps: ds.followUps,
        config: DEFAULT_AUTOMATION_CONFIG,
        now: ds.now,
      });
      const intelMs = performance.now() - t0;

      const t1 = performance.now();
      const analytics = computeBusinessAnalytics(
        {
          inquiries: ds.inquiries,
          clients: ds.clients,
          projects: ds.projects,
          invoices: ds.invoices,
          payments: ds.payments,
          tasks: ds.tasks,
          followUps: ds.followUps,
          leadIntelMap,
          dateFilter: createDefaultDateFilter(ds.now),
        },
        ds.now,
      );
      const analyticsMs = performance.now() - t1;

      const t2 = performance.now();
      const retention = computeClientRetentionIntelligence({
        clients: ds.clients,
        projects: ds.projects,
        invoices: ds.invoices,
        payments: ds.payments,
        activities: ds.activities,
        inactivityDays: 45,
        now: ds.now,
      });
      const retentionMs = performance.now() - t2;

      const t3 = performance.now();
      const marketing = computeMarketingPerformance({
        inquiries: ds.inquiries,
        clients: ds.clients,
        opportunities: ds.opportunities,
        payments: ds.payments,
        campaigns: ds.campaigns,
        now: ds.now,
      });
      const marketingMs = performance.now() - t3;

      const t4 = performance.now();
      const forecast = computeRevenueForecast({
        opportunities: ds.opportunities,
        payments: ds.payments,
        invoices: ds.invoices,
        stageWeights: DEFAULT_STAGE_WEIGHTS,
        now: ds.now,
      });
      const forecastMs = performance.now() - t4;

      const t5 = performance.now();
      const notifications = buildNotificationFeed({
        followUps: ds.followUps,
        tasks: ds.tasks,
        inquiries: ds.inquiries,
        leadIntelMap,
        invoices: ds.invoices,
        payments: ds.payments,
        clients: ds.clients,
        now: ds.now,
      });
      const notificationsMs = performance.now() - t5;

      const t6 = performance.now();
      const csv = serializeInquiriesToCsv(ds.inquiries);
      const csvMs = performance.now() - t6;

      // Batch invoice lookups (simulating InvoicesView pre-pass across 1,000 invoices)
      const t7 = performance.now();
      let paidSum = 0;
      let balSum = 0;
      let overdueCnt = 0;
      for (const inv of ds.invoices) {
        paidSum += computeInvoicePaidAmount(inv.id, ds.payments);
        balSum += computeOutstandingBalance(inv, ds.payments);
        if (isInvoiceOverdue(inv, ds.payments, ds.now)) overdueCnt += 1;
      }
      const invoiceScanMs = performance.now() - t7;

      // Log exact simulated timings for Stage 6 Before/After comparison
      console.info(
        JSON.stringify({
          benchmark: 'service-large-dataset',
          intelMs: Number(intelMs.toFixed(2)),
          analyticsMs: Number(analyticsMs.toFixed(2)),
          retentionMs: Number(retentionMs.toFixed(2)),
          marketingMs: Number(marketingMs.toFixed(2)),
          forecastMs: Number(forecastMs.toFixed(2)),
          notificationsMs: Number(notificationsMs.toFixed(2)),
          csvMs: Number(csvMs.toFixed(2)),
          invoiceScanMs: Number(invoiceScanMs.toFixed(2)),
        }),
      );

      // Correctness assertions across large dataset
      expect(leadIntelMap.size).toBe(1000);
      expect(analytics.totalInquiries).toBe(1000);
      expect(analytics.totalClients).toBe(500);
      expect(analytics.totalProjects).toBe(500);
      expect(analytics.totalInvoices).toBe(1000);
      expect(retention.totalClients).toBe(500);
      expect(retention.profiles).toHaveLength(500);
      expect(marketing.totalInquiries).toBe(1000);
      expect(marketing.campaignRows).toHaveLength(25);
      expect(forecast.actualRevenue).toBeGreaterThan(0);
      expect(notifications.length).toBeGreaterThan(0);
      expect(csv.split('\r\n')).toHaveLength(1001);
      expect(paidSum).toBeGreaterThan(0);
      expect(balSum).toBeGreaterThan(0);
      expect(overdueCnt).toBeGreaterThan(0);

      // Performance budgets (generous enough to avoid CI jitter, strict enough to fail pathological regressions)
      expect(intelMs).toBeLessThan(1000);
      expect(analyticsMs).toBeLessThan(1000);
      expect(retentionMs).toBeLessThan(1000);
      expect(marketingMs).toBeLessThan(1000);
      expect(forecastMs).toBeLessThan(1000);
      expect(notificationsMs).toBeLessThan(1000);
      expect(csvMs).toBeLessThan(1000);
    });
  });

  describe('Phase C: Network Interruption, Error Recovery & Idempotency', () => {
    it('falls back gracefully to cached getDocs when forceServer getDocsFromServer fails, and recovers after total network outage', async () => {
      const dbHarness = getHarness();
      dbHarness.seedPublicInquiry({
        id: 'inq_cache_1',
        name: 'Cache Test Lead',
        email: 'cache@example.ug',
        business: 'Cache Corp',
        message: 'Testing network fallback.',
      });

      // 1. Server unreachable -> falls back cleanly to getDocs cache
      const serverSpy = vi
        .spyOn(dbHarness.firestoreModule, 'getDocsFromServer')
        .mockRejectedValueOnce({ code: 'unavailable', message: 'Offline' });

      const cachedResult = await fetchInquiries(true);
      expect(cachedResult).toHaveLength(1);
      expect(cachedResult[0].name).toBe('Cache Test Lead');
      serverSpy.mockRestore();

      // 2. Complete outage (both getDocsFromServer and getDocs fail) -> surfaces error, then recovers on retry
      const serverFail = vi
        .spyOn(dbHarness.firestoreModule, 'getDocsFromServer')
        .mockRejectedValueOnce({ code: 'unavailable' });
      const cacheFail = vi
        .spyOn(dbHarness.firestoreModule, 'getDocs')
        .mockRejectedValueOnce({ code: 'unavailable' });

      await expect(fetchClients(true)).rejects.toMatchObject({ code: 'unavailable' });

      serverFail.mockRestore();
      cacheFail.mockRestore();

      // Subsequent retry succeeds cleanly
      expect(await fetchClients(true)).toEqual([]);
      expect(await fetchInvoices(true)).toEqual([]);
      expect(await fetchQuotations(true)).toEqual([]);
    });

    it('surfaces onSnapshot listener errors cleanly and detaches subscriptions without duplicates', () => {
      const dbHarness = getHarness();
      const onData = vi.fn();
      const onError = vi.fn();

      // Force onSnapshot to deliver a snapshot error
      const snapSpy = vi
        .spyOn(dbHarness.firestoreModule, 'onSnapshot')
        .mockImplementationOnce((_q, _onNext, errorCb) => {
          errorCb?.({ code: 'unavailable', message: 'Network lost' });
          return vi.fn();
        });

      const unsub = subscribeToInquiries(onData, onError);
      expect(onData).not.toHaveBeenCalled();
      expect(onError).toHaveBeenCalledWith(
        expect.stringMatching(/Unable to reach Firestore|offline/i),
      );
      unsub();
      snapSpy.mockRestore();
    });

    it('prevents duplicate records under concurrent / repeated submissions for inquiries, follow-ups, quotations, and activity logs', async () => {
      const dbHarness = getHarness();
      const inqId = dbHarness.seedPublicInquiry({
        id: 'inq_race_1',
        name: 'Concurrent Lead',
        email: 'race@elevate.ug',
        business: 'Race Ltd',
        message: 'Testing concurrent clicks.',
      });
      const [inquiry] = await fetchInquiries();

      // Concurrent inquiry -> client conversions
      const [c1, c2, c3] = await Promise.all([
        convertInquiryToClient(inquiry),
        convertInquiryToClient(inquiry),
        convertInquiryToClient(inquiry),
      ]);
      expect(c1).toBe(`inq_${inqId}`);
      expect(c2).toBe(c1);
      expect(c3).toBe(c1);
      expect(dbHarness.getCollectionDocs('clients')).toHaveLength(1);

      // Concurrent idempotent follow-up creations
      const fuPayload = {
        title: 'Concurrent Follow-Up',
        notes: 'Check scope',
        clientId: c1,
        projectId: null,
        inquiryId: inqId,
        priority: 'High' as const,
        status: 'To Do' as const,
        dueDate: '2026-12-01',
        dueTime: '09:00',
      };
      const [f1, f2] = await Promise.all([
        createFollowUpIdempotently(`fu_inq_${inqId}`, fuPayload),
        createFollowUpIdempotently(`fu_inq_${inqId}`, fuPayload),
      ]);
      expect(f1.created || f2.created).toBe(true);
      expect(dbHarness.getCollectionDocs('tasks')).toHaveLength(1);

      // Concurrent + sequential idempotent activity logs (note: inMemoryFirestore does not lock across async tx.get,
      // whereas real Firestore MVCC serializes concurrent writes on the same deterministic doc ID)
      const [a1, a2] = await Promise.all([
        logKeyBusinessActivity({
          eventKey: 'conv_inq_race_1',
          clientId: c1,
          activityType: 'General Update',
          description: 'Converted lead.',
        }),
        logKeyBusinessActivity({
          eventKey: 'conv_inq_race_1',
          clientId: c1,
          activityType: 'General Update',
          description: 'Converted lead.',
        }),
      ]);
      expect(a1 || a2).toBe(true);
      expect(dbHarness.getCollectionDocs('clientActivities')).toHaveLength(1);
      const a3 = await logKeyBusinessActivity({
        eventKey: 'conv_inq_race_1',
        clientId: c1,
        activityType: 'General Update',
        description: 'Converted lead.',
      });
      expect(a3).toBe(false);
      expect(dbHarness.getCollectionDocs('clientActivities')).toHaveLength(1);

      // Sequential duplicate quotation -> invoice conversion blocked cleanly after first succeeds
      const qtId = await createQuotation(
        {
          quotationNumber: 'ELV-QT-2026-0888',
          clientId: c1,
          opportunityId: null,
          currency: 'UGX',
          status: 'Accepted',
          issueDate: '2026-11-29',
          validUntil: '2026-12-20',
          items: [
            {
              serviceId: 'svc_1',
              packageName: 'Starter',
              description: 'Audit',
              quantity: 1,
              unitPrice: 1_500_000,
              total: 1_500_000,
            },
          ],
          discountType: 'fixed',
          discountValue: 0,
          terms: '',
          notes: '',
        },
        [],
      );
      const [quote] = await fetchQuotations();
      expect(quote.id).toBe(qtId);
      const firstConv = await convertAcceptedQuotationToInvoice(quote, []);
      expect(firstConv.invoiceId).toBeTruthy();

      await expect(
        convertAcceptedQuotationToInvoice(
          { ...quote, convertedInvoiceId: null },
          [],
        ),
      ).rejects.toThrow(/already been converted/i);
      expect(dbHarness.getCollectionDocs('invoices')).toHaveLength(1);
    });

    it('recovers pending-inquiry automation cleanly across partial failure without creating duplicate follow-ups', async () => {
      const dbHarness = getHarness();
      dbHarness.seedPublicInquiry({
        id: 'inq_auto_1',
        name: 'Auto One',
        email: 'one@example.ug',
        message: 'Urgent system proposal',
      });
      dbHarness.seedPublicInquiry({
        id: 'inq_auto_2',
        name: 'Auto Two',
        email: 'two@example.ug',
        message: 'Branding quote',
      });

      const inquiries = await fetchInquiries();
      const sessionAttemptedIds = new Set<string>();

      // Fail first transaction, let second succeed
      const origTx = dbHarness.firestoreModule.runTransaction.bind(
        dbHarness.firestoreModule,
      );
      let call = 0;
      const txSpy = vi
        .spyOn(dbHarness.firestoreModule, 'runTransaction')
        .mockImplementation(async (dbArg, updateFn) => {
          call += 1;
          if (call === 1) {
            throw new Error('Transient timeout');
          }
          return origTx(dbArg, updateFn);
        });

      const createdPass1 = await runPendingInquiryFollowUpAutomation({
        inquiries,
        tasks: [],
        linkedClientsByInquiryId: new Map(),
        leadIntelMap: new Map(),
        config: DEFAULT_AUTOMATION_CONFIG,
        sessionAttemptedIds,
      });
      expect(createdPass1).toBe(1);
      expect(dbHarness.getCollectionDocs('tasks')).toHaveLength(1);

      txSpy.mockRestore();

      // Retry creates only the failed one; existing one is not duplicated
      const createdPass2 = await runPendingInquiryFollowUpAutomation({
        inquiries,
        tasks: [],
        linkedClientsByInquiryId: new Map(),
        leadIntelMap: new Map(),
        config: DEFAULT_AUTOMATION_CONFIG,
        sessionAttemptedIds,
      });
      expect(createdPass2).toBe(1);
      expect(dbHarness.getCollectionDocs('tasks')).toHaveLength(2);
    });
  });
});
