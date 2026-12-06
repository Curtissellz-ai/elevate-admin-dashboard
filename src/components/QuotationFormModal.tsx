import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Lock, PackagePlus, Plus, Trash2, X } from 'lucide-react';
import { motion } from 'motion/react';
import {
  CONVERTED_QUOTATION_LOCKED_ERROR,
  calculateQuotationLineTotal,
  calculateQuotationTotals,
  generateNextQuotationNumber,
  isQuotationConverted,
  validateQuotationInput,
} from '../services/quotations';
import type { Client } from '../types/client';
import type { Opportunity } from '../types/opportunity';
import {
  QUOTATION_STATUSES,
  type DiscountType,
  type Quotation,
  type QuotationInput,
  type QuotationLineItem,
  type QuotationStatus,
} from '../types/quotation';
import type { ServiceItem } from '../types/service';
import { formatCurrency, getTodayIsoDate } from '../utils/formatters';

interface QuotationFormModalProps {
  isOpen: boolean;
  clients: Client[];
  opportunities: Opportunity[];
  services: ServiceItem[];
  existingQuotations: Quotation[];
  editingQuotation: Quotation | null;
  defaultClientId?: string | null;
  defaultOpportunityId?: string | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (input: QuotationInput) => Promise<void>;
}

const EMPTY_QUOTE_ITEM: QuotationLineItem = {
  serviceId: null,
  packageName: '',
  description: '',
  quantity: 1,
  unitPrice: 0,
  total: 0,
};

export function QuotationFormModal({
  isOpen,
  clients,
  opportunities,
  services,
  existingQuotations,
  editingQuotation,
  defaultClientId = null,
  defaultOpportunityId = null,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: QuotationFormModalProps) {
  const [form, setForm] = useState<QuotationInput>({
    quotationNumber: '',
    clientId: '',
    opportunityId: null,
    currency: 'UGX',
    items: [{ ...EMPTY_QUOTE_ITEM }],
    discountType: 'fixed',
    discountValue: 0,
    status: 'Draft',
    issueDate: getTodayIsoDate(),
    validUntil: '',
    terms: '50% deposit upon acceptance, 50% upon final milestone handover.',
    notes: '',
  });
  const [selectedCatalogKey, setSelectedCatalogKey] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingQuotation) {
      setForm({
        quotationNumber: editingQuotation.quotationNumber,
        clientId: editingQuotation.clientId,
        opportunityId: editingQuotation.opportunityId,
        currency: editingQuotation.currency || 'UGX',
        items:
          editingQuotation.items.length > 0
            ? editingQuotation.items.map((item) => ({ ...item }))
            : [{ ...EMPTY_QUOTE_ITEM }],
        discountType: editingQuotation.discountType,
        discountValue: editingQuotation.discountValue,
        status: editingQuotation.status,
        issueDate: editingQuotation.issueDate || getTodayIsoDate(),
        validUntil: editingQuotation.validUntil,
        terms: editingQuotation.terms,
        notes: editingQuotation.notes,
      });
    } else {
      const initialClientId = defaultClientId ?? clients[0]?.id ?? '';
      const plus14 = new Date();
      plus14.setDate(plus14.getDate() + 14);
      setForm({
        quotationNumber: generateNextQuotationNumber(existingQuotations),
        clientId: initialClientId,
        opportunityId: defaultOpportunityId ?? null,
        currency: 'UGX',
        items: [{ ...EMPTY_QUOTE_ITEM }],
        discountType: 'fixed',
        discountValue: 0,
        status: 'Draft',
        issueDate: getTodayIsoDate(),
        validUntil: getTodayIsoDate(plus14),
        terms: '50% deposit upon acceptance, 50% upon final milestone handover.',
        notes: '',
      });
    }
    setSelectedCatalogKey('');
    setFieldErrors({});
  }, [
    isOpen,
    editingQuotation,
    defaultClientId,
    defaultOpportunityId,
    clients,
    existingQuotations,
  ]);

  const catalogOptions = useMemo(() => {
    const opts: Array<{
      key: string;
      label: string;
      service: ServiceItem;
      pkgId: string;
      pkgName: string;
      priceUgx: number;
      deliveryTimeline: string;
    }> = [];
    for (const srv of services) {
      if (!srv.isActive) continue;
      for (const pkg of srv.packages) {
        if (!pkg.isActive) continue;
        opts.push({
          key: `${srv.id}::${pkg.id}`,
          label: `${srv.name} — ${pkg.name} (${formatCurrency(pkg.priceUgx, 'UGX')})`,
          service: srv,
          pkgId: pkg.id,
          pkgName: pkg.name,
          priceUgx: pkg.priceUgx,
          deliveryTimeline: pkg.deliveryTimeline,
        });
      }
    }
    return opts;
  }, [services]);

  const totals = useMemo(
    () =>
      calculateQuotationTotals(
        form.items,
        form.discountType,
        form.discountValue,
      ),
    [form.items, form.discountType, form.discountValue],
  );

  const isConvertedLocked = isQuotationConverted(editingQuotation);

  if (!isOpen) return null;

  const handleAddFromCatalog = () => {
    if (isConvertedLocked) return;
    const picked = catalogOptions.find((o) => o.key === selectedCatalogKey);
    if (!picked) return;
    const desc = picked.deliveryTimeline
      ? `${picked.service.name} (${picked.deliveryTimeline})`
      : picked.service.name;
    const newItem: QuotationLineItem = {
      serviceId: picked.service.id,
      packageName: picked.pkgName,
      description: desc.slice(0, 300),
      quantity: 1,
      unitPrice: picked.priceUgx,
      total: picked.priceUgx,
    };

    const onlyBlankFirstRow =
      form.items.length === 1 &&
      !form.items[0].description.trim() &&
      form.items[0].unitPrice === 0;
    if (!onlyBlankFirstRow && form.items.length >= 100) {
      setFieldErrors((prev) => ({
        ...prev,
        items: 'Quotations can include a maximum of 100 line items.',
      }));
      return;
    }

    setForm((prev) => {
      const firstBlank =
        prev.items.length === 1 &&
        !prev.items[0].description.trim() &&
        prev.items[0].unitPrice === 0;
      return {
        ...prev,
        items: firstBlank ? [newItem] : [...prev.items, newItem],
      };
    });
    setSelectedCatalogKey('');
  };

  const handleItemChange = (
    index: number,
    patch: Partial<QuotationLineItem>,
  ) => {
    setForm((prev) => {
      const nextItems = prev.items.map((item, idx) => {
        if (idx !== index) return item;
        const merged = { ...item, ...patch };
        return {
          ...merged,
          total: calculateQuotationLineTotal(merged.quantity, merged.unitPrice),
        };
      });
      return { ...prev, items: nextItems };
    });
  };

  const handleAddCustomRow = () => {
    if (isConvertedLocked) return;
    if (form.items.length >= 100) {
      setFieldErrors((prev) => ({
        ...prev,
        items: 'Quotations can include a maximum of 100 line items.',
      }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { ...EMPTY_QUOTE_ITEM }],
    }));
  };

  const handleRemoveRow = (index: number) => {
    if (isConvertedLocked || form.items.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isConvertedLocked) {
      setFieldErrors({ form: CONVERTED_QUOTATION_LOCKED_ERROR });
      return;
    }
    const errors = validateQuotationInput(
      form,
      existingQuotations,
      editingQuotation?.id,
    );
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    await onSubmit(form);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quotation-form-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={isSubmitting ? undefined : onClose}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-3xl rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2
              id="quotation-form-title"
              className="text-lg font-bold text-slate-50"
            >
              {editingQuotation ? 'Edit Quotation' : 'Create Client Quotation'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Select configured service packages or add custom items with optional discounts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close quotation form"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="max-h-[75vh] overflow-y-auto px-6 py-5 space-y-5">
            {isConvertedLocked && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200"
              >
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>
                  <strong className="text-white">Converted to Invoice:</strong> This quotation is permanently locked and cannot be edited, deleted, or changed in status.
                </span>
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <fieldset disabled={isConvertedLocked} className="space-y-5 disabled:opacity-75">

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="qt-number"
                  className="block text-xs font-medium text-slate-300"
                >
                  Quotation Number *
                </label>
                <input
                  id="qt-number"
                  type="text"
                  value={form.quotationNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, quotationNumber: e.target.value }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
                {fieldErrors.quotationNumber && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.quotationNumber}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="qt-client"
                  className="block text-xs font-medium text-slate-300"
                >
                  Client *
                </label>
                <select
                  id="qt-client"
                  value={form.clientId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, clientId: e.target.value }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">Select client...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName}
                      {c.businessName ? ` (${c.businessName})` : ''}
                    </option>
                  ))}
                </select>
                {fieldErrors.clientId && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.clientId}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="qt-status"
                  className="block text-xs font-medium text-slate-300"
                >
                  Status
                </label>
                <select
                  id="qt-status"
                  value={form.status}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      status: e.target.value as QuotationStatus,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  {QUOTATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="qt-issue-date"
                  className="block text-xs font-medium text-slate-300"
                >
                  Issue Date *
                </label>
                <input
                  id="qt-issue-date"
                  type="date"
                  value={form.issueDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, issueDate: e.target.value }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
                {fieldErrors.issueDate && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.issueDate}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="qt-valid-until"
                  className="block text-xs font-medium text-slate-300"
                >
                  Valid Until (Expiry Date)
                </label>
                <input
                  id="qt-valid-until"
                  type="date"
                  value={form.validUntil}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, validUntil: e.target.value }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
                {fieldErrors.validUntil && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.validUntil}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="qt-opp"
                  className="block text-xs font-medium text-slate-300"
                >
                  Pipeline Opportunity
                </label>
                <select
                  id="qt-opp"
                  value={form.opportunityId ?? ''}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      opportunityId: e.target.value || null,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">None</option>
                  {opportunities.map((opp) => (
                    <option key={opp.id} value={opp.id}>
                      {opp.title}
                    </option>
                  ))}
                </select>
                {fieldErrors.opportunityId && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.opportunityId}
                  </p>
                )}
              </div>
            </div>

            {/* Service Package Quick Picker */}
            {catalogOptions.length > 0 && (
              <div className="rounded-xl border border-violet-500/25 bg-[#070913] p-3.5">
                <label
                  htmlFor="qt-catalog-picker"
                  className="block text-xs font-medium text-violet-200"
                >
                  Insert Service Package from Catalog
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <select
                    id="qt-catalog-picker"
                    value={selectedCatalogKey}
                    onChange={(e) => setSelectedCatalogKey(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-slate-800 bg-[#0D1120] px-3 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                  >
                    <option value="">Choose a service package...</option>
                    {catalogOptions.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddFromCatalog}
                    disabled={!selectedCatalogKey}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-600/20 px-3 text-xs font-semibold text-violet-100 hover:bg-violet-600/30 disabled:opacity-45 shrink-0"
                  >
                    <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Package</span>
                  </button>
                </div>
              </div>
            )}

            {/* Line Items */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Quoted Items &amp; Services
                </span>
                <button
                  type="button"
                  onClick={handleAddCustomRow}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-200 hover:border-violet-500/40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Custom Line</span>
                </button>
              </div>
              {fieldErrors.items && (
                <p className="text-xs text-rose-400">{fieldErrors.items}</p>
              )}

              <div className="space-y-2.5">
                {form.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-slate-800 bg-[#070913] p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          handleItemChange(idx, { description: e.target.value })
                        }
                        placeholder="Service or deliverable description"
                        className="h-9 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={item.packageName}
                        onChange={(e) =>
                          handleItemChange(idx, { packageName: e.target.value })
                        }
                        placeholder="Tier / Package"
                        className="h-9 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-2.5 text-xs text-slate-300 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          handleItemChange(idx, {
                            quantity: Number(e.target.value) || 0,
                          })
                        }
                        aria-label={`Quantity for line ${idx + 1}`}
                        className="h-9 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-2 font-mono text-xs text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={item.unitPrice}
                        onChange={(e) =>
                          handleItemChange(idx, {
                            unitPrice: Number(e.target.value) || 0,
                          })
                        }
                        aria-label={`Unit price for line ${idx + 1}`}
                        className="h-9 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-2.5 font-mono text-xs text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                      <span className="font-mono text-xs font-semibold text-slate-200 tabular-nums">
                        {formatCurrency(item.total, form.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        disabled={form.items.length <= 1}
                        aria-label={`Remove item ${idx + 1}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 disabled:opacity-35"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Discount & Summary */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-[#070913] p-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-300">
                  Discount Configuration
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        discountType: e.target.value as DiscountType,
                      }))
                    }
                    aria-label="Discount type"
                    className="h-9 rounded-lg border border-slate-800 bg-[#0D1120] px-2.5 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                  >
                    <option value="fixed">Fixed ({form.currency})</option>
                    <option value="percent">Percentage (%)</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.discountValue}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        discountValue: Number(e.target.value) || 0,
                      }))
                    }
                    aria-label="Discount value"
                    className="h-9 w-32 rounded-lg border border-slate-800 bg-[#0D1120] px-3 font-mono text-xs text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
                  />
                </div>
                {fieldErrors.discountValue && (
                  <p className="text-xs text-rose-400">
                    {fieldErrors.discountValue}
                  </p>
                )}
              </div>

              <dl className="space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between text-slate-400">
                  <dt>Subtotal</dt>
                  <dd className="font-mono text-slate-200">
                    {formatCurrency(totals.subtotal, form.currency)}
                  </dd>
                </div>
                <div className="flex justify-between text-slate-400">
                  <dt>Discount</dt>
                  <dd className="font-mono text-amber-300">
                    -{formatCurrency(totals.discountAmount, form.currency)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-1.5 text-sm font-bold text-slate-50">
                  <dt>Quotation Total</dt>
                  <dd className="font-mono text-violet-300">
                    {formatCurrency(totals.total, form.currency)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="qt-terms"
                  className="block text-xs font-medium text-slate-300"
                >
                  Payment Terms
                </label>
                <textarea
                  id="qt-terms"
                  rows={2}
                  value={form.terms}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, terms: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 py-2 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
                {fieldErrors.terms && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.terms}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="qt-notes"
                  className="block text-xs font-medium text-slate-300"
                >
                  Proposal Notes
                </label>
                <textarea
                  id="qt-notes"
                  rows={2}
                  value={form.notes}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, notes: e.target.value }))
                  }
                  placeholder="Scope assumptions, exclusions, or next steps..."
                  className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
                />
                {fieldErrors.notes && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.notes}
                  </p>
                )}
              </div>
            </div>
            </fieldset>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800/80 bg-[#070913]/60 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-10 rounded-xl border border-slate-800 bg-[#0D1120] px-4 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isConvertedLocked}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isSubmitting && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {isConvertedLocked
                  ? 'Converted to Invoice (Locked)'
                  : isSubmitting
                    ? 'Saving...'
                    : editingQuotation
                      ? 'Save Quotation'
                      : 'Create Quotation'}
              </span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
