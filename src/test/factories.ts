import type { ClientActivity } from '../types/activity';
import type {
  AutomationRuleConfig,
  FollowUpItem,
} from '../types/automation';
import type { MarketingCampaign } from '../types/campaign';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';
import type {
  Invoice,
  InvoiceLineItem,
  PaymentRecord,
} from '../types/invoice';
import type { Opportunity } from '../types/opportunity';
import type { Project } from '../types/project';
import type { Quotation, QuotationLineItem } from '../types/quotation';
import type { ServiceItem, ServicePackage } from '../types/service';
import type { TaskItem } from '../types/task';

let idCounter = 0;

function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${idCounter}`;
}

export function resetFactoryIds(): void {
  idCounter = 0;
}

const DEFAULT_CREATED_AT = new Date('2026-11-01T09:00:00.000Z');
const DEFAULT_UPDATED_AT = new Date('2026-11-01T10:00:00.000Z');

export function createMockInquiry(overrides: Partial<Inquiry> = {}): Inquiry {
  const id = overrides.id ?? nextId('inq');
  return {
    id,
    name: 'Grace Namukasa',
    email: 'grace@kampalalabs.co.ug',
    business: 'Kampala Labs Ltd',
    message:
      'We need a custom web portal and CRM workflow quote for Q1 operations.',
    status: 'Pending',
    createdAt: DEFAULT_CREATED_AT,
    ...overrides,
  };
}

export function createMockClient(overrides: Partial<Client> = {}): Client {
  const id = overrides.id ?? nextId('cli');
  return {
    id,
    fullName: 'Grace Namukasa',
    email: 'grace@kampalalabs.co.ug',
    phone: '+256 700 123456',
    businessName: 'Kampala Labs Ltd',
    notes: 'Priority enterprise client.',
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    sourceInquiryId: null,
    ...overrides,
  };
}

export function createMockProject(overrides: Partial<Project> = {}): Project {
  const id = overrides.id ?? nextId('prj');
  return {
    id,
    clientId: 'cli_1',
    projectName: 'Client Operations Portal',
    description: 'End-to-end digital portal implementation.',
    serviceType: 'Web & App Systems',
    status: 'In Progress',
    startDate: '2026-11-02',
    dueDate: '2026-12-15',
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    ...overrides,
  };
}

export function createMockInvoiceLineItem(
  overrides: Partial<InvoiceLineItem> = {},
): InvoiceLineItem {
  const quantity = overrides.quantity ?? 1;
  const unitPrice = overrides.unitPrice ?? 2500000;
  return {
    description: 'Discovery & Architecture Package',
    quantity,
    unitPrice,
    total: overrides.total ?? Math.round(quantity * unitPrice * 100) / 100,
    ...overrides,
  };
}

export function createMockInvoice(overrides: Partial<Invoice> = {}): Invoice {
  const id = overrides.id ?? nextId('inv');
  const items = overrides.items ?? [createMockInvoiceLineItem()];
  const subtotal =
    overrides.subtotal ??
    Math.round(items.reduce((sum, item) => sum + item.total, 0) * 100) / 100;
  return {
    id,
    invoiceNumber: 'ELV-INV-2026-0001',
    clientId: 'cli_1',
    projectId: null,
    currency: 'UGX',
    items,
    subtotal,
    total: overrides.total ?? subtotal,
    status: 'Sent',
    issueDate: '2026-11-05',
    dueDate: '2026-11-20',
    notes: '',
    terms: 'Net 15 days.',
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    ...overrides,
  };
}

export function createMockPayment(
  overrides: Partial<PaymentRecord> = {},
): PaymentRecord {
  const id = overrides.id ?? nextId('pay');
  return {
    id,
    invoiceId: 'inv_1',
    clientId: 'cli_1',
    amount: 1000000,
    currency: 'UGX',
    paymentDate: '2026-11-10',
    method: 'Bank Transfer',
    reference: 'TXN-001',
    notes: '',
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    ...overrides,
  };
}

export function createMockTask(overrides: Partial<TaskItem> = {}): TaskItem {
  const id = overrides.id ?? nextId('tsk');
  return {
    id,
    title: 'Prepare onboarding brief',
    description: 'Send project kick-off checklist to client.',
    clientId: 'cli_1',
    projectId: null,
    priority: 'Medium',
    status: 'To Do',
    startDate: '2026-11-05',
    dueDate: '2026-11-12',
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    ...overrides,
  };
}

export function createMockClientActivity(
  overrides: Partial<ClientActivity> = {},
): ClientActivity {
  const id = overrides.id ?? nextId('act');
  return {
    id,
    clientId: 'cli_1',
    projectId: null,
    activityType: 'Meeting',
    description: 'Completed discovery scoping call.',
    activityDate: '2026-11-08',
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    ...overrides,
  };
}

export function createMockFollowUp(
  overrides: Partial<FollowUpItem> = {},
): FollowUpItem {
  const id = overrides.id ?? nextId('fu');
  return {
    id,
    title: 'Follow up with Grace Namukasa',
    notes: 'Confirm proposal timeline.',
    clientId: null,
    projectId: null,
    inquiryId: 'inq_1',
    invoiceId: null,
    sourceKind: 'inquiry',
    dedupeKey: 'inquiry:inq_1',
    priority: 'High',
    status: 'To Do',
    dueDate: '2026-11-15',
    dueTime: '09:00',
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    ...overrides,
  };
}

export function createMockServicePackage(
  overrides: Partial<ServicePackage> = {},
): ServicePackage {
  const id = overrides.id ?? nextId('pkg');
  return {
    id,
    name: 'Growth Tier',
    priceUgx: 3500000,
    deliveryTimeline: '3 weeks',
    features: ['Custom UI', 'Firebase Integration', 'Analytics Setup'],
    isActive: true,
    ...overrides,
  };
}

export function createMockService(
  overrides: Partial<ServiceItem> = {},
): ServiceItem {
  const id = overrides.id ?? nextId('svc');
  return {
    id,
    name: 'Web & App Systems',
    category: 'Web & App Systems',
    description: 'Custom web applications and internal tools.',
    isActive: true,
    packages: [createMockServicePackage()],
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    ...overrides,
  };
}

export function createMockOpportunity(
  overrides: Partial<Opportunity> = {},
): Opportunity {
  const id = overrides.id ?? nextId('opp');
  return {
    id,
    title: 'Kampala Labs — Web Portal',
    inquiryId: null,
    clientId: 'cli_1',
    serviceId: 'svc_1',
    stage: 'Qualified',
    value: 5000000,
    currency: 'UGX',
    expectedCloseDate: '2026-12-10',
    priority: 'High',
    sourceChannel: 'Website',
    campaignId: null,
    notes: '',
    lostReason: '',
    stageHistory: [
      {
        stage: overrides.stage ?? 'Qualified',
        changedAt: '2026-11-01T09:00:00.000Z',
      },
    ],
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    ...overrides,
  };
}

export function createMockQuotationLineItem(
  overrides: Partial<QuotationLineItem> = {},
): QuotationLineItem {
  const quantity = overrides.quantity ?? 1;
  const unitPrice = overrides.unitPrice ?? 3500000;
  return {
    serviceId: 'svc_1',
    packageName: 'Growth Tier',
    description: 'Web & App Systems implementation',
    quantity,
    unitPrice,
    total: overrides.total ?? Math.round(quantity * unitPrice * 100) / 100,
    ...overrides,
  };
}

export function createMockQuotation(
  overrides: Partial<Quotation> = {},
): Quotation {
  const id = overrides.id ?? nextId('qt');
  const items = overrides.items ?? [createMockQuotationLineItem()];
  const subtotal =
    overrides.subtotal ??
    Math.round(items.reduce((sum, item) => sum + item.total, 0) * 100) / 100;
  const discountAmount = overrides.discountAmount ?? 0;
  return {
    id,
    quotationNumber: 'ELV-QT-2026-0001',
    clientId: 'cli_1',
    opportunityId: null,
    currency: 'UGX',
    items,
    subtotal,
    discountType: 'fixed',
    discountValue: discountAmount,
    discountAmount,
    total: overrides.total ?? Math.max(0, subtotal - discountAmount),
    status: 'Draft',
    issueDate: '2026-11-05',
    validUntil: '2026-11-25',
    terms: '50% deposit upon acceptance.',
    notes: '',
    convertedInvoiceId: null,
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    ...overrides,
  };
}

export function createMockCampaign(
  overrides: Partial<MarketingCampaign> = {},
): MarketingCampaign {
  const id = overrides.id ?? nextId('cmp');
  return {
    id,
    name: 'Q4 Digital Launch',
    channel: 'Google Search',
    status: 'Active',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    budgetUgx: 1500000,
    attributedInquiryIds: [],
    notes: '',
    createdAt: DEFAULT_CREATED_AT,
    updatedAt: DEFAULT_UPDATED_AT,
    ...overrides,
  };
}

export function createMockAutomationConfig(
  overrides: Partial<AutomationRuleConfig> = {},
): AutomationRuleConfig {
  return {
    autoCreateInquiryFollowUp: true,
    autoLogClientActivities: true,
    inquiryResponseSlaHours: 24,
    highPriorityScoreThreshold: 70,
    defaultFollowUpTime: '09:00',
    ...overrides,
  };
}
