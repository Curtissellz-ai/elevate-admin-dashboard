import {
  addDoc,
  collection,
  doc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  AUTHORIZED_ADMIN_UID,
  db,
  INVOICES_COLLECTION,
  QUOTATIONS_COLLECTION,
} from '../lib/firebase';
import type { Invoice, InvoiceLineItem } from '../types/invoice';
import {
  QUOTATION_STATUSES,
  type DiscountType,
  type Quotation,
  type QuotationInput,
  type QuotationLineItem,
  type QuotationStatus,
} from '../types/quotation';
import { formatCurrency, getTodayIsoDate } from '../utils/formatters';
import { formatFirestoreError, parseCreatedAt } from './inquiries';
import {
  calculateInvoiceTotals,
  calculateLineItemTotal,
  generateNextInvoiceNumber,
} from './invoices';
import { isValidIsoDateString, normalizeIsoDateField } from './projects';

export const CONVERTED_QUOTATION_LOCKED_ERROR =
  'Converted to Invoice: this quotation is permanently locked and cannot be edited, deleted, or changed in status.';

export function isQuotationConverted(
  quotation: Pick<Quotation, 'convertedInvoiceId'> | null | undefined,
): boolean {
  return Boolean(
    typeof quotation?.convertedInvoiceId === 'string' &&
      quotation.convertedInvoiceId.trim(),
  );
}

export function assertQuotationNotConverted(
  quotation: Pick<Quotation, 'convertedInvoiceId'> | null | undefined,
): void {
  if (isQuotationConverted(quotation)) {
    throw new Error(CONVERTED_QUOTATION_LOCKED_ERROR);
  }
}

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

export function normalizeQuotationStatus(raw: unknown): QuotationStatus {
  if (typeof raw !== 'string') return 'Draft';
  const normalized = raw.trim().toLowerCase();
  const found = QUOTATION_STATUSES.find((s) => s.toLowerCase() === normalized);
  return found ?? 'Draft';
}

export function normalizeDiscountType(raw: unknown): DiscountType {
  return raw === 'percent' ? 'percent' : 'fixed';
}

export function calculateQuotationLineTotal(
  quantity: number,
  unitPrice: number,
): number {
  return calculateLineItemTotal(quantity, unitPrice);
}

export function calculateQuotationTotals(
  items: QuotationLineItem[],
  discountType: DiscountType,
  discountValue: number,
): {
  subtotal: number;
  discountAmount: number;
  total: number;
} {
  const subtotal =
    Math.round(
      items.reduce(
        (sum, item) =>
          sum + calculateQuotationLineTotal(item.quantity, item.unitPrice),
        0,
      ) * 100,
    ) / 100;

  const safeDiscountVal = Number.isFinite(discountValue)
    ? Math.max(0, discountValue)
    : 0;

  let discountAmount = 0;
  if (discountType === 'percent') {
    const pct = Math.min(100, safeDiscountVal);
    discountAmount = Math.round(subtotal * (pct / 100) * 100) / 100;
  } else {
    discountAmount = Math.min(
      subtotal,
      Math.round(safeDiscountVal * 100) / 100,
    );
  }

  const total = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  return { subtotal, discountAmount, total };
}

export function generateNextQuotationNumber(
  existingQuotations: Quotation[],
  now = new Date(),
): string {
  const year = now.getFullYear();
  const prefix = `ELV-QT-${year}-`;
  const existingSet = new Set(
    existingQuotations.map((q) => q.quotationNumber.trim().toUpperCase()),
  );

  let maxSeq = 0;
  for (const q of existingQuotations) {
    const match = new RegExp(`^ELV-QT-${year}-(\\d+)$`, 'i').exec(
      q.quotationNumber.trim(),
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

export function validateQuotationInput(
  input: QuotationInput,
  existingQuotations: Quotation[] = [],
  editingQuotationId?: string,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const quotationNumber = input.quotationNumber.trim();
  const clientId = input.clientId.trim();
  const currency = input.currency.trim().toUpperCase();
  const issueDate = input.issueDate.trim();
  const validUntil = input.validUntil.trim();

  if (!quotationNumber) {
    errors.quotationNumber = 'Quotation number is required.';
  } else if (quotationNumber.length > 50) {
    errors.quotationNumber = 'Quotation number must be 50 characters or fewer.';
  } else {
    const duplicate = existingQuotations.some(
      (q) =>
        q.id !== editingQuotationId &&
        q.quotationNumber.trim().toLowerCase() === quotationNumber.toLowerCase(),
    );
    if (duplicate) {
      errors.quotationNumber = 'This quotation number is already in use.';
    }
  }

  if (!clientId) {
    errors.clientId = 'Please assign this quotation to an existing client.';
  } else if (clientId.length > 128) {
    errors.clientId = 'Client ID must be 128 characters or fewer.';
  }

  const opportunityId = input.opportunityId?.trim() || '';
  if (opportunityId.length > 128) {
    errors.opportunityId = 'Opportunity ID must be 128 characters or fewer.';
  }

  if (!currency || currency.length > 10) {
    errors.currency = 'Enter a valid currency code (e.g. UGX).';
  }

  if (!QUOTATION_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid quotation status.';
  }

  if (!issueDate || !isValidIsoDateString(issueDate)) {
    errors.issueDate = 'Issue date must use YYYY-MM-DD format.';
  }

  if (validUntil && !isValidIsoDateString(validUntil)) {
    errors.validUntil = 'Valid-until date must use YYYY-MM-DD format.';
  } else if (
    issueDate &&
    validUntil &&
    isValidIsoDateString(issueDate) &&
    validUntil < issueDate
  ) {
    errors.validUntil = 'Valid-until date cannot be earlier than the issue date.';
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    errors.items = 'Add at least one service, package, or line item.';
  } else if (input.items.length > 100) {
    errors.items = 'Quotations can include a maximum of 100 line items.';
  } else {
    const invalidServiceId = input.items.some(
      (item) => (item.serviceId?.trim() || '').length > 128,
    );
    const invalidPackageName = input.items.some(
      (item) => (item.packageName ?? '').trim().length > 300,
    );
    const invalidItem = input.items.some(
      (item) =>
        !item.description.trim() ||
        item.description.trim().length > 300 ||
        !Number.isFinite(item.quantity) ||
        item.quantity <= 0 ||
        !Number.isFinite(item.unitPrice) ||
        item.unitPrice < 0,
    );

    if (invalidServiceId) {
      errors.items =
        'Line item service ID must be 128 characters or fewer.';
    } else if (invalidPackageName) {
      errors.items =
        'Each line item package name must be 300 characters or fewer.';
    } else if (invalidItem) {
      errors.items =
        'Every line item needs a description (<= 300 chars), quantity > 0, and non-negative unit price.';
    }
  }

  if (!Number.isFinite(input.discountValue) || input.discountValue < 0) {
    errors.discountValue = 'Discount value cannot be negative.';
  } else if (input.discountType === 'percent' && input.discountValue > 100) {
    errors.discountValue = 'Percentage discount cannot exceed 100%.';
  }

  if (input.notes.trim().length > 2000) {
    errors.notes = 'Notes must be 2,000 characters or fewer.';
  }
  if (input.terms.trim().length > 2000) {
    errors.terms = 'Terms must be 2,000 characters or fewer.';
  }

  return errors;
}

function sanitizeQuotationItems(
  items: QuotationLineItem[],
): QuotationLineItem[] {
  return items.map((item) => {
    const quantity = Math.round(item.quantity * 100) / 100;
    const unitPrice = Math.round(item.unitPrice * 100) / 100;
    return {
      serviceId: item.serviceId?.trim() || null,
      packageName: (item.packageName ?? '').trim(),
      description: item.description.trim(),
      quantity,
      unitPrice,
      total: calculateQuotationLineTotal(quantity, unitPrice),
    };
  });
}

function mapQuotationDoc(
  id: string,
  data: Record<string, unknown>,
): Quotation {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: QuotationLineItem[] = rawItems.map((entry) => {
    const item = (entry ?? {}) as Record<string, unknown>;
    const quantity = typeof item.quantity === 'number' ? item.quantity : 1;
    const unitPrice = typeof item.unitPrice === 'number' ? item.unitPrice : 0;
    const total =
      typeof item.total === 'number'
        ? item.total
        : calculateQuotationLineTotal(quantity, unitPrice);
    return {
      serviceId:
        typeof item.serviceId === 'string' && item.serviceId.trim()
          ? item.serviceId.trim()
          : null,
      packageName:
        typeof item.packageName === 'string' ? item.packageName.trim() : '',
      description: typeof item.description === 'string' ? item.description : '',
      quantity,
      unitPrice,
      total,
    };
  });

  const discountType = normalizeDiscountType(data.discountType);
  const discountValue =
    typeof data.discountValue === 'number' && Number.isFinite(data.discountValue)
      ? Math.max(0, data.discountValue)
      : 0;
  const computed = calculateQuotationTotals(items, discountType, discountValue);

  return {
    id,
    quotationNumber:
      typeof data.quotationNumber === 'string' && data.quotationNumber.trim()
        ? data.quotationNumber.trim()
        : id,
    clientId: typeof data.clientId === 'string' ? data.clientId.trim() : '',
    opportunityId:
      typeof data.opportunityId === 'string' && data.opportunityId.trim()
        ? data.opportunityId.trim()
        : null,
    currency:
      typeof data.currency === 'string' && data.currency.trim()
        ? data.currency.trim().toUpperCase()
        : 'UGX',
    items,
    subtotal:
      typeof data.subtotal === 'number' ? data.subtotal : computed.subtotal,
    discountType,
    discountValue,
    discountAmount:
      typeof data.discountAmount === 'number'
        ? data.discountAmount
        : computed.discountAmount,
    total: typeof data.total === 'number' ? data.total : computed.total,
    status: normalizeQuotationStatus(data.status),
    issueDate:
      typeof data.issueDate === 'string'
        ? normalizeIsoDateField(data.issueDate)
        : '',
    validUntil:
      typeof data.validUntil === 'string'
        ? normalizeIsoDateField(data.validUntil)
        : '',
    terms: typeof data.terms === 'string' ? data.terms : '',
    notes: typeof data.notes === 'string' ? data.notes : '',
    convertedInvoiceId:
      typeof data.convertedInvoiceId === 'string' &&
      data.convertedInvoiceId.trim()
        ? data.convertedInvoiceId.trim()
        : null,
    createdAt: parseCreatedAt(data.createdAt),
    updatedAt: parseCreatedAt(data.updatedAt),
  };
}

function sortQuotationsDesc(items: Quotation[]): Quotation[] {
  return [...items].sort((a, b) => {
    if (a.issueDate && b.issueDate && a.issueDate !== b.issueDate) {
      return b.issueDate.localeCompare(a.issueDate);
    }
    const timeA = (a.createdAt ?? a.updatedAt)?.getTime() ?? 0;
    const timeB = (b.createdAt ?? b.updatedAt)?.getTime() ?? 0;
    return timeB - timeA;
  });
}

export async function fetchQuotations(forceServer = false): Promise<Quotation[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, QUOTATIONS_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);
  return sortQuotationsDesc(
    snapshot.docs.map((d) =>
      mapQuotationDoc(d.id, d.data() as Record<string, unknown>),
    ),
  );
}

export function subscribeToQuotations(
  onData: (quotations: Quotation[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, QUOTATIONS_COLLECTION);
  return onSnapshot(
    ref,
    (snapshot) => {
      onData(
        sortQuotationsDesc(
          snapshot.docs.map((d) =>
            mapQuotationDoc(d.id, d.data() as Record<string, unknown>),
          ),
        ),
      );
    },
    (error) => onError(formatFirestoreError(error)),
  );
}

export async function createQuotation(
  input: QuotationInput,
  existingQuotations: Quotation[],
): Promise<string> {
  assertAuthorizedAdmin();
  const errors = validateQuotationInput(input, existingQuotations);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const sanitizedItems = sanitizeQuotationItems(input.items);
  const totals = calculateQuotationTotals(
    sanitizedItems,
    input.discountType,
    input.discountValue,
  );

  const ref = collection(db, QUOTATIONS_COLLECTION);
  const docRef = await addDoc(ref, {
    quotationNumber: input.quotationNumber.trim(),
    clientId: input.clientId.trim(),
    opportunityId: input.opportunityId?.trim() || null,
    currency: (input.currency.trim() || 'UGX').toUpperCase(),
    items: sanitizedItems,
    subtotal: totals.subtotal,
    discountType: input.discountType,
    discountValue: Math.round(Math.max(0, input.discountValue) * 100) / 100,
    discountAmount: totals.discountAmount,
    total: totals.total,
    status: input.status,
    issueDate: normalizeIsoDateField(input.issueDate),
    validUntil: normalizeIsoDateField(input.validUntil),
    terms: input.terms.trim(),
    notes: input.notes.trim(),
    convertedInvoiceId: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateQuotation(
  quotationId: string,
  input: QuotationInput,
  existingQuotations: Quotation[],
): Promise<void> {
  assertAuthorizedAdmin();
  const existingRecord = existingQuotations.find((q) => q.id === quotationId);
  assertQuotationNotConverted(existingRecord);

  const errors = validateQuotationInput(input, existingQuotations, quotationId);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const sanitizedItems = sanitizeQuotationItems(input.items);
  const totals = calculateQuotationTotals(
    sanitizedItems,
    input.discountType,
    input.discountValue,
  );

  const quotationRef = doc(db, QUOTATIONS_COLLECTION, quotationId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(quotationRef);
    if (!snap.exists()) {
      throw new Error('Quotation record could not be found.');
    }
    const data = snap.data() as Record<string, unknown>;
    if (
      typeof data.convertedInvoiceId === 'string' &&
      data.convertedInvoiceId.trim()
    ) {
      throw new Error(CONVERTED_QUOTATION_LOCKED_ERROR);
    }

    tx.update(quotationRef, {
      quotationNumber: input.quotationNumber.trim(),
      clientId: input.clientId.trim(),
      opportunityId: input.opportunityId?.trim() || null,
      currency: (input.currency.trim() || 'UGX').toUpperCase(),
      items: sanitizedItems,
      subtotal: totals.subtotal,
      discountType: input.discountType,
      discountValue: Math.round(Math.max(0, input.discountValue) * 100) / 100,
      discountAmount: totals.discountAmount,
      total: totals.total,
      status: input.status,
      issueDate: normalizeIsoDateField(input.issueDate),
      validUntil: normalizeIsoDateField(input.validUntil),
      terms: input.terms.trim(),
      notes: input.notes.trim(),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function updateQuotationStatus(
  quotationId: string,
  status: QuotationStatus,
  knownQuotation?: Pick<Quotation, 'convertedInvoiceId'> | null,
): Promise<void> {
  assertAuthorizedAdmin();
  assertQuotationNotConverted(knownQuotation);
  if (!QUOTATION_STATUSES.includes(status)) {
    throw new Error('Select a valid quotation status.');
  }

  const quotationRef = doc(db, QUOTATIONS_COLLECTION, quotationId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(quotationRef);
    if (!snap.exists()) {
      throw new Error('Quotation record could not be found.');
    }
    const data = snap.data() as Record<string, unknown>;
    if (
      typeof data.convertedInvoiceId === 'string' &&
      data.convertedInvoiceId.trim()
    ) {
      throw new Error(CONVERTED_QUOTATION_LOCKED_ERROR);
    }

    tx.update(quotationRef, {
      status,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function deleteQuotationRecord(
  quotationId: string,
  knownQuotation?: Pick<Quotation, 'convertedInvoiceId'> | null,
): Promise<void> {
  assertAuthorizedAdmin();
  assertQuotationNotConverted(knownQuotation);

  const quotationRef = doc(db, QUOTATIONS_COLLECTION, quotationId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(quotationRef);
    if (!snap.exists()) {
      throw new Error('Quotation record could not be found.');
    }
    const data = snap.data() as Record<string, unknown>;
    if (
      typeof data.convertedInvoiceId === 'string' &&
      data.convertedInvoiceId.trim()
    ) {
      throw new Error(CONVERTED_QUOTATION_LOCKED_ERROR);
    }

    tx.delete(quotationRef);
  });
}

/**
 * Converts quotation line items + discount into invoice-compatible line items
 * with strictly non-negative unit prices, positive quantities, and exact total match.
 */
export function buildInvoiceItemsFromQuotation(
  quotation: Quotation,
): InvoiceLineItem[] {
  const formatDesc = (item: QuotationLineItem): string => {
    const base = item.description.trim() || 'Consulting Service';
    const withPkg =
      item.packageName.trim() &&
      !base.toLowerCase().includes(item.packageName.trim().toLowerCase())
        ? `${item.packageName.trim()} — ${base}`
        : base;
    return withPkg.slice(0, 300);
  };

  if (quotation.discountAmount <= 0 || quotation.subtotal <= 0) {
    return quotation.items.map((item) => {
      const quantity = Math.max(0.01, Math.round(item.quantity * 100) / 100);
      const unitPrice = Math.max(0, Math.round(item.unitPrice * 100) / 100);
      return {
        description: formatDesc(item),
        quantity,
        unitPrice,
        total: calculateLineItemTotal(quantity, unitPrice),
      };
    });
  }

  // Apply discount proportionally while keeping quantity=1 on discounted lines
  // so fractional rounding residuals can be reconciled cleanly to the exact quotation total.
  const ratio = quotation.total / quotation.subtotal;
  const discountedItems: InvoiceLineItem[] = quotation.items.map((item) => {
    const netAmount = Math.max(
      0,
      Math.round(item.total * ratio * 100) / 100,
    );
    const labelSuffix =
      item.quantity !== 1 ? ` (Qty ${item.quantity}, net after discount)` : ' (net after discount)';
    const description = `${formatDesc(item)}${labelSuffix}`.slice(0, 300);
    return {
      description,
      quantity: 1,
      unitPrice: netAmount,
      total: netAmount,
    };
  });

  const currentTotals = calculateInvoiceTotals(discountedItems);
  const diff = Math.round((quotation.total - currentTotals.total) * 100) / 100;
  if (diff !== 0 && discountedItems.length > 0) {
    // Apply residual cent adjustment to the largest item
    let targetIdx = 0;
    for (let i = 1; i < discountedItems.length; i += 1) {
      if (discountedItems[i].unitPrice > discountedItems[targetIdx].unitPrice) {
        targetIdx = i;
      }
    }
    const adjusted = Math.max(
      0,
      Math.round((discountedItems[targetIdx].unitPrice + diff) * 100) / 100,
    );
    discountedItems[targetIdx] = {
      ...discountedItems[targetIdx],
      unitPrice: adjusted,
      total: adjusted,
    };
  }

  return discountedItems;
}

export function buildInvoiceFromQuotationDocId(quotationId: string): string {
  return `inv_qt_${quotationId.trim()}`;
}

/**
 * Atomically converts an Accepted quotation into a Draft invoice.
 * NEVER creates or modifies any payment record.
 */
export async function convertAcceptedQuotationToInvoice(
  quotation: Quotation,
  existingInvoices: Invoice[],
): Promise<{ invoiceId: string; invoiceNumber: string }> {
  assertAuthorizedAdmin();

  if (quotation.status !== 'Accepted') {
    throw new Error(
      'Only quotations marked as Accepted can be converted into an invoice.',
    );
  }

  if (quotation.convertedInvoiceId) {
    throw new Error(
      'This quotation has already been converted into an invoice.',
    );
  }

  const deterministicInvoiceId = buildInvoiceFromQuotationDocId(quotation.id);
  const quotationRef = doc(db, QUOTATIONS_COLLECTION, quotation.id);
  const invoiceRef = doc(db, INVOICES_COLLECTION, deterministicInvoiceId);

  const invoiceNumber = generateNextInvoiceNumber(existingInvoices);
  const invoiceItems = buildInvoiceItemsFromQuotation(quotation);
  const totals = calculateInvoiceTotals(invoiceItems);
  const issueDate = getTodayIsoDate();

  const noteParts: string[] = [
    `Generated from accepted quotation ${quotation.quotationNumber}.`,
  ];
  if (quotation.discountAmount > 0) {
    noteParts.push(
      `Includes quotation discount of ${formatCurrency(
        quotation.discountAmount,
        quotation.currency,
      )} (original subtotal ${formatCurrency(
        quotation.subtotal,
        quotation.currency,
      )}).`,
    );
  }
  if (quotation.notes.trim()) {
    noteParts.push(quotation.notes.trim());
  }

  await runTransaction(db, async (tx) => {
    const qSnap = await tx.get(quotationRef);
    if (!qSnap.exists()) {
      throw new Error('Quotation record could not be found.');
    }
    const qData = qSnap.data() as Record<string, unknown>;
    if (normalizeQuotationStatus(qData.status) !== 'Accepted') {
      throw new Error(
        'Only quotations marked as Accepted can be converted into an invoice.',
      );
    }
    if (
      typeof qData.convertedInvoiceId === 'string' &&
      qData.convertedInvoiceId.trim()
    ) {
      throw new Error(
        'This quotation has already been converted into an invoice.',
      );
    }

    const invSnap = await tx.get(invoiceRef);
    if (invSnap.exists()) {
      throw new Error(
        'An invoice has already been generated from this quotation.',
      );
    }

    tx.set(invoiceRef, {
      invoiceNumber,
      clientId: quotation.clientId.trim(),
      projectId: null,
      currency: quotation.currency || 'UGX',
      items: invoiceItems,
      subtotal: totals.subtotal,
      total: totals.total,
      status: 'Draft',
      issueDate,
      dueDate: '',
      notes: noteParts.join('\n').slice(0, 2000),
      terms: quotation.terms.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.update(quotationRef, {
      convertedInvoiceId: deterministicInvoiceId,
      updatedAt: serverTimestamp(),
    });
  });

  return {
    invoiceId: deterministicInvoiceId,
    invoiceNumber,
  };
}
