import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Plus, Trash2, X } from 'lucide-react';
import { motion } from 'motion/react';
import {
  calculateInvoiceTotals,
  calculateLineItemTotal,
  generateNextInvoiceNumber,
  validateInvoiceInput,
} from '../services/invoices';
import type { Client } from '../types/client';
import {
  INVOICE_STATUSES,
  type Invoice,
  type InvoiceInput,
  type InvoiceLineItem,
  type InvoiceStatus,
} from '../types/invoice';
import type { Project } from '../types/project';
import { formatCurrency, getTodayIsoDate } from '../utils/formatters';

interface InvoiceFormModalProps {
  isOpen: boolean;
  clients: Client[];
  projects: Project[];
  existingInvoices: Invoice[];
  editingInvoice: Invoice | null;
  defaultClientId?: string | null;
  defaultProjectId?: string | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (input: InvoiceInput) => Promise<void>;
}

const EMPTY_ITEM: InvoiceLineItem = {
  description: '',
  quantity: 1,
  unitPrice: 0,
  total: 0,
};

export function InvoiceFormModal({
  isOpen,
  clients,
  projects,
  existingInvoices,
  editingInvoice,
  defaultClientId = null,
  defaultProjectId = null,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: InvoiceFormModalProps) {
  const [form, setForm] = useState<InvoiceInput>({
    invoiceNumber: '',
    clientId: '',
    projectId: null,
    currency: 'UGX',
    items: [{ ...EMPTY_ITEM }],
    status: 'Draft',
    issueDate: getTodayIsoDate(),
    dueDate: '',
    notes: '',
    terms: 'Payment due within 14 days of invoice issue.',
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingInvoice) {
      setForm({
        invoiceNumber: editingInvoice.invoiceNumber,
        clientId: editingInvoice.clientId,
        projectId: editingInvoice.projectId,
        currency: editingInvoice.currency || 'UGX',
        items:
          editingInvoice.items.length > 0
            ? editingInvoice.items.map((item) => ({ ...item }))
            : [{ ...EMPTY_ITEM }],
        status: editingInvoice.status,
        issueDate: editingInvoice.issueDate || getTodayIsoDate(),
        dueDate: editingInvoice.dueDate,
        notes: editingInvoice.notes,
        terms: editingInvoice.terms,
      });
    } else {
      const initialClientId = defaultClientId ?? clients[0]?.id ?? '';
      setForm({
        invoiceNumber: generateNextInvoiceNumber(existingInvoices),
        clientId: initialClientId,
        projectId: defaultProjectId ?? null,
        currency: 'UGX',
        items: [{ ...EMPTY_ITEM }],
        status: 'Draft',
        issueDate: getTodayIsoDate(),
        dueDate: '',
        notes: '',
        terms: 'Payment due within 14 days of invoice issue.',
      });
    }
    setFieldErrors({});
  }, [isOpen, editingInvoice, defaultClientId, defaultProjectId, clients, existingInvoices]);

  const clientProjects = useMemo(
    () => projects.filter((p) => p.clientId === form.clientId),
    [projects, form.clientId],
  );

  const totals = useMemo(() => calculateInvoiceTotals(form.items), [form.items]);

  if (!isOpen) return null;

  const handleClientChange = (nextClientId: string) => {
    const validProject = projects.some(
      (p) => p.id === form.projectId && p.clientId === nextClientId,
    );
    setForm((prev) => ({
      ...prev,
      clientId: nextClientId,
      projectId: validProject ? prev.projectId : null,
    }));
  };

  const handleItemChange = (
    index: number,
    patch: Partial<InvoiceLineItem>,
  ) => {
    setForm((prev) => {
      const nextItems = prev.items.map((item, idx) => {
        if (idx !== index) return item;
        const merged = { ...item, ...patch };
        return {
          ...merged,
          total: calculateLineItemTotal(merged.quantity, merged.unitPrice),
        };
      });
      return { ...prev, items: nextItems };
    });
  };

  const handleAddItem = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { ...EMPTY_ITEM }],
    }));
  };

  const handleRemoveItem = (index: number) => {
    setForm((prev) => ({
      ...prev,
      items:
        prev.items.length > 1
          ? prev.items.filter((_, idx) => idx !== index)
          : prev.items,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateInvoiceInput(form, existingInvoices, editingInvoice?.id);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    await onSubmit(form);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-form-title"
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
            <h2 id="invoice-form-title" className="text-lg font-bold text-slate-50">
              {editingInvoice ? `Edit Invoice ${editingInvoice.invoiceNumber}` : 'Create New Invoice'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Build an itemized client invoice with automatic subtotal and UGX calculations.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close invoice form"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          {clients.length === 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              Add a client in the Client Directory before creating an invoice.
            </div>
          )}

          {/* Primary Invoice Metadata */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="invoice-number"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Invoice Number <span className="text-rose-400">*</span>
              </label>
              <input
                id="invoice-number"
                type="text"
                required
                value={form.invoiceNumber}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, invoiceNumber: e.target.value }))
                }
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 font-mono text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.invoiceNumber && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.invoiceNumber}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="invoice-currency"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Currency
              </label>
              <select
                id="invoice-currency"
                value={form.currency}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, currency: e.target.value }))
                }
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              >
                <option value="UGX" className="bg-[#0D1120]">
                  UGX (Ugandan Shilling)
                </option>
                <option value="USD" className="bg-[#0D1120]">
                  USD (US Dollar)
                </option>
                <option value="EUR" className="bg-[#0D1120]">
                  EUR (Euro)
                </option>
                <option value="GBP" className="bg-[#0D1120]">
                  GBP (British Pound)
                </option>
              </select>
              {fieldErrors.currency && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.currency}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="invoice-status"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Status
              </label>
              <select
                id="invoice-status"
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    status: e.target.value as InvoiceStatus,
                  }))
                }
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              >
                {INVOICE_STATUSES.map((statusOption) => (
                  <option
                    key={statusOption}
                    value={statusOption}
                    className="bg-[#0D1120] text-slate-100"
                  >
                    {statusOption}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Client & Optional Project */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="invoice-client"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Bill To Client <span className="text-rose-400">*</span>
              </label>
              <select
                id="invoice-client"
                required
                value={form.clientId}
                onChange={(e) => handleClientChange(e.target.value)}
                disabled={isSubmitting || clients.length === 0}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-60"
              >
                <option value="" className="bg-[#0D1120]">
                  Select a client...
                </option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#0D1120]">
                    {c.fullName}
                    {c.businessName ? ` — ${c.businessName}` : ''}
                  </option>
                ))}
              </select>
              {fieldErrors.clientId && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.clientId}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="invoice-project"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Associated Project <span className="text-slate-500">(optional)</span>
              </label>
              <select
                id="invoice-project"
                value={form.projectId ?? ''}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    projectId: e.target.value ? e.target.value : null,
                  }))
                }
                disabled={isSubmitting || !form.clientId}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-60"
              >
                <option value="" className="bg-[#0D1120]">
                  No linked project
                </option>
                {clientProjects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#0D1120]">
                    {p.projectName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="invoice-issue-date"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Issue Date <span className="text-rose-400">*</span>
              </label>
              <input
                id="invoice-issue-date"
                type="date"
                required
                value={form.issueDate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, issueDate: e.target.value }))
                }
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.issueDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.issueDate}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="invoice-due-date"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Due Date <span className="text-slate-500">(optional)</span>
              </label>
              <input
                id="invoice-due-date"
                type="date"
                value={form.dueDate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, dueDate: e.target.value }))
                }
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.dueDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.dueDate}</p>
              )}
            </div>
          </div>

          {/* Line Items Builder */}
          <div className="border-t border-slate-800/80 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-slate-200">
                  Service &amp; Product Line Items <span className="text-rose-400">*</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Line totals, subtotal, and grand total are computed automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                disabled={isSubmitting}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-600/15 px-3 text-xs font-medium text-violet-100 hover:bg-violet-600/25"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Line Item</span>
              </button>
            </div>

            <div className="space-y-3">
              {form.items.map((item, idx) => {
                const lineTotal = calculateLineItemTotal(item.quantity, item.unitPrice);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-800/80 bg-[#070913] p-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="sm:col-span-5">
                      <label
                        htmlFor={`item-desc-${idx}`}
                        className="mb-1 block text-[11px] text-slate-400"
                      >
                        Description
                      </label>
                      <input
                        id={`item-desc-${idx}`}
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          handleItemChange(idx, { description: e.target.value })
                        }
                        disabled={isSubmitting}
                        placeholder="Strategy & Platform Architecture"
                        className="h-9 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`item-qty-${idx}`}
                        className="mb-1 block text-[11px] text-slate-400"
                      >
                        Qty
                      </label>
                      <input
                        id={`item-qty-${idx}`}
                        type="number"
                        min="0.01"
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          handleItemChange(idx, {
                            quantity: Number(e.target.value),
                          })
                        }
                        disabled={isSubmitting}
                        className="h-9 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-2.5 font-mono text-xs text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`item-price-${idx}`}
                        className="mb-1 block text-[11px] text-slate-400"
                      >
                        Unit Price ({form.currency})
                      </label>
                      <input
                        id={`item-price-${idx}`}
                        type="number"
                        min="0"
                        step="any"
                        value={item.unitPrice}
                        onChange={(e) =>
                          handleItemChange(idx, {
                            unitPrice: Number(e.target.value),
                          })
                        }
                        disabled={isSubmitting}
                        className="h-9 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-2.5 font-mono text-xs text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 sm:col-span-3 sm:justify-end">
                      <div className="text-right">
                        <div className="text-[10px] text-slate-500">Line Total</div>
                        <div className="font-mono text-xs font-semibold text-slate-100 tabular-nums">
                          {formatCurrency(lineTotal, form.currency)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        disabled={isSubmitting || form.items.length <= 1}
                        aria-label={`Remove line item ${idx + 1}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#0D1120] text-slate-400 hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {fieldErrors.items && (
              <p className="mt-2 text-xs text-rose-400">{fieldErrors.items}</p>
            )}

            <div className="mt-4 flex flex-col items-end gap-1 text-right">
              <div className="text-xs text-slate-400 tabular-nums">
                Subtotal:{' '}
                <span className="font-mono text-slate-200">
                  {formatCurrency(totals.subtotal, form.currency)}
                </span>
              </div>
              <div className="text-base font-bold text-slate-50 tabular-nums">
                Total:{' '}
                <span className="font-mono text-violet-300">
                  {formatCurrency(totals.total, form.currency)}
                </span>
              </div>
            </div>
          </div>

          {/* Notes & Terms */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-slate-800/80 pt-4">
            <div>
              <label
                htmlFor="invoice-notes"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Notes <span className="text-slate-500">(optional)</span>
              </label>
              <textarea
                id="invoice-notes"
                rows={3}
                value={form.notes}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                disabled={isSubmitting}
                placeholder="Thank you for partnering with ELEVATE Business Solutions."
                className="w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
              />
              {fieldErrors.notes && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.notes}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="invoice-terms"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Terms &amp; Conditions <span className="text-slate-500">(optional)</span>
              </label>
              <textarea
                id="invoice-terms"
                rows={3}
                value={form.terms}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, terms: e.target.value }))
                }
                disabled={isSubmitting}
                placeholder="Payment due within 14 days..."
                className="w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
              />
              {fieldErrors.terms && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.terms}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800/80 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="inline-flex h-10 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-sm font-medium text-slate-200 hover:bg-slate-900 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || clients.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 text-sm font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{editingInvoice ? 'Saving...' : 'Creating...'}</span>
                </>
              ) : (
                <span>{editingInvoice ? 'Save Invoice' : 'Create Invoice'}</span>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
