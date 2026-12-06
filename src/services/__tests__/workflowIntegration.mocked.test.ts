import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInMemoryFirestore } from '@/src/test/inMemoryFirestore';

/**
 * STAGE 4: INTEGRATION & DATA FLOW TESTS (MOCKED IN-MEMORY FIRESTORE HARNESS)
 *
 * NOTE: These tests run against an isolated in-memory Firestore harness rather than
 * a live Firebase Firestore Emulator (the Firestore Emulator requires Java JDK 11+,
 * which is unavailable in this runtime environment). All business logic, payload
 * construction, transaction guards, schema preservation, and cross-module analytics
 * execute using the REAL ELEVATE service modules with ZERO production DB access.
 */

const harness = vi.hoisted(() => ({
  // Initialized lazily inside vi.mock factories below via dynamic helper import?
  // Note: vi.hoisted runs before ES imports, so we wire the instance inside a factory
  // or attach it via a module-level singleton created in a synchronous helper.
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

import {
  createClientActivity,
  fetchClientActivities,
} from '../activities';
import { computeBusinessAnalytics } from '../analytics';
import {
  buildNotificationFeed,
  ensureAutoFollowUpForOverdueInvoice,
  logKeyBusinessActivity,
  runPendingInquiryFollowUpAutomation,
} from '../automation';
import { createCampaign, fetchCampaigns } from '../campaigns';
import {
  buildConvertedClientDocId,
  convertInquiryToClient,
  createClient,
  fetchClients,
  updateClient,
} from '../clients';
import {
  createFollowUp,
  extractFollowUpsFromTasks,
  updateFollowUpStatus,
} from '../followUps';
import { computeRevenueForecast, DEFAULT_STAGE_WEIGHTS } from '../forecasting';
import {
  computeInquiryStats,
  deleteInquiryRecord,
  fetchInquiries,
  subscribeToInquiries,
  updateInquiryStatus,
} from '../inquiries';
import {
  computeInvoicePaidAmount,
  computeOutstandingBalance,
  createInvoice,
  createPaymentRecord,
  deleteInvoiceRecord,
  deletePaymentRecord,
  fetchInvoices,
  fetchPayments,
  updatePaymentRecord,
} from '../invoices';
import {
  buildLeadIntelligenceMap,
  DEFAULT_AUTOMATION_CONFIG,
} from '../leadIntelligence';
import { computeMarketingPerformance } from '../marketingAnalytics';
import {
  createOpportunityFromInquiry,
  fetchOpportunities,
  updateOpportunity,
  updateOpportunityStage,
} from '../opportunities';
import {
  computeProjectStats,
  createProject,
  fetchProjects,
  updateProject,
  updateProjectStatus,
} from '../projects';
import {
  buildInvoiceFromQuotationDocId,
  CONVERTED_QUOTATION_LOCKED_ERROR,
  convertAcceptedQuotationToInvoice,
  createQuotation,
  deleteQuotationRecord,
  fetchQuotations,
  updateQuotation,
  updateQuotationStatus,
} from '../quotations';
import { computeClientRetentionIntelligence } from '../retention';
import { createService, fetchServices } from '../servicesCatalog';
import { createTask, fetchTasks } from '../tasks';
import type { Client } from '@/src/types/client';
import type { Inquiry } from '@/src/types/inquiry';

function getHarness() {
  if (!harness.instance) {
    throw new Error('In-memory Firestore harness was not initialized.');
  }
  return harness.instance;
}

describe('ELEVATE Stage 4 Integration & Data Flow (Mocked In-Memory Firestore)', () => {
  beforeEach(() => {
    const dbHarness = getHarness();
    dbHarness.reset(new Date('2026-11-29T10:00:00.000Z'));
    dbHarness.signInAsAdmin();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Workflow 1: handles public 6-field inquiry submission, admin auth boundary, live subscription retrieval, status updates, and deletion', async () => {
    const dbHarness = getHarness();

    // Simulate unauthenticated public website submissions directly into `inquiries`
    dbHarness.signOutUser();
    const firstInqId = dbHarness.seedPublicInquiry({
      id: 'inq_public_1',
      name: 'Grace Namukasa',
      email: 'grace@kampalalabs.co.ug',
      business: 'Kampala Labs Ltd',
      message: 'Need an enterprise ERP and client billing portal urgently with clear budget.',
      createdAt: new Date('2026-11-28T08:00:00.000Z'),
    });
    const secondInqId = dbHarness.seedPublicInquiry({
      id: 'inq_public_2',
      name: 'Peter Ssemakula',
      email: 'peter@gmail.com',
      business: '',
      message: 'Hello, just checking your services.',
      createdAt: new Date('2026-11-29T09:00:00.000Z'),
    });

    // Enforce exact 6-field public inquiry contract stored in Firestore
    const rawFirst = dbHarness.getRawDoc('inquiries', firstInqId);
    expect(Object.keys(rawFirst ?? {}).sort()).toEqual([
      'business',
      'createdAt',
      'email',
      'message',
      'name',
      'status',
    ]);
    expect(rawFirst?.status).toBe('Pending');

    // Unauthenticated & unauthorized users cannot read, update, or delete inquiries
    await expect(fetchInquiries()).rejects.toThrow('Unauthorized');
    dbHarness.setAuthUser({ uid: 'NON_ADMIN_UID', email: 'other@example.com' });
    await expect(fetchInquiries()).rejects.toThrow('Unauthorized');
    await expect(updateInquiryStatus(firstInqId, 'In Progress')).rejects.toThrow(
      'Unauthorized',
    );
    await expect(deleteInquiryRecord(firstInqId)).rejects.toThrow('Unauthorized');

    // Authorized admin retrieves sorted inquiries & live subscription updates
    dbHarness.signInAsAdmin();
    const snapshots: Inquiry[][] = [];
    const unsubscribe = subscribeToInquiries(
      (rows) => snapshots.push(rows),
      (msg) => {
        throw new Error(`Unexpected subscription error: ${msg}`);
      },
    );

    const fetched = await fetchInquiries(true);
    expect(fetched.map((i) => i.id)).toEqual([secondInqId, firstInqId]);
    expect(fetched[0].business).toBe('—'); // Blank business normalized for UI
    expect(computeInquiryStats(fetched)).toEqual({
      total: 2,
      pending: 2,
      inProgress: 0,
      completed: 0,
    });

    await updateInquiryStatus(firstInqId, 'In Progress');
    const afterUpdate = snapshots[snapshots.length - 1];
    expect(afterUpdate.find((i) => i.id === firstInqId)?.status).toBe('In Progress');

    await deleteInquiryRecord(secondInqId);
    const remaining = await fetchInquiries();
    expect(remaining.map((i) => i.id)).toEqual([firstInqId]);
    unsubscribe();
  });

  it('Workflow 2 & 3: converts inquiry atomically to client, logs idempotent conversion activity, links pipeline & client projects', async () => {
    const dbHarness = getHarness();

    const inquiryId = dbHarness.seedPublicInquiry({
      id: 'inq_conv_1',
      name: 'Sarah Kato',
      email: 'sarah@lakeview.co.ug',
      business: 'Lakeview Logistics',
      message: 'Seeking an enterprise operations portal and billing workflow automation.',
      createdAt: new Date('2026-11-27T08:00:00.000Z'),
    });

    const [inquiry] = await fetchInquiries();
    const intelMap = buildLeadIntelligenceMap({
      inquiries: [inquiry],
      linkedClientsByInquiryId: new Map(),
      followUps: [],
      config: DEFAULT_AUTOMATION_CONFIG,
      now: new Date('2026-11-29T10:00:00.000Z'),
    });
    expect(intelMap.get(inquiryId)?.priority).toBe('High');
    expect(intelMap.get(inquiryId)?.isUnanswered).toBe(true);

    // Convert inquiry -> deterministic doc ID `inq_<inquiryId>`
    const clientId = await convertInquiryToClient(inquiry);
    expect(clientId).toBe(buildConvertedClientDocId(inquiryId));

    const rawClient = dbHarness.getRawDoc('clients', clientId);
    expect(rawClient).toMatchObject({
      fullName: 'Sarah Kato',
      email: 'sarah@lakeview.co.ug',
      businessName: 'Lakeview Logistics',
      sourceInquiryId: inquiryId,
    });
    expect(rawClient?.createdAt).toBeTruthy();
    expect(rawClient?.updatedAt).toBeTruthy();

    // Duplicate conversion attempt is blocked
    await expect(convertInquiryToClient(inquiry)).rejects.toThrow(
      /already been converted/i,
    );

    // Log idempotent conversion activity (second call returns false without duplicating)
    const loggedFirst = await logKeyBusinessActivity({
      eventKey: `conv_${inquiryId}`,
      clientId,
      activityType: 'General Update',
      description: `Converted inquiry ${inquiryId} to Client Directory.`,
    });
    const loggedDuplicate = await logKeyBusinessActivity({
      eventKey: `conv_${inquiryId}`,
      clientId,
      activityType: 'General Update',
      description: `Converted inquiry ${inquiryId} to Client Directory.`,
    });
    expect(loggedFirst).toBe(true);
    expect(loggedDuplicate).toBe(false);
    expect(await fetchClientActivities()).toHaveLength(1);

    // Update client preserves original createdAt and sourceInquiryId
    const originalCreatedAt = rawClient?.createdAt;
    await updateClient(clientId, {
      fullName: 'Sarah Kato',
      email: 'sarah@lakeview.co.ug',
      phone: '+256 772 555010',
      businessName: 'Lakeview Logistics Ltd',
      notes: 'VIP logistics account',
      sourceInquiryId: null, // Attempted overwrite ignored in updateClient payload
    });
    const updatedRawClient = dbHarness.getRawDoc('clients', clientId);
    expect(updatedRawClient?.createdAt).toEqual(originalCreatedAt);
    expect(updatedRawClient?.sourceInquiryId).toBe(inquiryId);

    // Pipeline linkage preserves inquiryId even if update tries to clear it
    const oppId = await createOpportunityFromInquiry(inquiry, {
      linkedClientId: clientId,
      defaultValue: 8500000,
      priority: 'High',
      sourceChannel: 'Website',
    });
    const [opp] = await fetchOpportunities();
    expect(opp.id).toBe(oppId);
    expect(opp.inquiryId).toBe(inquiryId);
    expect(opp.clientId).toBe(clientId);

    await updateOpportunity(
      oppId,
      {
        title: opp.title,
        inquiryId: null,
        clientId,
        serviceId: null,
        stage: 'Proposal Sent',
        value: 9000000,
        currency: 'UGX',
        expectedCloseDate: '2026-12-20',
        priority: 'High',
        sourceChannel: 'Website',
        campaignId: null,
        notes: 'Proposal delivered',
        lostReason: '',
      },
      opp,
    );
    const [updatedOpp] = await fetchOpportunities();
    expect(updatedOpp.inquiryId).toBe(inquiryId);
    expect(updatedOpp.stageHistory.map((e) => e.stage)).toEqual([
      'New Lead',
      'Proposal Sent',
    ]);

    // Create & update client-linked projects
    const p1Id = await createProject({
      clientId,
      projectName: 'Logistics ERP Phase 1',
      description: 'Core dispatch module',
      serviceType: 'Enterprise Operations',
      status: 'In Progress',
      startDate: '2026-11-29',
      dueDate: '2026-12-20',
    });
    await createProject({
      clientId,
      projectName: 'Client Billing Portal',
      description: 'Self-service invoice portal',
      serviceType: 'Web & App Systems',
      status: 'Completed',
      startDate: '2026-10-01',
      dueDate: '2026-11-15',
    });

    const rawP1Before = dbHarness.getRawDoc('projects', p1Id);
    await updateProjectStatus(p1Id, 'Under Review');
    await updateProject(p1Id, {
      clientId,
      projectName: 'Logistics ERP Phase 1 (UAT)',
      description: 'Core dispatch module + UAT',
      serviceType: 'Enterprise Operations',
      status: 'Under Review',
      startDate: '2026-11-29',
      dueDate: '2026-12-22',
    });
    const rawP1After = dbHarness.getRawDoc('projects', p1Id);
    expect(rawP1After?.createdAt).toEqual(rawP1Before?.createdAt);

    const projects = await fetchProjects();
    expect(projects.every((p) => p.clientId === clientId)).toBe(true);
    expect(computeProjectStats(projects)).toEqual({
      total: 2,
      active: 1,
      completed: 1,
      pending: 0,
      underReview: 1,
      inProgress: 0,
    });
  });

  it('Workflow 4 & 5: creates quotation, accepts and atomically converts to invoice, locks converted quotation, and tracks payments/balances', async () => {
    const dbHarness = getHarness();

    const clientId = await createClient({
      fullName: 'Daniel Mukasa',
      email: 'daniel@kampalacapital.ug',
      phone: '+256 700 444111',
      businessName: 'Kampala Capital',
      notes: '',
      sourceInquiryId: null,
    });

    const serviceId = await createService({
      name: 'Enterprise Web Platform',
      category: 'Web & App Systems',
      description: 'Full-stack portal engineering',
      isActive: true,
      packages: [
        {
          id: 'pkg_ent',
          name: 'Growth Tier',
          priceUgx: 5000000,
          deliveryTimeline: '6 weeks',
          features: ['Client Portal', 'Billing Integration'],
          isActive: true,
        },
      ],
    });
    const [service] = await fetchServices();
    expect(service.id).toBe(serviceId);

    // Create Draft quotation (convertedInvoiceId must initialize to null)
    const qtId = await createQuotation(
      {
        quotationNumber: 'ELV-QT-2026-0001',
        clientId,
        opportunityId: null,
        currency: 'UGX',
        items: [
          {
            serviceId,
            packageName: 'Growth Tier',
            description: 'Enterprise Web Platform',
            quantity: 1,
            unitPrice: 5000000,
            total: 5000000,
          },
          {
            serviceId: null,
            packageName: '',
            description: 'Staff Onboarding',
            quantity: 2,
            unitPrice: 500000,
            total: 1000000,
          },
        ],
        discountType: 'percent',
        discountValue: 10, // 10% off 6,000,000 = 600,000 -> total 5,400,000
        status: 'Draft',
        issueDate: '2026-11-29',
        validUntil: '2026-12-13',
        terms: '50% deposit, 50% on launch.',
        notes: 'Includes 30 days warranty.',
      },
      [],
    );

    const rawQtCreated = dbHarness.getRawDoc('quotations', qtId);
    expect(rawQtCreated?.convertedInvoiceId).toBeNull();
    expect(rawQtCreated?.subtotal).toBe(6000000);
    expect(rawQtCreated?.discountAmount).toBe(600000);
    expect(rawQtCreated?.total).toBe(5400000);

    // Premature conversion while Draft fails
    let [qt] = await fetchQuotations();
    await expect(convertAcceptedQuotationToInvoice(qt, [])).rejects.toThrow(
      /Accepted/i,
    );

    // Accept quotation, then atomically convert to invoice `inv_qt_<qtId>`
    await updateQuotationStatus(qtId, 'Accepted', qt);
    [qt] = await fetchQuotations();
    expect(qt.status).toBe('Accepted');

    const conversion = await convertAcceptedQuotationToInvoice(qt, []);
    const expectedInvId = buildInvoiceFromQuotationDocId(qtId);
    expect(conversion.invoiceId).toBe(expectedInvId);
    expect(conversion.invoiceNumber).toBe('ELV-2026-0001');

    // Verify quotation permanently locked & status preserved as Accepted
    const [lockedQt] = await fetchQuotations();
    expect(lockedQt.convertedInvoiceId).toBe(expectedInvId);
    expect(lockedQt.status).toBe('Accepted');

    await expect(convertAcceptedQuotationToInvoice(lockedQt, [])).rejects.toThrow(
      /already been converted/i,
    );
    await expect(
      updateQuotation(
        qtId,
        {
          quotationNumber: lockedQt.quotationNumber,
          clientId,
          opportunityId: null,
          currency: 'UGX',
          items: lockedQt.items,
          discountType: 'fixed',
          discountValue: 0,
          status: 'Accepted',
          issueDate: '2026-11-29',
          validUntil: '2026-12-13',
          terms: lockedQt.terms,
          notes: 'Mutated after conversion',
        },
        [lockedQt],
      ),
    ).rejects.toThrow(CONVERTED_QUOTATION_LOCKED_ERROR);
    await expect(updateQuotationStatus(qtId, 'Expired', lockedQt)).rejects.toThrow(
      CONVERTED_QUOTATION_LOCKED_ERROR,
    );
    await expect(deleteQuotationRecord(qtId, lockedQt)).rejects.toThrow(
      CONVERTED_QUOTATION_LOCKED_ERROR,
    );

    // Verify converted Draft invoice reconciles exactly to 5,400,000
    let invoices = await fetchInvoices();
    expect(invoices).toHaveLength(1);
    let inv = invoices[0];
    expect(inv.id).toBe(expectedInvId);
    expect(inv.status).toBe('Draft');
    expect(inv.total).toBe(5400000);
    expect(inv.items.reduce((sum, item) => sum + item.total, 0)).toBe(5400000);

    // Record partial payment (2,400,000) -> status syncs to Partially Paid, balance = 3,000,000
    const pay1Id = await createPaymentRecord(
      {
        invoiceId: inv.id,
        clientId,
        currency: 'UGX',
        amount: 2400000,
        paymentDate: '2026-11-29',
        method: 'Bank Transfer',
        reference: 'FT-001',
        notes: 'Deposit tranche',
      },
      inv,
      [],
    );

    invoices = await fetchInvoices();
    inv = invoices[0];
    let payments = await fetchPayments();
    expect(inv.status).toBe('Partially Paid');
    expect(computeInvoicePaidAmount(inv.id, payments)).toBe(2400000);
    expect(computeOutstandingBalance(inv, payments)).toBe(3000000);

    // Overpayment attempt is rejected
    await expect(
      createPaymentRecord(
        {
          invoiceId: inv.id,
          clientId,
          currency: 'UGX',
          amount: 3500000,
          paymentDate: '2026-11-29',
          method: 'Mobile Money',
          reference: 'MM-ERR',
          notes: '',
        },
        inv,
        payments,
      ),
    ).rejects.toThrow(/cannot exceed the remaining balance/i);

    // Settling second payment (3,000,000) -> status syncs to Paid, balance = 0
    const pay2Id = await createPaymentRecord(
      {
        invoiceId: inv.id,
        clientId,
        currency: 'UGX',
        amount: 3000000,
        paymentDate: '2026-11-29',
        method: 'Mobile Money',
        reference: 'MM-002',
        notes: 'Final tranche',
      },
      inv,
      payments,
    );

    invoices = await fetchInvoices();
    inv = invoices[0];
    payments = await fetchPayments();
    expect(inv.status).toBe('Paid');
    expect(computeInvoicePaidAmount(inv.id, payments)).toBe(5400000);
    expect(computeOutstandingBalance(inv, payments)).toBe(0);

    // Deleting pay2 reverts invoice status back to Partially Paid
    await deletePaymentRecord(pay2Id, inv, payments);
    invoices = await fetchInvoices();
    inv = invoices[0];
    payments = await fetchPayments();
    expect(inv.status).toBe('Partially Paid');
    expect(computeOutstandingBalance(inv, payments)).toBe(3000000);

    // Updating pay1 with correction override works and keeps invoice balances consistent
    await updatePaymentRecord(
      pay1Id,
      {
        invoiceId: inv.id,
        clientId,
        currency: 'UGX',
        amount: 2500000,
        paymentDate: '2026-11-29',
        method: 'Bank Transfer',
        reference: 'FT-001-ADJ',
        notes: 'Bank fee adjustment',
      },
      inv,
      payments,
      true,
    );
    payments = await fetchPayments();
    expect(computeOutstandingBalance(inv, payments)).toBe(2900000);

    // Batch deletion of invoice removes linked payment records atomically
    await deleteInvoiceRecord(inv.id);
    expect(await fetchInvoices()).toHaveLength(0);
    expect(await fetchPayments()).toHaveLength(0);
  });

  it('Workflow 6 & 7: coordinates tasks, follow-ups, idempotent automation, activity logs, and severity-sorted notifications', async () => {
    const dbHarness = getHarness();
    const now = new Date('2026-11-29T18:00:00.000Z');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(now);
    dbHarness.reset(now);
    dbHarness.signInAsAdmin();

    const pendingInqId = dbHarness.seedPublicInquiry({
      id: 'inq_sla_1',
      name: 'Miriam Byaruhanga',
      email: 'miriam@kampalamed.org',
      business: 'Kampala Medical',
      message: 'Need an urgent enterprise patient management portal and billing system.',
      createdAt: new Date('2026-11-27T06:00:00.000Z'), // > 24h unanswered
    });

    const clientId = await createClient({
      fullName: 'Grace Namukasa',
      email: 'grace@kampalalabs.co.ug',
      phone: '+256 772 111222',
      businessName: 'Kampala Labs Ltd',
      notes: '',
      sourceInquiryId: 'inq_converted_recent',
    });

    const projectId = await createProject({
      clientId,
      projectName: 'Billing Automation',
      description: 'Phase 1',
      serviceType: 'Enterprise Operations',
      status: 'In Progress',
      startDate: '2026-11-01',
      dueDate: '2026-12-15',
    });

    // Regular overdue task (not a follow-up)
    await createTask({
      title: 'Audit staging backups',
      description: 'Verify PostgreSQL/Firestore exports',
      clientId,
      projectId,
      priority: 'Medium',
      status: 'To Do',
      startDate: '2026-11-10',
      dueDate: '2026-11-20',
    });

    // Manual overdue client follow-up stored inside `tasks` via marker
    const manualFuId = await createFollowUp({
      title: 'Follow up: Grace renewal scope',
      notes: 'Confirm Q1 retainer fee',
      clientId,
      projectId,
      inquiryId: null,
      priority: 'High',
      status: 'To Do',
      dueDate: '2026-11-29',
      dueTime: '08:00',
    });

    // Overdue invoice triggers idempotent follow-up creation
    const overdueInvId = await createInvoice(
      {
        invoiceNumber: 'ELV-2026-0050',
        clientId,
        projectId,
        currency: 'UGX',
        items: [
          {
            description: 'Discovery Sprint',
            quantity: 1,
            unitPrice: 2000000,
            total: 2000000,
          },
        ],
        status: 'Sent',
        issueDate: '2026-11-01',
        dueDate: '2026-11-20',
        notes: '',
        terms: 'Net 14',
      },
      [],
    );

    let tasks = await fetchTasks();
    let followUps = extractFollowUpsFromTasks(tasks);
    expect(tasks).toHaveLength(2);
    expect(followUps).toHaveLength(1);
    expect(followUps[0].id).toBe(manualFuId);

    const inquiries = await fetchInquiries();
    const clients = await fetchClients();
    const invoices = await fetchInvoices();
    const payments = await fetchPayments();

    const leadIntelMap = buildLeadIntelligenceMap({
      inquiries,
      linkedClientsByInquiryId: new Map(),
      followUps,
      config: DEFAULT_AUTOMATION_CONFIG,
      now,
    });

    // Run inquiry follow-up automation twice -> creates exactly 1 follow-up idempotently
    const sessionAttemptedIds = new Set<string>();
    const created1 = await runPendingInquiryFollowUpAutomation({
      inquiries,
      tasks,
      linkedClientsByInquiryId: new Map(),
      leadIntelMap,
      config: DEFAULT_AUTOMATION_CONFIG,
      sessionAttemptedIds,
    });
    expect(created1).toBe(1);

    tasks = await fetchTasks();
    followUps = extractFollowUpsFromTasks(tasks);
    const created2 = await runPendingInquiryFollowUpAutomation({
      inquiries,
      tasks,
      linkedClientsByInquiryId: new Map(),
      leadIntelMap,
      config: DEFAULT_AUTOMATION_CONFIG,
      sessionAttemptedIds: new Set<string>(),
    });
    expect(created2).toBe(0);

    // Overdue invoice follow-up idempotency
    const invFu1 = await ensureAutoFollowUpForOverdueInvoice(
      invoices[0],
      clients[0],
      followUps,
      payments,
      '10:00',
    );
    const invFu2 = await ensureAutoFollowUpForOverdueInvoice(
      invoices[0],
      clients[0],
      extractFollowUpsFromTasks(await fetchTasks()),
      payments,
      '10:00',
    );
    expect(invFu1.created).toBe(true);
    expect(invFu2.created).toBe(false);
    expect(invFu1.id).toBe(`fu_inv_${overdueInvId}`);

    tasks = await fetchTasks();
    followUps = extractFollowUpsFromTasks(tasks);
    expect(tasks).toHaveLength(4); // 1 regular task + 3 follow-ups
    expect(followUps).toHaveLength(3);

    // Complete manual follow-up and log activity
    await updateFollowUpStatus(manualFuId, 'Completed');
    await createClientActivity({
      clientId,
      projectId,
      activityType: 'Phone Call',
      description: 'Discussed overdue invoice settlement schedule.',
      activityDate: '2026-11-29',
    });

    tasks = await fetchTasks();
    followUps = extractFollowUpsFromTasks(tasks);
    expect(followUps.find((f) => f.id === manualFuId)?.status).toBe('Completed');

    const notifications = buildNotificationFeed({
      followUps,
      tasks,
      inquiries,
      leadIntelMap,
      invoices,
      payments,
      clients,
      now,
    });

    // Verify expected notification categories & non-duplication between tasks and follow-ups
    expect(notifications.some((n) => n.entityId === pendingInqId && n.category === 'inquiry')).toBe(
      true,
    );
    expect(notifications.some((n) => n.entityId === overdueInvId && n.category === 'invoice')).toBe(
      true,
    );
    expect(notifications.some((n) => n.category === 'task' && n.title.includes('Audit staging backups'))).toBe(
      true,
    );
    expect(notifications.some((n) => n.category === 'conversion' && n.entityId === clientId)).toBe(
      true,
    );
    // Completed follow-up should no longer appear as overdue
    expect(notifications.some((n) => n.entityId === manualFuId)).toBe(false);

    // Verify strict severity sorting (urgent <= warning <= info)
    const rank = { urgent: 0, warning: 1, info: 2 };
    for (let i = 1; i < notifications.length; i += 1) {
      expect(rank[notifications[i].severity]).toBeGreaterThanOrEqual(
        rank[notifications[i - 1].severity],
      );
    }
  });

  it('Workflow 8: guarantees cross-module analytics consistency across Business Analytics, Revenue Forecasting, Client Retention, and Marketing Performance', async () => {
    const dbHarness = getHarness();
    const now = new Date('2026-11-29T10:00:00.000Z');

    // 1. Seed 2 public inquiries (1 attributed to Social Media campaign & converted, 1 unattributed & pending)
    const inqConvertedId = dbHarness.seedPublicInquiry({
      id: 'inq_m_1',
      name: 'Grace Namukasa',
      email: 'grace@kampalalabs.co.ug',
      business: 'Kampala Labs Ltd',
      message: 'Need web portal redesign and operations billing automation.',
      createdAt: new Date('2026-11-10T08:00:00.000Z'),
    });
    dbHarness.seedPublicInquiry({
      id: 'inq_m_2',
      name: 'Alex Kigozi',
      email: 'alex@retail.ug',
      business: 'Retail Mart',
      message: 'Inquiring about branding packages.',
      createdAt: new Date('2026-11-28T08:00:00.000Z'),
    });

    await createCampaign({
      name: 'November B2B LinkedIn',
      channel: 'Social Media',
      status: 'Active',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      budgetUgx: 1200000,
      attributedInquiryIds: [inqConvertedId],
      notes: 'Q4 outbound push',
    });

    const inquiries = await fetchInquiries();
    const convertedInq = inquiries.find((i) => i.id === inqConvertedId)!;
    const clientId = await convertInquiryToClient(convertedInq);

    // 2. Client has 2 projects -> classified as "Returning" in retention intelligence
    await createProject({
      clientId,
      projectName: 'Phase 1 Web Portal',
      description: 'Portal build',
      serviceType: 'Web & App Systems',
      status: 'Completed',
      startDate: '2026-11-11',
      dueDate: '2026-11-20',
    });
    await createProject({
      clientId,
      projectName: 'Phase 2 ERP Sync',
      description: 'API integration',
      serviceType: 'Enterprise Operations',
      status: 'In Progress',
      startDate: '2026-11-22',
      dueDate: '2026-12-20',
    });

    // 3. Create 1 open pipeline opportunity (Negotiation = 80% weight, 10,000,000 UGX -> 8,000,000 weighted)
    const oppId = await createOpportunityFromInquiry(convertedInq, {
      linkedClientId: clientId,
      defaultValue: 10000000,
      priority: 'High',
      sourceChannel: 'Social Media',
    });
    const [opp] = await fetchOpportunities();
    await updateOpportunity(
      oppId,
      {
        title: opp.title,
        inquiryId: inqConvertedId,
        clientId,
        serviceId: null,
        stage: 'Negotiation',
        value: 10000000,
        currency: 'UGX',
        expectedCloseDate: '2026-12-10',
        priority: 'High',
        sourceChannel: 'Social Media',
        campaignId: null,
        notes: 'Final contract review',
        lostReason: '',
      },
      opp,
    );

    // 4. Create quotation -> Accept -> Convert to Invoice (4,000,000), plus second standalone invoice (2,000,000, Cancelled excluded + 1,000,000 open)
    const qtId = await createQuotation(
      {
        quotationNumber: 'ELV-QT-2026-0100',
        clientId,
        opportunityId: oppId,
        currency: 'UGX',
        items: [
          {
            serviceId: null,
            packageName: 'Phase 1',
            description: 'Web Portal Engineering',
            quantity: 1,
            unitPrice: 4000000,
            total: 4000000,
          },
        ],
        discountType: 'fixed',
        discountValue: 0,
        status: 'Accepted',
        issueDate: '2026-11-12',
        validUntil: '2026-11-26',
        terms: 'Due on issue',
        notes: '',
      },
      [],
    );
    const [qt] = await fetchQuotations();
    const { invoiceId: inv1Id } = await convertAcceptedQuotationToInvoice(qt, []);

    const inv2Id = await createInvoice(
      {
        invoiceNumber: 'ELV-2026-0099',
        clientId,
        projectId: null,
        currency: 'UGX',
        items: [
          {
            description: 'Phase 2 Kickoff Retainer',
            quantity: 1,
            unitPrice: 1000000,
            total: 1000000,
          },
        ],
        status: 'Sent',
        issueDate: '2026-11-25',
        dueDate: '2026-12-10',
        notes: '',
        terms: 'Net 15',
      },
      await fetchInvoices(),
    );

    // Cancelled invoice must be ignored by all revenue/receivable engines
    await createInvoice(
      {
        invoiceNumber: 'ELV-2026-0098',
        clientId,
        projectId: null,
        currency: 'UGX',
        items: [
          {
            description: 'Cancelled Add-On',
            quantity: 1,
            unitPrice: 9000000,
            total: 9000000,
          },
        ],
        status: 'Cancelled',
        issueDate: '2026-11-20',
        dueDate: '2026-11-25',
        notes: '',
        terms: '',
      },
      await fetchInvoices(),
    );

    // Record 4,000,000 payment settling inv1; inv2 remains 1,000,000 unpaid
    const allInvoices = await fetchInvoices();
    const inv1 = allInvoices.find((i) => i.id === inv1Id)!;
    await createPaymentRecord(
      {
        invoiceId: inv1Id,
        clientId,
        currency: 'UGX',
        amount: 4000000,
        paymentDate: '2026-11-18',
        method: 'Bank Transfer',
        reference: 'TX-4M',
        notes: 'Settled Phase 1',
      },
      inv1,
      [],
    );

    // Fetch live collections and run all 4 analytics engines on the exact same dataset
    const clients = await fetchClients();
    const projects = await fetchProjects();
    const invoices = await fetchInvoices();
    const payments = await fetchPayments();
    const tasks = await fetchTasks();
    const activities = await fetchClientActivities();
    const opportunities = await fetchOpportunities();
    const campaigns = await fetchCampaigns();
    const followUps = extractFollowUpsFromTasks(tasks);

    const linkedClientsByInquiryId = new Map<string, Client>();
    for (const c of clients) {
      if (c.sourceInquiryId) linkedClientsByInquiryId.set(c.sourceInquiryId, c);
    }

    const leadIntelMap = buildLeadIntelligenceMap({
      inquiries,
      linkedClientsByInquiryId,
      followUps,
      config: DEFAULT_AUTOMATION_CONFIG,
      now,
    });

    const business = computeBusinessAnalytics(
      {
        inquiries,
        clients,
        projects,
        invoices,
        payments,
        tasks,
        followUps,
        leadIntelMap,
      },
      now,
    );
    const forecast = computeRevenueForecast({
      opportunities,
      payments,
      invoices,
      stageWeights: DEFAULT_STAGE_WEIGHTS,
      now,
    });
    const retention = computeClientRetentionIntelligence({
      clients,
      projects,
      invoices,
      payments,
      activities,
      inactivityDays: 45,
      now,
    });
    const marketing = computeMarketingPerformance({
      inquiries,
      clients,
      opportunities,
      payments,
      campaigns,
      now,
    });

    // Cross-engine consistency assertions:
    // 1. Collected cash revenue strictly matches payments (4,000,000) across all 4 engines
    expect(business.totalRecordedPayments).toBe(4000000);
    expect(forecast.actualRevenue).toBe(business.totalRecordedPayments);
    expect(retention.totalHistoricalRevenue).toBe(business.totalRecordedPayments);
    expect(marketing.attributedPaidRevenueTotal).toBe(business.totalRecordedPayments);

    // 2. Active invoiced total (5,000,000, excluding Cancelled 9,000,000) & unpaid receivables (1,000,000) match
    expect(business.totalInvoicedAmount).toBe(5000000);
    expect(forecast.totalInvoicedAmount).toBe(business.totalInvoicedAmount);
    expect(business.outstandingBalances).toBe(1000000);
    expect(forecast.unpaidReceivables).toBe(business.outstandingBalances);
    expect(retention.profiles[0].outstandingBalance).toBe(business.outstandingBalances);

    // 3. Weighted forecast reflects 80% of 10,000,000 = 8,000,000 without counting Paid or Cancelled invoices
    expect(forecast.openPipelineValue).toBe(10000000);
    expect(forecast.weightedForecastRevenue).toBe(8000000);

    // 4. Conversion counts & rates match across Business Analytics, Lead Intelligence, and Marketing Performance
    expect(business.totalInquiries).toBe(2);
    expect(business.convertedLeads).toBe(1);
    expect(business.conversionRate).toBe(50);
    expect(marketing.totalInquiries).toBe(business.totalInquiries);
    expect(marketing.convertedClientsCount).toBe(business.convertedLeads);
    expect(marketing.overallConversionRate).toBe(business.conversionRate);
    expect(leadIntelMap.get(inqConvertedId)?.isConverted).toBe(true);

    // 5. Retention correctly classifies multi-project/multi-invoice client as Returning & Active
    expect(retention.returningClientsCount).toBe(1);
    expect(retention.repeatBusinessRate).toBe(100);
    expect(retention.profiles[0].projectCount).toBe(2);
    expect(retention.profiles[0].invoiceCount).toBe(2); // inv1 + inv2 (Cancelled inv ignored)
    expect(retention.profiles[0].isInactive).toBe(false);
    expect(inv2Id).toBeTruthy();
  });
});
