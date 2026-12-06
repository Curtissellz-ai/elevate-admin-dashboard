import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const ADMIN_UID = 'QdOepojzpPV8cTB8jSqgU003lGL2';
const NON_ADMIN_UID = 'unauthorized_user_999';
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-elevate-rules';

const serverTs = () => firebase.firestore.FieldValue.serverTimestamp();
const fixedTs = (iso = '2026-11-01T10:00:00.000Z') =>
  firebase.firestore.Timestamp.fromDate(new Date(iso));

let testEnv: RulesTestEnvironment;

function adminDb() {
  return testEnv.authenticatedContext(ADMIN_UID, {
    email: 'admin@elevate.ug',
    email_verified: true,
  }).firestore();
}

function nonAdminDb() {
  return testEnv.authenticatedContext(NON_ADMIN_UID, {
    email: 'intruder@example.com',
    email_verified: true,
  }).firestore();
}

function unauthDb() {
  return testEnv.unauthenticatedContext().firestore();
}

function validPublicInquiryPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Sarah Nambi',
    email: 'sarah@kgltech.ug',
    business: 'KGL Tech Ltd',
    message: 'Looking for a web platform redesign and SEO overhaul.',
    status: 'Pending',
    createdAt: serverTs(),
    ...overrides,
  };
}

function validClientPayload(overrides: Record<string, unknown> = {}) {
  return {
    fullName: 'David Okello',
    email: 'david@okello.ug',
    phone: '+256 772 111 222',
    businessName: 'Okello Logistics',
    notes: 'Priority logistics account',
    sourceInquiryId: 'inq_seed_1',
    createdAt: serverTs(),
    updatedAt: serverTs(),
    ...overrides,
  };
}

function validProjectPayload(overrides: Record<string, unknown> = {}) {
  return {
    clientId: 'client_1',
    projectName: 'Logistics Portal MVP',
    description: 'Fleet tracking dashboard and booking API',
    serviceType: 'Web Systems',
    status: 'In Progress',
    startDate: '2026-11-01',
    dueDate: '2026-12-15',
    createdAt: serverTs(),
    updatedAt: serverTs(),
    ...overrides,
  };
}

function validInvoicePayload(overrides: Record<string, unknown> = {}) {
  return {
    invoiceNumber: 'ELV-2026-0001',
    clientId: 'client_1',
    projectId: 'project_1',
    currency: 'UGX',
    items: [
      {
        description: 'Web Platform Architecture',
        quantity: 1,
        unitPrice: 2500000,
        total: 2500000,
      },
    ],
    subtotal: 2500000,
    total: 2500000,
    status: 'Sent',
    issueDate: '2026-11-01',
    dueDate: '2026-11-15',
    notes: 'Thank you for your business',
    terms: 'Net 14 days',
    createdAt: serverTs(),
    updatedAt: serverTs(),
    ...overrides,
  };
}

function validPaymentPayload(overrides: Record<string, unknown> = {}) {
  return {
    invoiceId: 'invoice_1',
    clientId: 'client_1',
    amount: 1250000,
    currency: 'UGX',
    paymentDate: '2026-11-10',
    method: 'Bank Transfer',
    reference: 'STANBIC-REF-001',
    notes: 'Initial 50% deposit',
    createdAt: serverTs(),
    updatedAt: serverTs(),
    ...overrides,
  };
}

function validTaskPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Prepare architecture review deck',
    description: 'Walk client through staging deployment milestones',
    clientId: 'client_1',
    projectId: 'project_1',
    priority: 'High',
    status: 'To Do',
    startDate: '2026-11-02',
    dueDate: '2026-11-08',
    createdAt: serverTs(),
    updatedAt: serverTs(),
    ...overrides,
  };
}

function validActivityPayload(overrides: Record<string, unknown> = {}) {
  return {
    clientId: 'client_1',
    projectId: 'project_1',
    activityType: 'Meeting',
    description: 'Signed off Phase 1 UX wireframes',
    activityDate: '2026-11-05',
    createdAt: serverTs(),
    updatedAt: serverTs(),
    ...overrides,
  };
}

function validServicePayload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Brand & Web Growth Suite',
    category: 'Digital Systems',
    description: 'End-to-end digital presence and conversion optimization',
    isActive: true,
    packages: [
      {
        id: 'pkg_starter',
        name: 'Starter Launch',
        priceUgx: 3000000,
        deliveryTimeline: '3 weeks',
        features: ['Responsive site', 'Analytics setup'],
        isActive: true,
      },
    ],
    createdAt: serverTs(),
    updatedAt: serverTs(),
    ...overrides,
  };
}

function validOpportunityPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Okello Fleet Portal Deal',
    inquiryId: 'inq_seed_1',
    clientId: 'client_1',
    serviceId: 'service_1',
    stage: 'Qualified',
    value: 4500000,
    currency: 'UGX',
    expectedCloseDate: '2026-12-01',
    priority: 'High',
    sourceChannel: 'Website',
    campaignId: 'campaign_1',
    notes: 'Strong technical alignment',
    lostReason: '',
    stageHistory: [{ stage: 'Qualified', changedAt: '2026-11-01T10:00:00.000Z' }],
    createdAt: serverTs(),
    updatedAt: serverTs(),
    ...overrides,
  };
}

function validQuotationPayload(overrides: Record<string, unknown> = {}) {
  return {
    quotationNumber: 'QT-2026-0001',
    clientId: 'client_1',
    opportunityId: 'opp_1',
    currency: 'UGX',
    items: [
      {
        serviceId: 'service_1',
        packageName: 'Starter Launch',
        description: 'Custom portal implementation',
        quantity: 2,
        unitPrice: 1500000,
        total: 3000000,
      },
    ],
    subtotal: 3000000,
    discountType: 'fixed',
    discountValue: 200000,
    discountAmount: 200000,
    total: 2800000,
    status: 'Sent',
    issueDate: '2026-11-01',
    validUntil: '2026-11-30',
    terms: 'Valid for 30 days',
    notes: 'Includes 2 months hypercare',
    convertedInvoiceId: null,
    createdAt: serverTs(),
    updatedAt: serverTs(),
    ...overrides,
  };
}

function validCampaignPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Q4 Kampala Founders Campaign',
    channel: 'LinkedIn'.includes('Website') ? 'Website' : 'Social Media',
    status: 'Active',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    budgetUgx: 1500000,
    attributedInquiryIds: ['inq_seed_1'],
    notes: 'Targeted B2B outreach',
    createdAt: serverTs(),
    updatedAt: serverTs(),
    ...overrides,
  };
}

async function seedAdminDocs(
  fn: (ctx: RulesTestContext) => Promise<void>,
): Promise<void> {
  await testEnv.withSecurityRulesDisabled(fn);
}

describe('ELEVATE Firestore Security Rules (Emulator Suite)', () => {
  beforeAll(async () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
      },
    });
  });

  afterAll(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  describe('1. Unauthorized & Non-Admin Access Denial Across All Collections', () => {
    const protectedCollections: Array<{ name: string; sample: () => Record<string, unknown> }> = [
      { name: 'clients', sample: () => validClientPayload({ createdAt: fixedTs(), updatedAt: fixedTs() }) },
      { name: 'projects', sample: () => validProjectPayload({ createdAt: fixedTs(), updatedAt: fixedTs() }) },
      { name: 'invoices', sample: () => validInvoicePayload({ createdAt: fixedTs(), updatedAt: fixedTs() }) },
      { name: 'payments', sample: () => validPaymentPayload({ createdAt: fixedTs(), updatedAt: fixedTs() }) },
      { name: 'tasks', sample: () => validTaskPayload({ createdAt: fixedTs(), updatedAt: fixedTs() }) },
      { name: 'clientActivities', sample: () => validActivityPayload({ createdAt: fixedTs(), updatedAt: fixedTs() }) },
      { name: 'services', sample: () => validServicePayload({ createdAt: fixedTs(), updatedAt: fixedTs() }) },
      { name: 'opportunities', sample: () => validOpportunityPayload({ createdAt: fixedTs(), updatedAt: fixedTs() }) },
      { name: 'quotations', sample: () => validQuotationPayload({ createdAt: fixedTs(), updatedAt: fixedTs() }) },
      { name: 'campaigns', sample: () => validCampaignPayload({ createdAt: fixedTs(), updatedAt: fixedTs() }) },
    ];

    it('denies unauthenticated and non-admin read/create/update/delete on all 10 admin-only collections', async () => {
      await seedAdminDocs(async (ctx) => {
        const db = ctx.firestore();
        for (const col of protectedCollections) {
          await db.collection(col.name).doc('seeded_1').set(col.sample());
        }
        await db.collection('inquiries').doc('inq_1').set({
          name: 'Seed',
          email: 'seed@test.ug',
          business: '',
          message: 'Seeded inquiry',
          status: 'Pending',
          createdAt: fixedTs(),
        });
      });

      const unauth = unauthDb();
      const nonAdmin = nonAdminDb();

      for (const actorDb of [unauth, nonAdmin]) {
        // Inquiries: unauth & non-admin cannot read, update, or delete
        await assertFails(actorDb.collection('inquiries').doc('inq_1').get());
        await assertFails(actorDb.collection('inquiries').get());
        await assertFails(actorDb.collection('inquiries').doc('inq_1').update({ status: 'Reviewed' }));
        await assertFails(actorDb.collection('inquiries').doc('inq_1').delete());

        for (const col of protectedCollections) {
          await assertFails(actorDb.collection(col.name).doc('seeded_1').get());
          await assertFails(actorDb.collection(col.name).get());
          await assertFails(actorDb.collection(col.name).doc('new_1').set(col.sample()));
          await assertFails(actorDb.collection(col.name).doc('seeded_1').update({ updatedAt: serverTs() }));
          await assertFails(actorDb.collection(col.name).doc('seeded_1').delete());
        }

        // Unknown / unlisted collections denied by default catch-all rule
        await assertFails(actorDb.collection('adminSettings').doc('global').get());
        await assertFails(actorDb.collection('adminSettings').doc('global').set({ role: 'admin' }));
      }
    });

    it('denies even the authorized admin from accessing unlisted collections outside the 11 defined schemas', async () => {
      const admin = adminDb();
      await assertFails(admin.collection('auditLogs').doc('log_1').set({ event: 'login' }));
      await assertFails(admin.collection('auditLogs').doc('log_1').get());
    });
  });

  describe('2. Public Inquiry Creation & Admin Inquiry Management', () => {
    it('allows unauthenticated visitors to create a valid 6-field Pending inquiry with serverTimestamp', async () => {
      const unauth = unauthDb();
      await assertSucceeds(
        unauth.collection('inquiries').doc('pub_inq_1').set(validPublicInquiryPayload()),
      );
      await assertSucceeds(
        unauth
          .collection('inquiries')
          .doc('pub_inq_empty_biz')
          .set(validPublicInquiryPayload({ business: '' })),
      );
    });

    it('rejects public inquiry creation with missing fields, extra keys, non-Pending status, forged timestamps, or length violations', async () => {
      const unauth = unauthDb();

      // Missing key
      const missingBusiness = { ...validPublicInquiryPayload() };
      delete (missingBusiness as Record<string, unknown>).business;
      await assertFails(unauth.collection('inquiries').doc('bad_1').set(missingBusiness));

      // Extra unauthorized key
      await assertFails(
        unauth
          .collection('inquiries')
          .doc('bad_2')
          .set(validPublicInquiryPayload({ adminNotes: 'Injected', source: 'hack' })),
      );

      // Wrong initial status
      await assertFails(
        unauth
          .collection('inquiries')
          .doc('bad_3')
          .set(validPublicInquiryPayload({ status: 'Reviewed' })),
      );

      // Client-forged timestamp instead of serverTimestamp / request.time
      await assertFails(
        unauth
          .collection('inquiries')
          .doc('bad_4')
          .set(validPublicInquiryPayload({ createdAt: fixedTs('2020-01-01T00:00:00.000Z') })),
      );

      // Empty required message & oversized name
      await assertFails(
        unauth
          .collection('inquiries')
          .doc('bad_5')
          .set(validPublicInquiryPayload({ message: '' })),
      );
      await assertFails(
        unauth
          .collection('inquiries')
          .doc('bad_6')
          .set(validPublicInquiryPayload({ name: 'A'.repeat(101) })),
      );
      await assertFails(
        unauth
          .collection('inquiries')
          .doc('bad_7')
          .set(validPublicInquiryPayload({ message: 'M'.repeat(3001) })),
      );
    });

    it('allows authorized admin to read, update, and delete inquiries', async () => {
      await unauthDb().collection('inquiries').doc('inq_admin_1').set(validPublicInquiryPayload());
      const admin = adminDb();
      await assertSucceeds(admin.collection('inquiries').doc('inq_admin_1').get());
      await assertSucceeds(
        admin.collection('inquiries').doc('inq_admin_1').update({ status: 'Reviewed' }),
      );
      await assertSucceeds(admin.collection('inquiries').doc('inq_admin_1').delete());
    });
  });

  describe('3. Authorized Admin CRUD & Payload Validation Across Protected Collections', () => {
    it('allows valid admin creates, reads, updates, and deletes for clients, projects, invoices, payments, tasks, and clientActivities', async () => {
      const admin = adminDb();

      // Clients
      const clientRef = admin.collection('clients').doc('client_1');
      await assertSucceeds(clientRef.set(validClientPayload()));
      await assertSucceeds(clientRef.get());
      await assertSucceeds(clientRef.update({ businessName: 'Okello Group', updatedAt: serverTs() }));

      // Projects
      const projectRef = admin.collection('projects').doc('project_1');
      await assertSucceeds(projectRef.set(validProjectPayload()));
      await assertSucceeds(projectRef.update({ status: 'Completed', updatedAt: serverTs() }));

      // Invoices
      const invoiceRef = admin.collection('invoices').doc('invoice_1');
      await assertSucceeds(invoiceRef.set(validInvoicePayload()));
      await assertSucceeds(invoiceRef.update({ status: 'Partially Paid', updatedAt: serverTs() }));

      // Payments
      const paymentRef = admin.collection('payments').doc('payment_1');
      await assertSucceeds(paymentRef.set(validPaymentPayload()));
      await assertSucceeds(paymentRef.update({ amount: 1500000, updatedAt: serverTs() }));

      // Tasks
      const taskRef = admin.collection('tasks').doc('task_1');
      await assertSucceeds(taskRef.set(validTaskPayload()));
      await assertSucceeds(taskRef.update({ status: 'Completed', updatedAt: serverTs() }));

      // Client Activities
      const actRef = admin.collection('clientActivities').doc('act_1');
      await assertSucceeds(actRef.set(validActivityPayload()));
      await assertSucceeds(actRef.update({ description: 'Updated follow-up notes', updatedAt: serverTs() }));

      // Admin deletes succeed
      await assertSucceeds(actRef.delete());
      await assertSucceeds(taskRef.delete());
      await assertSucceeds(paymentRef.delete());
      await assertSucceeds(invoiceRef.delete());
      await assertSucceeds(projectRef.delete());
      await assertSucceeds(clientRef.delete());
    });

    it('rejects malformed payloads on clients, projects, invoices, payments, tasks, and activities even for admin', async () => {
      const admin = adminDb();

      // Client: empty fullName or extra unknown field
      await assertFails(
        admin.collection('clients').doc('bad_c1').set(validClientPayload({ fullName: '' })),
      );
      await assertFails(
        admin.collection('clients').doc('bad_c2').set(validClientPayload({ extraField: true })),
      );

      // Project: invalid status or invalid ISO date format
      await assertFails(
        admin.collection('projects').doc('bad_p1').set(validProjectPayload({ status: 'Archived' })),
      );
      await assertFails(
        admin.collection('projects').doc('bad_p2').set(validProjectPayload({ startDate: '11/01/2026' })),
      );

      // Invoice: empty items list, negative total, invalid status
      await assertFails(
        admin.collection('invoices').doc('bad_i1').set(validInvoicePayload({ items: [] })),
      );
      await assertFails(
        admin.collection('invoices').doc('bad_i2').set(validInvoicePayload({ total: -10 })),
      );
      await assertFails(
        admin.collection('invoices').doc('bad_i3').set(validInvoicePayload({ status: 'Refunded' })),
      );

      // Payment: non-positive amount, invalid method, missing paymentDate
      await assertFails(
        admin.collection('payments').doc('bad_pay1').set(validPaymentPayload({ amount: 0 })),
      );
      await assertFails(
        admin.collection('payments').doc('bad_pay2').set(validPaymentPayload({ amount: -500 })),
      );
      await assertFails(
        admin.collection('payments').doc('bad_pay3').set(validPaymentPayload({ method: 'Credit Card' })),
      );
      await assertFails(
        admin.collection('payments').doc('bad_pay4').set(validPaymentPayload({ paymentDate: '' })),
      );

      // Task: invalid priority / status
      await assertFails(
        admin.collection('tasks').doc('bad_t1').set(validTaskPayload({ priority: 'Critical' })),
      );
      await assertFails(
        admin.collection('tasks').doc('bad_t2').set(validTaskPayload({ status: 'Done' })),
      );

      // Client activity: invalid activityType
      await assertFails(
        admin.collection('clientActivities').doc('bad_a1').set(validActivityPayload({ activityType: 'SMS' })),
      );
    });

    it('enforces Phase 4 server timestamp, package/line-item math, date order, and campaign rules', async () => {
      const admin = adminDb();

      // Services: valid succeeds; forged createdAt or empty packages fails
      await assertSucceeds(admin.collection('services').doc('svc_1').set(validServicePayload()));
      await assertFails(
        admin
          .collection('services')
          .doc('svc_bad_ts')
          .set(validServicePayload({ createdAt: fixedTs() })),
      );
      await assertFails(
        admin.collection('services').doc('svc_bad_pkg').set(validServicePayload({ packages: [] })),
      );

      // Opportunities: valid succeeds; negative value or malformed stageHistory fails
      await assertSucceeds(admin.collection('opportunities').doc('opp_1').set(validOpportunityPayload()));
      await assertFails(
        admin.collection('opportunities').doc('opp_bad_val').set(validOpportunityPayload({ value: -1 })),
      );
      for (const badChangedAt of [
        '',
        '2026-11-01',
        '2026-11-01T10:00:00Z',
        '2026-11-01T10:00:00.000+03:00',
        'not-an-iso-timestamp',
      ]) {
        await assertFails(
          admin.collection('opportunities').doc('opp_bad_hist_ts').set(
            validOpportunityPayload({
              stageHistory: [{ stage: 'Qualified', changedAt: badChangedAt }],
            }),
          ),
        );
      }
      await assertFails(
        admin.collection('opportunities').doc('opp_bad_hist_stage').set(
          validOpportunityPayload({
            stageHistory: [{ stage: 'UnknownStage', changedAt: '2026-11-01T10:00:00.000Z' }],
          }),
        ),
      );
      await assertFails(
        admin.collection('opportunities').doc('opp_bad_hist_key').set(
          validOpportunityPayload({
            stageHistory: [
              { stage: 'Qualified', changedAt: '2026-11-01T10:00:00.000Z', actor: 'admin' },
            ],
          }),
        ),
      );

      // Quotations: broken line item math, >100% discount, total mismatch, or validUntil < issueDate fail
      await assertSucceeds(admin.collection('quotations').doc('qt_1').set(validQuotationPayload()));
      await assertFails(
        admin.collection('quotations').doc('qt_bad_line').set(
          validQuotationPayload({
            items: [
              {
                serviceId: 'service_1',
                packageName: 'Starter Launch',
                description: 'Tampered total',
                quantity: 2,
                unitPrice: 1500000,
                total: 2500000, // should be 3,000,000
              },
            ],
          }),
        ),
      );
      await assertFails(
        admin.collection('quotations').doc('qt_bad_pct').set(
          validQuotationPayload({
            discountType: 'percent',
            discountValue: 110,
            discountAmount: 3000000,
            total: 0,
          }),
        ),
      );
      await assertFails(
        admin.collection('quotations').doc('qt_bad_tot').set(
          validQuotationPayload({
            total: 2500000, // subtotal 3,000,000 - discount 200,000 != 2,500,000
          }),
        ),
      );
      await assertFails(
        admin.collection('quotations').doc('qt_bad_date').set(
          validQuotationPayload({
            issueDate: '2026-11-15',
            validUntil: '2026-11-01',
          }),
        ),
      );

      // Campaigns: valid succeeds; endDate < startDate or bad channel fails
      await assertSucceeds(admin.collection('campaigns').doc('camp_1').set(validCampaignPayload()));
      await assertFails(
        admin.collection('campaigns').doc('camp_bad_dates').set(
          validCampaignPayload({ startDate: '2026-12-01', endDate: '2026-11-01' }),
        ),
      );
      await assertFails(
        admin.collection('campaigns').doc('camp_bad_ch').set(validCampaignPayload({ channel: 'TV Ads' })),
      );
    });

    it('enforces request.time on Phase 4 creates and updates for services, opportunities, quotations, and campaigns', async () => {
      const admin = adminDb();
      const origCreatedAt = fixedTs('2026-11-01T08:00:00.000Z');

      // Create fails if createdAt or updatedAt uses a client-supplied timestamp instead of request.time
      const phase4Collections: Array<{
        name: string;
        sample: (overrides?: Record<string, unknown>) => Record<string, unknown>;
        updatePatch: Record<string, unknown>;
      }> = [
        {
          name: 'services',
          sample: validServicePayload,
          updatePatch: { name: 'Updated Brand Suite' },
        },
        {
          name: 'opportunities',
          sample: validOpportunityPayload,
          updatePatch: { stage: 'Proposal Sent' },
        },
        {
          name: 'quotations',
          sample: validQuotationPayload,
          updatePatch: { notes: 'Updated quotation notes' },
        },
        {
          name: 'campaigns',
          sample: validCampaignPayload,
          updatePatch: { notes: 'Updated campaign notes' },
        },
      ];

      await seedAdminDocs(async (ctx) => {
        const db = ctx.firestore();
        for (const col of phase4Collections) {
          await db
            .collection(col.name)
            .doc(`${col.name}_seeded`)
            .set(col.sample({ createdAt: origCreatedAt, updatedAt: origCreatedAt }));
        }
      });

      for (const col of phase4Collections) {
        await assertFails(
          admin
            .collection(col.name)
            .doc(`${col.name}_bad_created`)
            .set(col.sample({ createdAt: fixedTs() })),
        );
        await assertFails(
          admin
            .collection(col.name)
            .doc(`${col.name}_bad_updated`)
            .set(col.sample({ updatedAt: fixedTs() })),
        );

        // Update rejects client-forged updatedAt, succeeds with serverTs()
        await assertFails(
          admin
            .collection(col.name)
            .doc(`${col.name}_seeded`)
            .update({ ...col.updatePatch, updatedAt: fixedTs() }),
        );
        await assertSucceeds(
          admin
            .collection(col.name)
            .doc(`${col.name}_seeded`)
            .update({ ...col.updatePatch, updatedAt: serverTs() }),
        );
      }
    });
  });

  describe('4. Immutable Relationships, Timestamps & Quotation Conversion Locks', () => {
    it('blocks createdAt mutation and immutable relationship tampering on clients, payments, activities, and opportunities', async () => {
      const admin = adminDb();
      const origCreatedAt = fixedTs('2026-11-01T08:00:00.000Z');
      const forgedCreatedAt = fixedTs('2020-01-01T00:00:00.000Z');

      await seedAdminDocs(async (ctx) => {
        const db = ctx.firestore();
        await db.collection('clients').doc('c_imm').set(
          validClientPayload({ createdAt: origCreatedAt, updatedAt: origCreatedAt }),
        );
        await db.collection('payments').doc('p_imm').set(
          validPaymentPayload({ createdAt: origCreatedAt, updatedAt: origCreatedAt }),
        );
        await db.collection('clientActivities').doc('a_imm').set(
          validActivityPayload({ createdAt: origCreatedAt, updatedAt: origCreatedAt }),
        );
        await db.collection('opportunities').doc('o_imm').set(
          validOpportunityPayload({ createdAt: origCreatedAt, updatedAt: origCreatedAt }),
        );
      });

      // Immutable createdAt on clients
      await assertFails(
        admin.collection('clients').doc('c_imm').update({ createdAt: forgedCreatedAt, updatedAt: serverTs() }),
      );
      // Immutable sourceInquiryId on clients
      await assertFails(
        admin.collection('clients').doc('c_imm').update({ sourceInquiryId: 'forged_inq', updatedAt: serverTs() }),
      );

      // Immutable invoiceId & clientId on payments
      await assertFails(
        admin.collection('payments').doc('p_imm').update({ invoiceId: 'other_inv', updatedAt: serverTs() }),
      );
      await assertFails(
        admin.collection('payments').doc('p_imm').update({ clientId: 'other_client', updatedAt: serverTs() }),
      );

      // Immutable clientId on clientActivities
      await assertFails(
        admin.collection('clientActivities').doc('a_imm').update({ clientId: 'other_client', updatedAt: serverTs() }),
      );

      // Immutable inquiryId on opportunities once set
      await assertFails(
        admin.collection('opportunities').doc('o_imm').update({ inquiryId: 'other_inq', updatedAt: serverTs() }),
      );
      await assertFails(
        admin.collection('opportunities').doc('o_imm').update({ inquiryId: null, updatedAt: serverTs() }),
      );
    });

    it('enforces quotation creation & one-way conversion lock (only Accepted -> inv_qt_<id>, then immutable)', async () => {
      const admin = adminDb();
      const qtId = 'qt_lock_test';

      // Cannot create a quotation already marked converted
      await assertFails(
        admin
          .collection('quotations')
          .doc('qt_preconverted')
          .set(validQuotationPayload({ convertedInvoiceId: 'inv_qt_preconverted' })),
      );

      // Create unconverted Sent quotation
      await assertSucceeds(
        admin.collection('quotations').doc(qtId).set(validQuotationPayload({ status: 'Sent' })),
      );

      // Cannot convert while status is 'Sent'
      await assertFails(
        admin.collection('quotations').doc(qtId).update({
          status: 'Accepted',
          convertedInvoiceId: `inv_qt_${qtId}`,
          updatedAt: serverTs(),
        }),
      );

      // Transition status to Accepted first
      await assertSucceeds(
        admin.collection('quotations').doc(qtId).update({
          status: 'Accepted',
          updatedAt: serverTs(),
        }),
      );

      // Cannot link arbitrary invoice ID
      await assertFails(
        admin.collection('quotations').doc(qtId).update({
          convertedInvoiceId: 'arbitrary_inv_123',
          updatedAt: serverTs(),
        }),
      );

      // Deterministic conversion to inv_qt_<quotationId> succeeds
      await assertSucceeds(
        admin.collection('quotations').doc(qtId).update({
          convertedInvoiceId: `inv_qt_${qtId}`,
          updatedAt: serverTs(),
        }),
      );

      // Once converted, updates and deletes are permanently blocked even for admin
      await assertFails(
        admin.collection('quotations').doc(qtId).update({
          notes: 'Post-conversion edit attempt',
          updatedAt: serverTs(),
        }),
      );
      await assertFails(admin.collection('quotations').doc(qtId).delete());
    });
  });
});
