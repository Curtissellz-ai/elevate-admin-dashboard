import {
  addDoc,
  collection,
  doc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  AUTHORIZED_ADMIN_UID,
  db,
  INVOICES_COLLECTION,
  PAYMENTS_COLLECTION,
} from '../lib/firebase';
import {
  INVOICE_STATUSES,
  PAYMENT_METHODS,
  type Invoice,
  type InvoiceInput,
  type InvoiceLineItem,
  type InvoiceStatus,
  type PaymentInput,
  type PaymentMethod,
  type PaymentRecord,
} from '../types/invoice';
import { formatCurrency, isIsoDateBeforeToday } from '../utils/formatters';
import { formatFirestoreError, parseCreatedAt } from './inquiries';
import { isValidIsoDateString, normalizeIsoDateField } from './projects';

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

export function normalizeInvoiceStatus(raw: unknown): InvoiceStatus {
  if (typeof raw !== 'string') return 'Draft';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'sent') return 'Sent';
  if (normalized === 'partially paid' || normalized === 'partially_paid' || normalized === 'partially-paid') {
    return 'Partially Paid';
  }
  if (normalized === 'paid') return 'Paid';
  if (normalized === 'overdue') return 'Overdue';
  if (normalized === 'cancelled' || normalized === 'canceled') return 'Cancelled';
  return 'Draft';
}

export function normalizePaymentMethod(raw: unknown): PaymentMethod {
  if (typeof raw !== 'string') return 'Bank Transfer';
  const found = PAYMENT_METHODS.find(
    (m) => m.toLowerCase() === raw.trim().toLowerCase(),
  );
  return found ?? 'Other';
}

export function calculateLineItemTotal(quantity: number, unitPrice: number): number {
  const q = Number.isFinite(quantity) ? Math.max(0, quantity) : 0;
  const p = Number.isFinite(unitPrice) ? Math.max(0, unitPrice) : 0;
  return Math.round(q * p * 100) / 100;
}

export function calculateInvoiceTotals(items: InvoiceLineItem[]): {
  subtotal: number;
  total: number;
} {
  const subtotal = items.reduce((sum, item) => {
    const lineTotal = calculateLineItemTotal(item.quantity, item.unitPrice);
    return sum + lineTotal;
  }, 0);
  const rounded = Math.round(subtotal * 100) / 100;
  return { subtotal: rounded, total: rounded };
}

export function generateNextInvoiceNumber(
  existingInvoices: Invoice[],
  now = new Date(),
): string {
  const year = now.getFullYear();
  const prefix = `ELV-${year}-`;
  const existingSet = new Set(
    existingInvoices.map((inv) => inv.invoiceNumber.trim().toUpperCase()),
  );

  let maxSeq = 0;
  for (const inv of existingInvoices) {
    const match = new RegExp(`^ELV-${year}-(\\d+)$`, 'i').exec(
      inv.invoiceNumber.trim(),
    );
    if (match) {
      const seq = Number(match[1]);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  let candidateSeq = maxSeq + 1;
  let candidate = `${prefix}${String(candidateSeq).padStart(4, '0')}`;
  while (existingSet.has(candidate.toUpperCase())) {
    candidateSeq += 1;
    candidate = `${prefix}${String(candidateSeq).padStart(4, '0')}`;
  }
  return candidate;
}

export function validateInvoiceInput(
  input: InvoiceInput,
  existingInvoices: Invoice[] = [],
  editingInvoiceId?: string,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const invoiceNumber = input.invoiceNumber.trim();
  const clientId = input.clientId.trim();
  const currency = input.currency.trim().toUpperCase();
  const issueDate = input.issueDate.trim();
  const dueDate = input.dueDate.trim();

  if (!invoiceNumber) {
    errors.invoiceNumber = 'Invoice number is required.';
  } else if (invoiceNumber.length > 50) {
    errors.invoiceNumber = 'Invoice number must be 50 characters or fewer.';
  } else {
    const duplicate = existingInvoices.some(
      (inv) =>
        inv.id !== editingInvoiceId &&
        inv.invoiceNumber.trim().toLowerCase() === invoiceNumber.toLowerCase(),
    );
    if (duplicate) {
      errors.invoiceNumber = 'This invoice number is already in use.';
    }
  }

  if (!clientId) {
    errors.clientId = 'Please assign this invoice to an existing client.';
  }

  if (!currency || currency.length > 10) {
    errors.currency = 'Enter a valid currency code (e.g. UGX).';
  }

  if (!INVOICE_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid invoice status.';
  }

  if (!issueDate || !isValidIsoDateString(issueDate)) {
    errors.issueDate = 'Issue date must use YYYY-MM-DD format.';
  }

  if (dueDate && !isValidIsoDateString(dueDate)) {
    errors.dueDate = 'Due date must use YYYY-MM-DD format.';
  } else if (
    issueDate &&
    dueDate &&
    isValidIsoDateString(issueDate) &&
    dueDate < issueDate
  ) {
    errors.dueDate = 'Due date cannot be earlier than the issue date.';
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    errors.items = 'Add at least one line item to the invoice.';
  } else {
    const invalidItem = input.items.some(
      (item) =>
        !item.description.trim() ||
        item.description.trim().length > 300 ||
        !Number.isFinite(item.quantity) ||
        item.quantity <= 0 ||
        !Number.isFinite(item.unitPrice) ||
        item.unitPrice < 0,
    );
    if (invalidItem) {
      errors.items =
        'Every line item needs a description, quantity greater than 0, and non-negative unit price.';
    }
  }

  if (input.notes.trim().length > 2000) {
    errors.notes = 'Notes must be 2,000 characters or fewer.';
  }
  if (input.terms.trim().length > 2000) {
    errors.terms = 'Terms must be 2,000 characters or fewer.';
  }

  return errors;
}

export function validatePaymentInput(
  input: PaymentInput,
  invoice: Invoice,
  existingPayments: PaymentRecord[],
  options?: {
    editingPaymentId?: string;
    allowCorrectionOverride?: boolean;
  },
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.invoiceId.trim()) {
    errors.invoiceId = 'Invoice reference is required.';
  }

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    errors.amount = 'Payment amount must be greater than 0.';
  } else {
    const otherPaymentsTotal = existingPayments
      .filter(
        (p) => p.invoiceId === invoice.id && p.id !== options?.editingPaymentId,
      )
      .reduce((sum, p) => sum + p.amount, 0);

    const remainingBalance = Math.max(
      0,
      Math.round((invoice.total - otherPaymentsTotal) * 100) / 100,
    );

    const isExplicitCorrection =
      Boolean(options?.editingPaymentId) && Boolean(options?.allowCorrectionOverride);

    if (input.amount > remainingBalance && !isExplicitCorrection) {
      errors.amount = options?.editingPaymentId
        ? `Payment exceeds the remaining invoice balance (${formatCurrency(remainingBalance, invoice.currency)}). Enable explicit balance correction if adjusting historical records.`
        : `Payment amount cannot exceed the remaining balance of ${formatCurrency(remainingBalance, invoice.currency)}.`;
    }
  }

  if (!input.paymentDate.trim() || !isValidIsoDateString(input.paymentDate.trim())) {
    errors.paymentDate = 'Payment date must use YYYY-MM-DD format.';
  }

  if (!PAYMENT_METHODS.includes(input.method)) {
    errors.method = 'Select a valid payment method.';
  }

  if (input.reference.trim().length > 120) {
    errors.reference = 'Reference must be 120 characters or fewer.';
  }

  if (input.notes.trim().length > 1000) {
    errors.notes = 'Notes must be 1,000 characters or fewer.';
  }

  return errors;
}

export function buildPaidByInvoiceMap(
  payments: PaymentRecord[],
): Map<string, number> {
  const paidByInvoice = new Map<string, number>();
  for (const p of payments) {
    if (!p.invoiceId) continue;
    paidByInvoice.set(
      p.invoiceId,
      (paidByInvoice.get(p.invoiceId) ?? 0) + p.amount,
    );
  }
  for (const [invoiceId, total] of paidByInvoice.entries()) {
    paidByInvoice.set(invoiceId, Math.round(total * 100) / 100);
  }
  return paidByInvoice;
}

export function computeOutstandingBalanceFromPaid(
  invoice: Invoice,
  paidAmount: number,
): number {
  if (invoice.status === 'Cancelled') return 0;
  return Math.max(0, Math.round((invoice.total - paidAmount) * 100) / 100);
}

export function isInvoiceOverdueFromPaid(
  invoice: Invoice,
  paidAmount: number,
  now = new Date(),
): boolean {
  if (
    invoice.status === 'Paid' ||
    invoice.status === 'Cancelled' ||
    invoice.status === 'Draft'
  ) {
    return false;
  }
  const outstanding = computeOutstandingBalanceFromPaid(invoice, paidAmount);
  if (outstanding <= 0) return false;
  if (invoice.status === 'Overdue') return true;
  return Boolean(invoice.dueDate) && isIsoDateBeforeToday(invoice.dueDate, now);
}

export function computeInvoicePaidAmount(
  invoiceId: string,
  payments: PaymentRecord[],
): number {
  let total = 0;
  for (const p of payments) {
    if (p.invoiceId === invoiceId) {
      total += p.amount;
    }
  }
  return Math.round(total * 100) / 100;
}

export function computeOutstandingBalance(
  invoice: Invoice,
  payments: PaymentRecord[],
): number {
  if (invoice.status === 'Cancelled') return 0;
  const paid = computeInvoicePaidAmount(invoice.id, payments);
  return computeOutstandingBalanceFromPaid(invoice, paid);
}

export function isInvoiceOverdue(
  invoice: Invoice,
  payments: PaymentRecord[],
  now = new Date(),
): boolean {
  if (
    invoice.status === 'Paid' ||
    invoice.status === 'Cancelled' ||
    invoice.status === 'Draft'
  ) {
    return false;
  }
  const paid = computeInvoicePaidAmount(invoice.id, payments);
  return isInvoiceOverdueFromPaid(invoice, paid, now);
}

function mapInvoiceDoc(id: string, data: Record<string, unknown>): Invoice {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: InvoiceLineItem[] = rawItems.map((entry) => {
    const item = (entry ?? {}) as Record<string, unknown>;
    const quantity = typeof item.quantity === 'number' ? item.quantity : 1;
    const unitPrice = typeof item.unitPrice === 'number' ? item.unitPrice : 0;
    const total =
      typeof item.total === 'number'
        ? item.total
        : calculateLineItemTotal(quantity, unitPrice);
    return {
      description: typeof item.description === 'string' ? item.description : '',
      quantity,
      unitPrice,
      total,
    };
  });

  const computed = calculateInvoiceTotals(items);

  return {
    id,
    invoiceNumber:
      typeof data.invoiceNumber === 'string' && data.invoiceNumber.trim()
        ? data.invoiceNumber.trim()
        : id,
    clientId: typeof data.clientId === 'string' ? data.clientId.trim() : '',
    projectId:
      typeof data.projectId === 'string' && data.projectId.trim()
        ? data.projectId.trim()
        : null,
    currency:
      typeof data.currency === 'string' && data.currency.trim()
        ? data.currency.trim().toUpperCase()
        : 'UGX',
    items,
    subtotal: typeof data.subtotal === 'number' ? data.subtotal : computed.subtotal,
    total: typeof data.total === 'number' ? data.total : computed.total,
    status: normalizeInvoiceStatus(data.status),
    issueDate:
      typeof data.issueDate === 'string' ? normalizeIsoDateField(data.issueDate) : '',
    dueDate:
      typeof data.dueDate === 'string' ? normalizeIsoDateField(data.dueDate) : '',
    notes: typeof data.notes === 'string' ? data.notes : '',
    terms: typeof data.terms === 'string' ? data.terms : '',
    createdAt: parseCreatedAt(data.createdAt),
    updatedAt: parseCreatedAt(data.updatedAt),
  };
}

function mapPaymentDoc(id: string, data: Record<string, unknown>): PaymentRecord {
  return {
    id,
    invoiceId: typeof data.invoiceId === 'string' ? data.invoiceId.trim() : '',
    clientId: typeof data.clientId === 'string' ? data.clientId.trim() : '',
    amount: typeof data.amount === 'number' ? data.amount : 0,
    currency:
      typeof data.currency === 'string' && data.currency.trim()
        ? data.currency.trim().toUpperCase()
        : 'UGX',
    paymentDate:
      typeof data.paymentDate === 'string'
        ? normalizeIsoDateField(data.paymentDate)
        : '',
    method: normalizePaymentMethod(data.method),
    reference: typeof data.reference === 'string' ? data.reference.trim() : '',
    notes: typeof data.notes === 'string' ? data.notes : '',
    createdAt: parseCreatedAt(data.createdAt),
    updatedAt: parseCreatedAt(data.updatedAt),
  };
}

function sortInvoicesDesc(items: Invoice[]): Invoice[] {
  return [...items].sort((a, b) => {
    if (a.issueDate && b.issueDate && a.issueDate !== b.issueDate) {
      return b.issueDate.localeCompare(a.issueDate);
    }
    const timeA = (a.createdAt ?? a.updatedAt)?.getTime() ?? 0;
    const timeB = (b.createdAt ?? b.updatedAt)?.getTime() ?? 0;
    return timeB - timeA;
  });
}

function sortPaymentsDesc(items: PaymentRecord[]): PaymentRecord[] {
  return [...items].sort((a, b) => {
    if (a.paymentDate && b.paymentDate && a.paymentDate !== b.paymentDate) {
      return b.paymentDate.localeCompare(a.paymentDate);
    }
    const timeA = (a.createdAt ?? a.updatedAt)?.getTime() ?? 0;
    const timeB = (b.createdAt ?? b.updatedAt)?.getTime() ?? 0;
    return timeB - timeA;
  });
}

export async function fetchInvoices(forceServer = false): Promise<Invoice[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, INVOICES_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);
  return sortInvoicesDesc(
    snapshot.docs.map((d) =>
      mapInvoiceDoc(d.id, d.data() as Record<string, unknown>),
    ),
  );
}

export function subscribeToInvoices(
  onData: (invoices: Invoice[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, INVOICES_COLLECTION);
  return onSnapshot(
    ref,
    (snapshot) => {
      onData(
        sortInvoicesDesc(
          snapshot.docs.map((d) =>
            mapInvoiceDoc(d.id, d.data() as Record<string, unknown>),
          ),
        ),
      );
    },
    (error) => onError(formatFirestoreError(error)),
  );
}

export async function fetchPayments(forceServer = false): Promise<PaymentRecord[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, PAYMENTS_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);
  return sortPaymentsDesc(
    snapshot.docs.map((d) =>
      mapPaymentDoc(d.id, d.data() as Record<string, unknown>),
    ),
  );
}

export function subscribeToPayments(
  onData: (payments: PaymentRecord[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, PAYMENTS_COLLECTION);
  return onSnapshot(
    ref,
    (snapshot) => {
      onData(
        sortPaymentsDesc(
          snapshot.docs.map((d) =>
            mapPaymentDoc(d.id, d.data() as Record<string, unknown>),
          ),
        ),
      );
    },
    (error) => onError(formatFirestoreError(error)),
  );
}

function sanitizeLineItems(items: InvoiceLineItem[]): InvoiceLineItem[] {
  return items.map((item) => {
    const quantity = Math.round(item.quantity * 100) / 100;
    const unitPrice = Math.round(item.unitPrice * 100) / 100;
    return {
      description: item.description.trim(),
      quantity,
      unitPrice,
      total: calculateLineItemTotal(quantity, unitPrice),
    };
  });
}

export async function createInvoice(
  input: InvoiceInput,
  existingInvoices: Invoice[],
): Promise<string> {
  assertAuthorizedAdmin();
  const errors = validateInvoiceInput(input, existingInvoices);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const sanitizedItems = sanitizeLineItems(input.items);
  const totals = calculateInvoiceTotals(sanitizedItems);

  const ref = collection(db, INVOICES_COLLECTION);
  const docRef = await addDoc(ref, {
    invoiceNumber: input.invoiceNumber.trim(),
    clientId: input.clientId.trim(),
    projectId: input.projectId?.trim() || null,
    currency: (input.currency.trim() || 'UGX').toUpperCase(),
    items: sanitizedItems,
    subtotal: totals.subtotal,
    total: totals.total,
    status: input.status,
    issueDate: normalizeIsoDateField(input.issueDate),
    dueDate: normalizeIsoDateField(input.dueDate),
    notes: input.notes.trim(),
    terms: input.terms.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateInvoice(
  invoiceId: string,
  input: InvoiceInput,
  existingInvoices: Invoice[],
): Promise<void> {
  assertAuthorizedAdmin();
  const errors = validateInvoiceInput(input, existingInvoices, invoiceId);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const sanitizedItems = sanitizeLineItems(input.items);
  const totals = calculateInvoiceTotals(sanitizedItems);

  const docRef = doc(db, INVOICES_COLLECTION, invoiceId);
  await updateDoc(docRef, {
    invoiceNumber: input.invoiceNumber.trim(),
    clientId: input.clientId.trim(),
    projectId: input.projectId?.trim() || null,
    currency: (input.currency.trim() || 'UGX').toUpperCase(),
    items: sanitizedItems,
    subtotal: totals.subtotal,
    total: totals.total,
    status: input.status,
    issueDate: normalizeIsoDateField(input.issueDate),
    dueDate: normalizeIsoDateField(input.dueDate),
    notes: input.notes.trim(),
    terms: input.terms.trim(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateInvoiceStatus(
  invoiceId: string,
  status: InvoiceStatus,
): Promise<void> {
  assertAuthorizedAdmin();
  if (!INVOICE_STATUSES.includes(status)) {
    throw new Error('Select a valid invoice status.');
  }
  const docRef = doc(db, INVOICES_COLLECTION, invoiceId);
  await updateDoc(docRef, {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteInvoiceRecord(invoiceId: string): Promise<void> {
  assertAuthorizedAdmin();
  const paymentsQuery = query(
    collection(db, PAYMENTS_COLLECTION),
    where('invoiceId', '==', invoiceId),
  );
  const linkedPayments = await getDocs(paymentsQuery);

  const batch = writeBatch(db);
  linkedPayments.docs.forEach((pDoc) => {
    batch.delete(pDoc.ref);
  });
  batch.delete(doc(db, INVOICES_COLLECTION, invoiceId));
  await batch.commit();
}

const inFlightPaymentInvoiceLocks = new Set<string>();

function generatePaymentDocId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `pay_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  }
  return `pay_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function computeSyncedInvoiceStatus(
  currentStatus: InvoiceStatus,
  invoiceTotal: number,
  totalPaidForInvoice: number,
): InvoiceStatus {
  if (currentStatus === 'Cancelled') return 'Cancelled';
  if (totalPaidForInvoice >= invoiceTotal && invoiceTotal > 0) {
    return 'Paid';
  }
  if (totalPaidForInvoice > 0) {
    return 'Partially Paid';
  }
  if (currentStatus === 'Paid' || currentStatus === 'Partially Paid') {
    return 'Sent';
  }
  return currentStatus;
}

async function collectInvoicePaymentIds(
  invoiceId: string,
  existingPayments: PaymentRecord[],
  excludePaymentId?: string,
): Promise<string[]> {
  const ids = new Set<string>();
  for (const p of existingPayments) {
    if (p.invoiceId === invoiceId && p.id && p.id !== excludePaymentId) {
      ids.add(p.id);
    }
  }
  const linkedSnap = await getDocs(
    query(collection(db, PAYMENTS_COLLECTION), where('invoiceId', '==', invoiceId)),
  );
  for (const d of linkedSnap.docs) {
    if (d.id !== excludePaymentId) {
      ids.add(d.id);
    }
  }
  return Array.from(ids);
}

async function withInvoicePaymentLock<T>(
  invoiceId: string,
  operation: () => Promise<T>,
): Promise<T> {
  const lockKey = invoiceId.trim();
  if (lockKey && inFlightPaymentInvoiceLocks.has(lockKey)) {
    throw new Error(
      'A payment update for this invoice is already in progress. Please wait a moment and try again.',
    );
  }
  if (lockKey) {
    inFlightPaymentInvoiceLocks.add(lockKey);
  }

  const runGuarded = async (): Promise<T> => {
    const locksApi =
      typeof navigator !== 'undefined' &&
      navigator.locks &&
      typeof navigator.locks.request === 'function'
        ? navigator.locks
        : null;

    if (!lockKey || !locksApi) {
      return operation();
    }

    return locksApi.request(
      `elevate_payment_${lockKey}`,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) {
          throw new Error(
            'A payment update for this invoice is already in progress in another tab. Please wait a moment and try again.',
          );
        }
        return operation();
      },
    );
  };

  try {
    return await runGuarded();
  } finally {
    if (lockKey) {
      inFlightPaymentInvoiceLocks.delete(lockKey);
    }
  }
}

export async function createPaymentRecord(
  input: PaymentInput,
  invoice: Invoice,
  existingPayments: PaymentRecord[],
): Promise<string> {
  assertAuthorizedAdmin();
  if (invoice.status === 'Cancelled') {
    throw new Error('Cannot record payments for a cancelled invoice.');
  }
  const errors = validatePaymentInput(input, invoice, existingPayments);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  return withInvoicePaymentLock(invoice.id, async () => {
    const amount = Math.round(input.amount * 100) / 100;
    const newPaymentId = generatePaymentDocId();
    const invoiceRef = doc(db, INVOICES_COLLECTION, invoice.id);
    const newPaymentRef = doc(db, PAYMENTS_COLLECTION, newPaymentId);

    await runTransaction(db, async (tx) => {
      const otherPaymentIds = await collectInvoicePaymentIds(invoice.id, existingPayments);
      const invoiceSnap = await tx.get(invoiceRef);
      if (!invoiceSnap.exists()) {
        throw new Error('Invoice record could not be found.');
      }
      const authoritativeInvoice = mapInvoiceDoc(
        invoiceSnap.id,
        invoiceSnap.data() as Record<string, unknown>,
      );
      if (authoritativeInvoice.status === 'Cancelled') {
        throw new Error('Cannot record payments for a cancelled invoice.');
      }

      const otherPaymentSnaps = await Promise.all(
        otherPaymentIds.map((id) => tx.get(doc(db, PAYMENTS_COLLECTION, id))),
      );
      let otherPaymentsTotal = 0;
      for (const snap of otherPaymentSnaps) {
        if (!snap.exists()) continue;
        const pData = snap.data() as Record<string, unknown>;
        if (typeof pData.invoiceId === 'string' && pData.invoiceId.trim() === invoice.id) {
          otherPaymentsTotal += typeof pData.amount === 'number' ? pData.amount : 0;
        }
      }
      otherPaymentsTotal = Math.round(otherPaymentsTotal * 100) / 100;

      const remainingBalance = Math.max(
        0,
        Math.round((authoritativeInvoice.total - otherPaymentsTotal) * 100) / 100,
      );
      if (amount > remainingBalance) {
        throw new Error(
          `Payment amount cannot exceed the remaining balance of ${formatCurrency(remainingBalance, authoritativeInvoice.currency)}.`,
        );
      }

      const newTotalPaid = Math.round((otherPaymentsTotal + amount) * 100) / 100;
      const nextStatus = computeSyncedInvoiceStatus(
        authoritativeInvoice.status,
        authoritativeInvoice.total,
        newTotalPaid,
      );

      tx.set(newPaymentRef, {
        invoiceId: authoritativeInvoice.id,
        clientId: authoritativeInvoice.clientId,
        amount,
        currency: authoritativeInvoice.currency || 'UGX',
        paymentDate: normalizeIsoDateField(input.paymentDate),
        method: input.method,
        reference: input.reference.trim(),
        notes: input.notes.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(invoiceRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    });

    return newPaymentId;
  });
}

export async function updatePaymentRecord(
  paymentId: string,
  input: PaymentInput,
  invoice: Invoice,
  existingPayments: PaymentRecord[],
  allowCorrectionOverride = false,
): Promise<void> {
  assertAuthorizedAdmin();
  if (invoice.status === 'Cancelled') {
    throw new Error('Cannot edit payments for a cancelled invoice.');
  }
  const errors = validatePaymentInput(input, invoice, existingPayments, {
    editingPaymentId: paymentId,
    allowCorrectionOverride,
  });
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  return withInvoicePaymentLock(invoice.id, async () => {
    const amount = Math.round(input.amount * 100) / 100;
    const invoiceRef = doc(db, INVOICES_COLLECTION, invoice.id);
    const paymentRef = doc(db, PAYMENTS_COLLECTION, paymentId);

    await runTransaction(db, async (tx) => {
      const otherPaymentIds = await collectInvoicePaymentIds(
        invoice.id,
        existingPayments,
        paymentId,
      );
      const [invoiceSnap, targetPaymentSnap] = await Promise.all([
        tx.get(invoiceRef),
        tx.get(paymentRef),
      ]);
      if (!invoiceSnap.exists()) {
        throw new Error('Invoice record could not be found.');
      }
      if (!targetPaymentSnap.exists()) {
        throw new Error('Payment record could not be found.');
      }
      const authoritativeInvoice = mapInvoiceDoc(
        invoiceSnap.id,
        invoiceSnap.data() as Record<string, unknown>,
      );
      if (authoritativeInvoice.status === 'Cancelled') {
        throw new Error('Cannot edit payments for a cancelled invoice.');
      }

      const otherPaymentSnaps = await Promise.all(
        otherPaymentIds.map((id) => tx.get(doc(db, PAYMENTS_COLLECTION, id))),
      );
      let otherPaymentsTotal = 0;
      for (const snap of otherPaymentSnaps) {
        if (!snap.exists()) continue;
        const pData = snap.data() as Record<string, unknown>;
        if (typeof pData.invoiceId === 'string' && pData.invoiceId.trim() === invoice.id) {
          otherPaymentsTotal += typeof pData.amount === 'number' ? pData.amount : 0;
        }
      }
      otherPaymentsTotal = Math.round(otherPaymentsTotal * 100) / 100;

      const remainingBalance = Math.max(
        0,
        Math.round((authoritativeInvoice.total - otherPaymentsTotal) * 100) / 100,
      );
      if (amount > remainingBalance && !allowCorrectionOverride) {
        throw new Error(
          `Payment exceeds the remaining invoice balance (${formatCurrency(remainingBalance, authoritativeInvoice.currency)}). Enable explicit balance correction if adjusting historical records.`,
        );
      }

      const newTotalPaid = Math.round((otherPaymentsTotal + amount) * 100) / 100;
      const nextStatus = computeSyncedInvoiceStatus(
        authoritativeInvoice.status,
        authoritativeInvoice.total,
        newTotalPaid,
      );

      tx.update(paymentRef, {
        amount,
        paymentDate: normalizeIsoDateField(input.paymentDate),
        method: input.method,
        reference: input.reference.trim(),
        notes: input.notes.trim(),
        updatedAt: serverTimestamp(),
      });

      tx.update(invoiceRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    });
  });
}

export async function deletePaymentRecord(
  paymentId: string,
  invoice: Invoice | null,
  existingPayments: PaymentRecord[],
): Promise<void> {
  assertAuthorizedAdmin();
  const lockId = invoice?.id || `payment:${paymentId}`;

  return withInvoicePaymentLock(lockId, async () => {
    const paymentRef = doc(db, PAYMENTS_COLLECTION, paymentId);
    const targetInvoiceId = invoice?.id?.trim() || '';

    await runTransaction(db, async (tx) => {
      const targetPaymentSnap = await tx.get(paymentRef);
      if (!targetPaymentSnap.exists()) {
        throw new Error('Payment record could not be found.');
      }

      const resolvedInvoiceId =
        targetInvoiceId ||
        (typeof (targetPaymentSnap.data() as Record<string, unknown>).invoiceId === 'string'
          ? String((targetPaymentSnap.data() as Record<string, unknown>).invoiceId).trim()
          : '');

      if (resolvedInvoiceId) {
        const otherPaymentIds = await collectInvoicePaymentIds(
          resolvedInvoiceId,
          existingPayments,
          paymentId,
        );
        const invoiceRef = doc(db, INVOICES_COLLECTION, resolvedInvoiceId);
        const [invoiceSnap, ...otherPaymentSnaps] = await Promise.all([
          tx.get(invoiceRef),
          ...otherPaymentIds.map((id) => tx.get(doc(db, PAYMENTS_COLLECTION, id))),
        ]);

        let remainingTotal = 0;
        for (const snap of otherPaymentSnaps) {
          if (!snap.exists()) continue;
          const pData = snap.data() as Record<string, unknown>;
          if (
            typeof pData.invoiceId === 'string' &&
            pData.invoiceId.trim() === resolvedInvoiceId
          ) {
            remainingTotal += typeof pData.amount === 'number' ? pData.amount : 0;
          }
        }
        remainingTotal = Math.round(remainingTotal * 100) / 100;

        tx.delete(paymentRef);

        if (invoiceSnap.exists()) {
          const authoritativeInvoice = mapInvoiceDoc(
            invoiceSnap.id,
            invoiceSnap.data() as Record<string, unknown>,
          );
          const nextStatus = computeSyncedInvoiceStatus(
            authoritativeInvoice.status,
            authoritativeInvoice.total,
            remainingTotal,
          );
          tx.update(invoiceRef, {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        tx.delete(paymentRef);
      }
    });
  });
}
