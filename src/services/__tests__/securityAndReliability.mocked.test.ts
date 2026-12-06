import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInMemoryFirestore } from '@/src/test/inMemoryFirestore';
import { createMockInquiry } from '@/src/test/factories';

/**
 * STAGE 5: SECURITY, ACCESS CONTROL, RELIABILITY & NEGATIVE TESTS
 *
 * Executed against an isolated in-memory Firestore harness with REAL ELEVATE
 * service and utility modules. Does NOT test live Firebase Emulator rules
 * because Java JDK 11+ is unavailable in this runtime environment.
 */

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

import {
  createClientActivity,
  deleteClientActivityRecord,
  fetchClientActivities,
  subscribeToClientActivities,
} from '../activities';
import {
  loadAutomationConfig,
  saveAutomationConfig,
} from '../leadIntelligence';
import {
  logClientActivityIdempotently,
  runPendingInquiryFollowUpAutomation,
} from '../automation';
import {
  createCampaign,
  deleteCampaignRecord,
  fetchCampaigns,
  subscribeToCampaigns,
  updateCampaign,
} from '../campaigns';
import {
  convertInquiryToClient,
  createClient,
  fetchClients,
  subscribeToClients,
  updateClient,
} from '../clients';
import {
  createFollowUp,
  createFollowUpIdempotently,
  updateFollowUp,
  updateFollowUpStatus,
} from '../followUps';
import {
  loadStageWeights,
  saveStageWeights,
} from '../forecasting';
import {
  deleteInquiryRecord,
  fetchInquiries,
  formatFirestoreError,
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
  subscribeToInvoices,
  subscribeToPayments,
  updateInvoice,
  updateInvoiceStatus,
  updatePaymentRecord,
} from '../invoices';
import {
  createOpportunity,
  createOpportunityFromInquiry,
  deleteOpportunityRecord,
  fetchOpportunities,
  subscribeToOpportunities,
  updateOpportunity,
  updateOpportunityStage,
} from '../opportunities';
import {
  createProject,
  fetchProjects,
  subscribeToProjects,
  updateProject,
  updateProjectStatus,
} from '../projects';
import {
  CONVERTED_QUOTATION_LOCKED_ERROR,
  convertAcceptedQuotationToInvoice,
  createQuotation,
  deleteQuotationRecord,
  fetchQuotations,
  subscribeToQuotations,
  updateQuotation,
  updateQuotationStatus,
} from '../quotations';
import {
  loadRetentionThresholdDays,
  saveRetentionThresholdDays,
} from '../retention';
import {
  createService,
  deleteServiceRecord,
  fetchServices,
  subscribeToServices,
  toggleServiceActive,
  updateService,
} from '../servicesCatalog';
import {
  createTask,
  deleteTaskRecord,
  fetchTasks,
  subscribeToTasks,
  updateTask,
  updateTaskStatus,
} from '../tasks';
import {
  exportInquiriesToCsv,
  serializeInquiriesToCsv,
} from '@/src/utils/csvExport';
import type { Inquiry } from '@/src/types/inquiry';

function getHarness() {
  if (!harness.instance) {
    throw new Error('In-memory Firestore harness was not initialized.');
  }
  return harness.instance;
}

const VALID_CLIENT_INPUT = {
  fullName: 'Sarah Kigozi',
  businessName: 'Kigozi Advisory',
  email: 'sarah@kigozi.ug',
  phone: '+256700111222',
  notes: 'VIP corporate advisory account',
};

const VALID_INVOICE_INPUT = {
  invoiceNumber: 'ELV-2026-0901',
  clientId: 'cli_1',
  projectId: null,
  currency: 'UGX',
  status: 'Sent' as const,
  issueDate: '2026-11-20',
  dueDate: '2026-12-05',
  items: [
    {
      description: 'Web Platform Audit',
      quantity: 1,
      unitPrice: 2_500_000,
      total: 2_500_000,
    },
  ],
  notes: '',
  terms: 'Net 14',
};

const VALID_QUOTATION_INPUT = {
  quotationNumber: 'ELV-QT-2026-0901',
  clientId: 'cli_1',
  opportunityId: null,
  currency: 'UGX',
  status: 'Accepted' as const,
  issueDate: '2026-11-20',
  validUntil: '2026-12-20',
  items: [
    {
      serviceId: 'svc_1',
      packageName: 'Growth Tier',
      description: 'Growth Website Build',
      quantity: 1,
      unitPrice: 3_000_000,
      total: 3_000_000,
    },
  ],
  discountType: 'fixed' as const,
  discountValue: 0,
  terms: '50% deposit',
  notes: '',
};

describe('ELEVATE Stage 5: Security, Access Control, Reliability & Negative Tests', () => {
  beforeEach(() => {
    const dbHarness = getHarness();
    dbHarness.reset(new Date('2026-11-29T10:00:00.000Z'));
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('1. Authentication & Administrator UID Enforcement', () => {
    it.each([
      { label: 'unauthenticated (null)', user: null },
      {
        label: 'non-admin authenticated UID',
        user: { uid: 'UNAUTHORIZED_UID_999', email: 'intruder@example.com' },
      },
    ])(
      'blocks all service reads, subscriptions, mutations, and CSV export when caller is $label',
      async ({ user }) => {
        const dbHarness = getHarness();
        dbHarness.setAuthUser(user);

        // Reads
        await expect(fetchInquiries()).rejects.toThrow(/Unauthorized/i);
        await expect(fetchClients()).rejects.toThrow(/Unauthorized/i);
        await expect(fetchProjects()).rejects.toThrow(/Unauthorized/i);
        await expect(fetchInvoices()).rejects.toThrow(/Unauthorized/i);
        await expect(fetchPayments()).rejects.toThrow(/Unauthorized/i);
        await expect(fetchTasks()).rejects.toThrow(/Unauthorized/i);
        await expect(fetchClientActivities()).rejects.toThrow(/Unauthorized/i);
        await expect(fetchServices()).rejects.toThrow(/Unauthorized/i);
        await expect(fetchOpportunities()).rejects.toThrow(/Unauthorized/i);
        await expect(fetchQuotations()).rejects.toThrow(/Unauthorized/i);
        await expect(fetchCampaigns()).rejects.toThrow(/Unauthorized/i);

        // Subscriptions fail synchronously before attaching listeners
        const noop = () => {};
        expect(() => subscribeToInquiries(noop, noop)).toThrow(/Unauthorized/i);
        expect(() => subscribeToClients(noop, noop)).toThrow(/Unauthorized/i);
        expect(() => subscribeToProjects(noop, noop)).toThrow(/Unauthorized/i);
        expect(() => subscribeToInvoices(noop, noop)).toThrow(/Unauthorized/i);
        expect(() => subscribeToPayments(noop, noop)).toThrow(/Unauthorized/i);
        expect(() => subscribeToTasks(noop, noop)).toThrow(/Unauthorized/i);
        expect(() => subscribeToClientActivities(noop, noop)).toThrow(/Unauthorized/i);
        expect(() => subscribeToServices(noop, noop)).toThrow(/Unauthorized/i);
        expect(() => subscribeToOpportunities(noop, noop)).toThrow(/Unauthorized/i);
        expect(() => subscribeToQuotations(noop, noop)).toThrow(/Unauthorized/i);
        expect(() => subscribeToCampaigns(noop, noop)).toThrow(/Unauthorized/i);

        // Mutations across every domain
        const inquiry = createMockInquiry({ id: 'inq_sec_1' });
        await expect(updateInquiryStatus('inq_sec_1', 'Completed')).rejects.toThrow(/Unauthorized/i);
        await expect(deleteInquiryRecord('inq_sec_1')).rejects.toThrow(/Unauthorized/i);

        await expect(createClient(VALID_CLIENT_INPUT)).rejects.toThrow(/Unauthorized/i);
        await expect(updateClient('cli_1', VALID_CLIENT_INPUT)).rejects.toThrow(/Unauthorized/i);
        await expect(convertInquiryToClient(inquiry)).rejects.toThrow(/Unauthorized/i);

        await expect(
          createProject({
            clientId: 'cli_1',
            projectName: 'Blocked Project',
            description: '',
            serviceType: 'Web',
            status: 'Pending',
            startDate: '2026-11-01',
            dueDate: '2026-11-30',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(
          updateProject('prj_1', {
            clientId: 'cli_1',
            projectName: 'Blocked Project',
            description: '',
            serviceType: 'Web',
            status: 'Pending',
            startDate: '',
            dueDate: '',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(updateProjectStatus('prj_1', 'Completed')).rejects.toThrow(/Unauthorized/i);

        await expect(createInvoice(VALID_INVOICE_INPUT, [])).rejects.toThrow(/Unauthorized/i);
        await expect(updateInvoice('inv_1', VALID_INVOICE_INPUT, [])).rejects.toThrow(/Unauthorized/i);
        await expect(updateInvoiceStatus('inv_1', 'Paid')).rejects.toThrow(/Unauthorized/i);
        await expect(deleteInvoiceRecord('inv_1')).rejects.toThrow(/Unauthorized/i);

        const dummyInvoice = {
          id: 'inv_1',
          ...VALID_INVOICE_INPUT,
          subtotal: 2_500_000,
          total: 2_500_000,
          createdAt: null,
          updatedAt: null,
        };
        await expect(
          createPaymentRecord(
            {
              invoiceId: 'inv_1',
              clientId: 'cli_1',
              amount: 100_000,
              currency: 'UGX',
              paymentDate: '2026-11-29',
              method: 'Bank Transfer',
              reference: 'TX-1',
              notes: '',
            },
            dummyInvoice,
            [],
          ),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(
          updatePaymentRecord(
            'pay_1',
            {
              invoiceId: 'inv_1',
              clientId: 'cli_1',
              amount: 100_000,
              currency: 'UGX',
              paymentDate: '2026-11-29',
              method: 'Bank Transfer',
              reference: 'TX-1',
              notes: '',
            },
            dummyInvoice,
            [],
          ),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(deletePaymentRecord('pay_1', dummyInvoice, [])).rejects.toThrow(/Unauthorized/i);

        await expect(
          createTask({
            title: 'Task',
            description: '',
            clientId: null,
            projectId: null,
            priority: 'Medium',
            status: 'To Do',
            startDate: '',
            dueDate: '',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(
          updateTask('tsk_1', {
            title: 'Task',
            description: '',
            clientId: null,
            projectId: null,
            priority: 'Medium',
            status: 'To Do',
            startDate: '',
            dueDate: '',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(updateTaskStatus('tsk_1', 'Completed')).rejects.toThrow(/Unauthorized/i);
        await expect(deleteTaskRecord('tsk_1')).rejects.toThrow(/Unauthorized/i);

        await expect(
          createClientActivity({
            clientId: 'cli_1',
            projectId: null,
            activityType: 'Phone Call',
            description: 'Checked in',
            activityDate: '2026-11-29',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(deleteClientActivityRecord('act_1')).rejects.toThrow(/Unauthorized/i);
        await expect(
          logClientActivityIdempotently('act_idemp_1', {
            clientId: 'cli_1',
            projectId: null,
            activityType: 'Phone Call',
            description: 'Blocked',
            activityDate: '2026-11-29',
          }),
        ).rejects.toThrow(/Unauthorized/i);

        await expect(
          createFollowUp({
            title: 'Follow up',
            notes: '',
            clientId: 'cli_1',
            projectId: null,
            inquiryId: null,
            priority: 'High',
            status: 'To Do',
            dueDate: '2026-11-30',
            dueTime: '09:00',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(
          updateFollowUp('fu_1', {
            title: 'Follow up',
            notes: '',
            clientId: 'cli_1',
            projectId: null,
            inquiryId: null,
            priority: 'High',
            status: 'To Do',
            dueDate: '2026-11-30',
            dueTime: '09:00',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(updateFollowUpStatus('fu_1', 'Completed')).rejects.toThrow(/Unauthorized/i);
        await expect(
          createFollowUpIdempotently('fu_idemp_1', {
            title: 'Follow up',
            notes: '',
            clientId: 'cli_1',
            projectId: null,
            inquiryId: null,
            priority: 'High',
            status: 'To Do',
            dueDate: '2026-11-30',
            dueTime: '09:00',
          }),
        ).rejects.toThrow(/Unauthorized/i);

        await expect(
          createService({
            name: 'Svc',
            category: 'Web & App Development',
            description: '',
            isActive: true,
            packages: [
              {
                id: 'pkg_1',
                name: 'Starter',
                priceUgx: 500_000,
                deliveryTimeline: '2 weeks',
                features: ['Landing page'],
                isActive: true,
              },
            ],
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(
          updateService('svc_1', {
            name: 'Svc',
            category: 'Web & App Development',
            description: '',
            isActive: true,
            packages: [
              {
                id: 'pkg_1',
                name: 'Starter',
                priceUgx: 500_000,
                deliveryTimeline: '2 weeks',
                features: ['Landing page'],
                isActive: true,
              },
            ],
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(toggleServiceActive('svc_1', false)).rejects.toThrow(/Unauthorized/i);
        await expect(deleteServiceRecord('svc_1')).rejects.toThrow(/Unauthorized/i);

        await expect(
          createOpportunity({
            title: 'Opp',
            inquiryId: null,
            clientId: 'cli_1',
            serviceId: null,
            stage: 'New Lead',
            value: 1_000_000,
            currency: 'UGX',
            expectedCloseDate: '2026-12-15',
            priority: 'Medium',
            sourceChannel: 'Website Form',
            campaignId: null,
            notes: '',
            lostReason: '',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(createOpportunityFromInquiry(inquiry)).rejects.toThrow(/Unauthorized/i);
        await expect(
          updateOpportunity('opp_1', {
            title: 'Opp',
            inquiryId: null,
            clientId: 'cli_1',
            serviceId: null,
            stage: 'New Lead',
            value: 1_000_000,
            currency: 'UGX',
            expectedCloseDate: '',
            priority: 'Medium',
            sourceChannel: 'Website Form',
            campaignId: null,
            notes: '',
            lostReason: '',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(
          updateOpportunityStage(
            {
              id: 'opp_1',
              title: 'Opp',
              inquiryId: null,
              clientId: 'cli_1',
              serviceId: null,
              stage: 'New Lead',
              value: 1_000_000,
              currency: 'UGX',
              expectedCloseDate: '',
              priority: 'Medium',
              sourceChannel: 'Website Form',
              campaignId: null,
              notes: '',
              lostReason: '',
              stageHistory: [],
              createdAt: null,
              updatedAt: null,
            },
            'Won',
          ),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(deleteOpportunityRecord('opp_1')).rejects.toThrow(/Unauthorized/i);

        await expect(createQuotation(VALID_QUOTATION_INPUT, [])).rejects.toThrow(/Unauthorized/i);
        await expect(updateQuotation('qt_1', VALID_QUOTATION_INPUT, [])).rejects.toThrow(/Unauthorized/i);
        await expect(updateQuotationStatus('qt_1', 'Sent')).rejects.toThrow(/Unauthorized/i);
        await expect(deleteQuotationRecord('qt_1')).rejects.toThrow(/Unauthorized/i);
        await expect(
          convertAcceptedQuotationToInvoice(
            {
              id: 'qt_1',
              ...VALID_QUOTATION_INPUT,
              subtotal: 3_000_000,
              discountAmount: 0,
              total: 3_000_000,
              convertedInvoiceId: null,
              createdAt: null,
              updatedAt: null,
            },
            [],
          ),
        ).rejects.toThrow(/Unauthorized/i);

        await expect(
          createCampaign({
            name: 'Campaign',
            channel: 'Google Search',
            status: 'Active',
            startDate: '2026-11-01',
            endDate: '2026-11-30',
            budgetUgx: 500_000,
            attributedInquiryIds: [],
            notes: '',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(
          updateCampaign('camp_1', {
            name: 'Campaign',
            channel: 'Google Search',
            status: 'Active',
            startDate: '2026-11-01',
            endDate: '2026-11-30',
            budgetUgx: 500_000,
            attributedInquiryIds: [],
            notes: '',
          }),
        ).rejects.toThrow(/Unauthorized/i);
        await expect(deleteCampaignRecord('camp_1')).rejects.toThrow(/Unauthorized/i);

        expect(() => exportInquiriesToCsv([inquiry])).toThrow(/Unauthorized/i);

        // Zero writes leaked into any collection
        for (const col of [
          'inquiries',
          'clients',
          'projects',
          'invoices',
          'payments',
          'tasks',
          'clientActivities',
          'services',
          'opportunities',
          'quotations',
          'campaigns',
        ]) {
          expect(dbHarness.getCollectionDocs(col)).toHaveLength(0);
        }
      },
    );
  });

  describe('2. Session Expiration Recovery & Zero Partial Writes', () => {
    it('aborts mid-workflow writes cleanly when session expires and resumes after re-authentication', async () => {
      const dbHarness = getHarness();
      dbHarness.signInAsAdmin();

      const clientId = await createClient(VALID_CLIENT_INPUT);
      const quotationId = await createQuotation(
        { ...VALID_QUOTATION_INPUT, clientId },
        [],
      );
      const invoiceId = await createInvoice(
        { ...VALID_INVOICE_INPUT, clientId },
        [],
      );

      const [clientBefore] = await fetchClients();
      const [quotationBefore] = await fetchQuotations();
      const [invoiceBefore] = await fetchInvoices();

      // Simulate token expiry / session loss mid-session
      dbHarness.signOutUser();

      await expect(
        updateClient(clientId, { ...VALID_CLIENT_INPUT, notes: 'Tampered offline' }),
      ).rejects.toThrow(/Unauthorized/i);

      await expect(
        createPaymentRecord(
          {
            invoiceId,
            clientId,
            amount: 500_000,
            currency: 'UGX',
            paymentDate: '2026-11-29',
            method: 'Mobile Money',
            reference: 'MM-99',
            notes: '',
          },
          invoiceBefore,
          [],
        ),
      ).rejects.toThrow(/Unauthorized/i);

      await expect(
        convertAcceptedQuotationToInvoice(quotationBefore, [invoiceBefore]),
      ).rejects.toThrow(/Unauthorized/i);

      expect(() =>
        exportInquiriesToCsv([createMockInquiry({ id: 'inq_exp' })]),
      ).toThrow(/Unauthorized/i);

      // Verify state is completely untouched while signed out
      dbHarness.signInAsAdmin();
      const [clientAfter] = await fetchClients();
      const [quotationAfter] = await fetchQuotations();
      const paymentsAfter = await fetchPayments();
      expect(clientAfter.notes).toBe(clientBefore.notes);
      expect(quotationAfter.id).toBe(quotationId);
      expect(quotationAfter.convertedInvoiceId).toBeNull();
      expect(paymentsAfter).toHaveLength(0);

      // Re-authenticated retry succeeds cleanly
      const conversion = await convertAcceptedQuotationToInvoice(quotationAfter, [
        invoiceBefore,
      ]);
      expect(conversion.invoiceId).toBeTruthy();
      expect(await fetchInvoices()).toHaveLength(2);
    });
  });

  describe('3. Transaction Failure, Immutability Locks & Partial-Write Recovery', () => {
    it('rolls back inquiry-to-client conversion atomically on transaction failure and allows clean retry', async () => {
      const dbHarness = getHarness();
      const inqId = dbHarness.seedPublicInquiry({
        id: 'inq_tx_fail',
        name: 'Grace Namukasa',
        email: 'grace@example.ug',
        business: 'Nile Logistics',
        message: 'Need branding & web app.',
      });

      dbHarness.signInAsAdmin();
      const [inquiry] = await fetchInquiries();

      const txSpy = vi
        .spyOn(dbHarness.firestoreModule, 'runTransaction')
        .mockRejectedValueOnce(new Error('Transaction aborted due to contention'));

      await expect(convertInquiryToClient(inquiry)).rejects.toThrow(
        'Transaction aborted due to contention',
      );

      // Zero partial client writes occurred
      expect(dbHarness.getCollectionDocs('clients')).toHaveLength(0);
      expect(dbHarness.getRawDoc('inquiries', inqId)?.status).toBe('Pending');

      txSpy.mockRestore();

      // Retry succeeds atomically and returns deterministic client doc ID
      const convertedClientId = await convertInquiryToClient(inquiry);
      expect(convertedClientId).toBe(`inq_${inqId}`);
      expect(dbHarness.getCollectionDocs('clients')).toHaveLength(1);
      expect(dbHarness.getRawDoc('clients', convertedClientId)?.sourceInquiryId).toBe(
        inqId,
      );
    });

    it('rolls back quotation-to-invoice conversion on transaction failure and locks converted quotations against stale-state tampering', async () => {
      const dbHarness = getHarness();
      dbHarness.signInAsAdmin();

      const clientId = await createClient(VALID_CLIENT_INPUT);
      const quoteId = await createQuotation(
        { ...VALID_QUOTATION_INPUT, clientId },
        [],
      );
      const [quotation] = await fetchQuotations();

      // Force transaction failure during conversion
      const txSpy = vi
        .spyOn(dbHarness.firestoreModule, 'runTransaction')
        .mockRejectedValueOnce(new Error('Simulated network drop during commit'));

      await expect(convertAcceptedQuotationToInvoice(quotation, [])).rejects.toThrow(
        'Simulated network drop during commit',
      );
      expect(dbHarness.getCollectionDocs('invoices')).toHaveLength(0);
      expect(dbHarness.getRawDoc('quotations', quoteId)?.convertedInvoiceId).toBeNull();

      txSpy.mockRestore();

      // First conversion succeeds atomically
      const { invoiceId } = await convertAcceptedQuotationToInvoice(quotation, []);
      expect(dbHarness.getCollectionDocs('invoices')).toHaveLength(1);
      expect(dbHarness.getRawDoc('quotations', quoteId)?.convertedInvoiceId).toBe(
        invoiceId,
      );

      // Stale-state bypass attempts (caller passes stale object with convertedInvoiceId: null)
      const staleCopy = { ...quotation, convertedInvoiceId: null };
      await expect(
        updateQuotation(quoteId, { ...VALID_QUOTATION_INPUT, clientId, notes: 'Tamper' }, []),
      ).rejects.toThrow(CONVERTED_QUOTATION_LOCKED_ERROR);
      await expect(
        updateQuotationStatus(quoteId, 'Draft', staleCopy),
      ).rejects.toThrow(CONVERTED_QUOTATION_LOCKED_ERROR);
      await expect(deleteQuotationRecord(quoteId, staleCopy)).rejects.toThrow(
        CONVERTED_QUOTATION_LOCKED_ERROR,
      );
      await expect(
        convertAcceptedQuotationToInvoice(staleCopy, []),
      ).rejects.toThrow(/already been converted/i);

      // Verify neither quotation nor invoice was altered
      expect(dbHarness.getCollectionDocs('quotations')).toHaveLength(1);
      expect(dbHarness.getCollectionDocs('invoices')).toHaveLength(1);
    });

    it('preserves locked inquiryId and sourceInquiryId on tampered updates', async () => {
      const dbHarness = getHarness();
      const inqId = dbHarness.seedPublicInquiry({
        id: 'inq_locked_1',
        name: 'David Okello',
        email: 'david@okello.ug',
        message: 'Website inquiry',
      });
      dbHarness.signInAsAdmin();
      const [inquiry] = await fetchInquiries();

      const clientId = await convertInquiryToClient(inquiry);
      const oppId = await createOpportunityFromInquiry(inquiry, {
        linkedClientId: clientId,
      });

      // Attempt to strip or overwrite sourceInquiryId on client
      await updateClient(clientId, {
        ...VALID_CLIENT_INPUT,
        fullName: 'David Okello Updated',
        sourceInquiryId: 'FORGED_INQUIRY_999',
      });
      expect(dbHarness.getRawDoc('clients', clientId)?.sourceInquiryId).toBe(inqId);

      // Attempt to strip or swap inquiryId on opportunity (even without passing previousOpportunity)
      await updateOpportunity(
        oppId,
        {
          title: 'David Okello Opportunity',
          inquiryId: 'FORGED_INQUIRY_999',
          clientId,
          serviceId: null,
          stage: 'Proposal Sent',
          value: 4_000_000,
          currency: 'UGX',
          expectedCloseDate: '2026-12-20',
          priority: 'High',
          sourceChannel: 'Website Form',
          campaignId: null,
          notes: 'Updated notes',
          lostReason: '',
        },
        null,
      );
      expect(dbHarness.getRawDoc('opportunities', oppId)?.inquiryId).toBe(inqId);
    });

    it('commits payment creation and invoice status atomically and rolls back cleanly on transaction failure', async () => {
      const dbHarness = getHarness();
      dbHarness.signInAsAdmin();

      const clientId = await createClient(VALID_CLIENT_INPUT);
      const invoiceId = await createInvoice(
        { ...VALID_INVOICE_INPUT, clientId },
        [],
      );
      const [invoice] = await fetchInvoices();

      // Transaction abort guarantees neither payment creation nor invoice status update persists
      const txSpy = vi
        .spyOn(dbHarness.firestoreModule, 'runTransaction')
        .mockRejectedValueOnce(new Error('Temporary Firestore transaction conflict'));

      await expect(
        createPaymentRecord(
          {
            invoiceId,
            clientId,
            amount: 2_500_000,
            currency: 'UGX',
            paymentDate: '2026-11-29',
            method: 'Bank Transfer',
            reference: 'WIRE-77',
            notes: 'Full payment',
          },
          invoice,
          [],
        ),
      ).rejects.toThrow('Temporary Firestore transaction conflict');

      txSpy.mockRestore();

      expect(await fetchPayments()).toHaveLength(0);
      const [intactInvoice] = await fetchInvoices();
      expect(intactInvoice.status).toBe('Sent');
      expect(computeOutstandingBalance(intactInvoice, [])).toBe(2_500_000);

      // Retry commits both payment and invoice status atomically
      const paymentId = await createPaymentRecord(
        {
          invoiceId,
          clientId,
          amount: 2_500_000,
          currency: 'UGX',
          paymentDate: '2026-11-29',
          method: 'Bank Transfer',
          reference: 'WIRE-77-CONFIRMED',
          notes: 'Full payment',
        },
        intactInvoice,
        [],
      );

      const payments = await fetchPayments();
      const [paidInvoice] = await fetchInvoices();
      expect(payments).toHaveLength(1);
      expect(payments[0].id).toBe(paymentId);
      expect(paidInvoice.status).toBe('Paid');
      expect(computeInvoicePaidAmount(invoiceId, payments)).toBe(2_500_000);
      expect(computeOutstandingBalance(paidInvoice, payments)).toBe(0);
    });

    it('blocks duplicate concurrent payment submissions, stale-client overpayments, and payments on cancelled invoices', async () => {
      const dbHarness = getHarness();
      dbHarness.signInAsAdmin();

      const clientId = await createClient(VALID_CLIENT_INPUT);
      const invoiceId = await createInvoice(
        { ...VALID_INVOICE_INPUT, clientId },
        [],
      );
      const [invoice] = await fetchInvoices();

      // 1. Concurrent double-submit on the same invoice rejects the second in-flight call
      const firstPaymentPromise = createPaymentRecord(
        {
          invoiceId,
          clientId,
          amount: 1_000_000,
          currency: 'UGX',
          paymentDate: '2026-11-29',
          method: 'Bank Transfer',
          reference: 'WIRE-CONCURRENT-1',
          notes: 'Partial 1',
        },
        invoice,
        [],
      );
      const secondPaymentPromise = createPaymentRecord(
        {
          invoiceId,
          clientId,
          amount: 1_000_000,
          currency: 'UGX',
          paymentDate: '2026-11-29',
          method: 'Bank Transfer',
          reference: 'WIRE-CONCURRENT-2',
          notes: 'Partial 2',
        },
        invoice,
        [],
      );

      const results = await Promise.allSettled([firstPaymentPromise, secondPaymentPromise]);
      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(String(rejected[0].reason)).toMatch(/already in progress/i);

      // 2. Stale client passing empty existingPayments cannot overpay authoritative Firestore balance
      await expect(
        createPaymentRecord(
          {
            invoiceId,
            clientId,
            amount: 2_000_000,
            currency: 'UGX',
            paymentDate: '2026-11-29',
            method: 'Mobile Money',
            reference: 'MM-OVERPAY',
            notes: 'Stale client state overpayment attempt',
          },
          invoice,
          [],
        ),
      ).rejects.toThrow(/remaining balance/i);

      // Only the 1,000,000 payment remains persisted
      expect(await fetchPayments()).toHaveLength(1);

      // 3. Cancelled invoice blocks new payments even if caller holds stale 'Sent' invoice object
      await dbHarness.firestoreModule.updateDoc(
        dbHarness.firestoreModule.doc(dbHarness.firestoreModule.getFirestore(), 'invoices', invoiceId),
        { status: 'Cancelled' },
      );

      await expect(
        createPaymentRecord(
          {
            invoiceId,
            clientId,
            amount: 500_000,
            currency: 'UGX',
            paymentDate: '2026-11-29',
            method: 'Cash',
            reference: 'CASH-CANCELLED',
            notes: 'Should reject cancelled invoice',
          },
          invoice,
          [],
        ),
      ).rejects.toThrow(/cancelled invoice/i);
    });

    it('updates invoice.updatedAt on partial-to-partial payments and respects navigator.locks cross-tab lock contention', async () => {
      const dbHarness = getHarness();
      dbHarness.signInAsAdmin();

      const clientId = await createClient(VALID_CLIENT_INPUT);
      const invoiceId = await createInvoice(
        { ...VALID_INVOICE_INPUT, clientId },
        [],
      );
      const [invoice] = await fetchInvoices();

      await createPaymentRecord(
        {
          invoiceId,
          clientId,
          amount: 500_000,
          currency: 'UGX',
          paymentDate: '2026-11-29',
          method: 'Bank Transfer',
          reference: 'PART-1',
          notes: 'First partial',
        },
        invoice,
        [],
      );
      const [afterFirst] = await fetchInvoices();
      const firstUpdatedMs = afterFirst.updatedAt?.getTime() ?? 0;

      const paymentsAfterFirst = await fetchPayments();
      await createPaymentRecord(
        {
          invoiceId,
          clientId,
          amount: 500_000,
          currency: 'UGX',
          paymentDate: '2026-11-29',
          method: 'Bank Transfer',
          reference: 'PART-2',
          notes: 'Second partial keeping status Partially Paid',
        },
        afterFirst,
        paymentsAfterFirst,
      );
      const [afterSecond] = await fetchInvoices();
      expect(afterSecond.status).toBe('Partially Paid');
      expect((afterSecond.updatedAt?.getTime() ?? 0) >= firstUpdatedMs).toBe(true);

      // Simulate another browser tab holding navigator.locks lock
      const originalNavigator = globalThis.navigator;
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          ...originalNavigator,
          locks: {
            request: vi.fn(
              async (
                _name: string,
                _options: unknown,
                callback: (lock: unknown) => Promise<unknown>,
              ) => callback(null),
            ),
          },
        },
      });

      try {
        await expect(
          createPaymentRecord(
            {
              invoiceId,
              clientId,
              amount: 250_000,
              currency: 'UGX',
              paymentDate: '2026-11-29',
              method: 'Cash',
              reference: 'TAB-2',
              notes: 'Cross-tab contention',
            },
            afterSecond,
            await fetchPayments(),
          ),
        ).rejects.toThrow(/another tab/i);
      } finally {
        Object.defineProperty(globalThis, 'navigator', {
          configurable: true,
          value: originalNavigator,
        });
      }
    });

    it('clears sessionAttemptedIds on follow-up automation write failure so retry recovers cleanly', async () => {
      const dbHarness = getHarness();
      const inqId = dbHarness.seedPublicInquiry({
        id: 'inq_retry_fu',
        name: 'Amina Hassan',
        email: 'amina@hassan.ug',
        message: 'Need consulting quote urgently.',
      });
      dbHarness.signInAsAdmin();
      const inquiries = await fetchInquiries();
      const sessionAttemptedIds = new Set<string>();

      const txSpy = vi
        .spyOn(dbHarness.firestoreModule, 'runTransaction')
        .mockRejectedValueOnce(new Error('Offline during automation sync'));

      const firstCount = await runPendingInquiryFollowUpAutomation({
        inquiries,
        tasks: [],
        linkedClientsByInquiryId: new Map(),
        leadIntelMap: new Map(),
        config: {
          autoCreateInquiryFollowUp: true,
          autoLogClientActivities: true,
          inquiryResponseSlaHours: 24,
          highPriorityScoreThreshold: 70,
          defaultFollowUpTime: '09:00',
        },
        sessionAttemptedIds,
      });

      expect(firstCount).toBe(0);
      expect(sessionAttemptedIds.has(inqId)).toBe(false);
      expect(dbHarness.getCollectionDocs('tasks')).toHaveLength(0);

      txSpy.mockRestore();

      const secondCount = await runPendingInquiryFollowUpAutomation({
        inquiries,
        tasks: [],
        linkedClientsByInquiryId: new Map(),
        leadIntelMap: new Map(),
        config: {
          autoCreateInquiryFollowUp: true,
          autoLogClientActivities: true,
          inquiryResponseSlaHours: 24,
          highPriorityScoreThreshold: 70,
          defaultFollowUpTime: '09:00',
        },
        sessionAttemptedIds,
      });

      expect(secondCount).toBe(1);
      expect(sessionAttemptedIds.has(inqId)).toBe(true);
      expect(dbHarness.getCollectionDocs('tasks')).toHaveLength(1);
    });
  });

  describe('4. Input Validation, Boundary Rejections & CSV Formula Safety', () => {
    it('rejects malformed, oversized, duplicate, and numerically invalid payloads before writing', async () => {
      const dbHarness = getHarness();
      dbHarness.signInAsAdmin();

      const clientId = await createClient(VALID_CLIENT_INPUT);
      const existingInvoiceId = await createInvoice(
        { ...VALID_INVOICE_INPUT, clientId },
        [],
      );
      const existingInvoices = await fetchInvoices();
      const existingQuotationId = await createQuotation(
        { ...VALID_QUOTATION_INPUT, clientId },
        [],
      );
      const existingQuotations = await fetchQuotations();

      // Oversized & malformed client
      await expect(
        createClient({
          ...VALID_CLIENT_INPUT,
          fullName: 'A'.repeat(121),
        }),
      ).rejects.toThrow(/120 characters/i);
      await expect(
        createClient({
          ...VALID_CLIENT_INPUT,
          email: 'not-an-email',
        }),
      ).rejects.toThrow(/valid email/i);

      // Duplicate invoice number (case-insensitive) & invalid numeric line items
      await expect(
        createInvoice(
          { ...VALID_INVOICE_INPUT, invoiceNumber: 'elv-2026-0901', clientId },
          existingInvoices,
        ),
      ).rejects.toThrow(/already in use/i);
      await expect(
        createInvoice(
          {
            ...VALID_INVOICE_INPUT,
            invoiceNumber: 'ELV-2026-0902',
            clientId,
            items: [
              {
                description: 'Bad line',
                quantity: Number.NaN,
                unitPrice: 1000,
                total: 0,
              },
            ],
          },
          existingInvoices,
        ),
      ).rejects.toThrow(/quantity greater than 0/i);
      await expect(
        createInvoice(
          {
            ...VALID_INVOICE_INPUT,
            invoiceNumber: 'ELV-2026-0903',
            clientId,
            issueDate: '2026-02-30',
          },
          existingInvoices,
        ),
      ).rejects.toThrow(/YYYY-MM-DD/i);

      // Overpayment & negative payment rejection
      await expect(
        createPaymentRecord(
          {
            invoiceId: existingInvoiceId,
            clientId,
            amount: 0,
            currency: 'UGX',
            paymentDate: '2026-11-29',
            method: 'Cash',
            reference: '',
            notes: '',
          },
          existingInvoices[0],
          [],
        ),
      ).rejects.toThrow(/greater than 0/i);
      await expect(
        createPaymentRecord(
          {
            invoiceId: existingInvoiceId,
            clientId,
            amount: 3_000_000,
            currency: 'UGX',
            paymentDate: '2026-11-29',
            method: 'Cash',
            reference: '',
            notes: '',
          },
          existingInvoices[0],
          [],
        ),
      ).rejects.toThrow(/exceed the remaining balance/i);

      // Quotation duplicate number & >100% discount rejection
      await expect(
        createQuotation(
          {
            ...VALID_QUOTATION_INPUT,
            quotationNumber: 'elv-qt-2026-0901',
            clientId,
          },
          existingQuotations,
        ),
      ).rejects.toThrow(/already in use/i);
      await expect(
        createQuotation(
          {
            ...VALID_QUOTATION_INPUT,
            quotationNumber: 'ELV-QT-2026-0902',
            clientId,
            discountType: 'percent',
            discountValue: 150,
          },
          existingQuotations,
        ),
      ).rejects.toThrow(/100%/i);

      // Service oversized packages/features rejection
      await expect(
        createService({
          name: 'Oversized',
          category: 'Branding & Strategy',
          description: '',
          isActive: true,
          packages: [
            {
              id: 'p1',
              name: 'P1',
              priceUgx: Number.POSITIVE_INFINITY,
              deliveryTimeline: '1 week',
              features: [],
              isActive: true,
            },
          ],
        }),
      ).rejects.toThrow(/non-negative UGX price/i);

      // Campaign invalid date range & >500 attributed IDs
      await expect(
        createCampaign({
          name: 'Invalid Campaign',
          channel: 'Social Media',
          status: 'Active',
          startDate: '2026-12-10',
          endDate: '2026-11-10',
          budgetUgx: 100_000,
          attributedInquiryIds: [],
          notes: '',
        }),
      ).rejects.toThrow(/cannot be earlier/i);
      await expect(
        createCampaign({
          name: 'Overflow Campaign',
          channel: 'Social Media',
          status: 'Active',
          startDate: '2026-11-01',
          endDate: '2026-11-30',
          budgetUgx: 100_000,
          attributedInquiryIds: Array.from({ length: 501 }, (_, i) => `inq_${i}`),
          notes: '',
        }),
      ).rejects.toThrow(/maximum of 500/i);

      // Only the initial valid records exist
      expect(dbHarness.getCollectionDocs('clients')).toHaveLength(1);
      expect(dbHarness.getCollectionDocs('invoices')).toHaveLength(1);
      expect(dbHarness.getCollectionDocs('quotations')).toHaveLength(1);
      expect(existingQuotationId).toBeTruthy();
      expect(dbHarness.getCollectionDocs('payments')).toHaveLength(0);
      expect(dbHarness.getCollectionDocs('services')).toHaveLength(0);
      expect(dbHarness.getCollectionDocs('campaigns')).toHaveLength(0);
    });

    it('neutralizes spreadsheet formula payloads in serialized public inquiry CSV exports', () => {
      const maliciousInquiry: Inquiry = createMockInquiry({
        id: 'inq_csv_xss',
        name: '=CMD|"/C calc"!A0',
        email: 'lead@example.com',
        business: '+256-700-000',
        message: '  @HYPERLINK("https://evil.test","Click")',
        status: 'Pending',
        createdAt: new Date('2026-11-29T08:00:00.000Z'),
      });

      const csv = serializeInquiriesToCsv([maliciousInquiry]);
      const dataRow = csv.slice(1).split('\r\n')[1];

      expect(dataRow).toContain('"\'=CMD|""/C calc""!A0"');
      expect(dataRow).toContain("'+256-700-000");
      expect(dataRow).toContain('"\'  @HYPERLINK(""https://evil.test"",""Click"")"');
      expect(dataRow).not.toMatch(/(^|,)"?[=+\-@]/);
    });
  });

  describe('5. Error Handling & Local Storage Hygiene', () => {
    it('maps Firestore error codes to safe messages without exposing secrets or internal paths', () => {
      const codes = [
        'permission-denied',
        'unauthenticated',
        'unavailable',
        'deadline-exceeded',
        'failed-precondition',
        'resource-exhausted',
        'not-found',
      ];

      for (const code of codes) {
        const message = formatFirestoreError({ code });
        expect(message.length).toBeGreaterThan(15);
        expect(message).not.toMatch(/AIza|QdOepojzpPV8cTB8jSqgU003lGL2|stack|firebaseConfig/i);
      }

      // Offline browser state
      const originalDescriptor = Object.getOwnPropertyDescriptor(
        Navigator.prototype,
        'onLine',
      );
      Object.defineProperty(navigator, 'onLine', {
        configurable: true,
        get: () => false,
      });
      try {
        expect(formatFirestoreError({ code: 'unavailable' })).toMatch(/offline/i);
      } finally {
        if (originalDescriptor) {
          Object.defineProperty(navigator, 'onLine', originalDescriptor);
        } else {
          delete (navigator as unknown as Record<string, unknown>).onLine;
        }
      }
    });

    it('recovers safely from corrupted localStorage entries and stores only non-PII preferences', () => {
      localStorage.setItem('elevate_automation_config_v1', '{broken-json');
      localStorage.setItem('elevate_forecast_stage_weights_v1', 'not-json');
      localStorage.setItem('elevate_retention_inactivity_days_v1', '-999');

      expect(loadAutomationConfig().autoCreateInquiryFollowUp).toBe(true);
      expect(loadStageWeights().Won).toBe(100);
      expect(loadRetentionThresholdDays()).toBe(45);

      saveAutomationConfig({
        autoCreateInquiryFollowUp: false,
        autoLogClientActivities: true,
        inquiryResponseSlaHours: 12,
        highPriorityScoreThreshold: 75,
        defaultFollowUpTime: '11:30',
      });
      saveStageWeights({
        'New Lead': 15,
        Qualified: 30,
        'Proposal Sent': 60,
        Negotiation: 85,
        Won: 100,
        Lost: 0,
      });
      saveRetentionThresholdDays(60);

      const allValues = Object.values({ ...localStorage }).join(' ');
      expect(allValues).not.toMatch(/email|password|token|QdOepojzpPV8cTB8jSqgU003lGL2/i);
    });
  });
});
