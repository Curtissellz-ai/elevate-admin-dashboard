import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  Edit3,
  MessageSquarePlus,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  computeInvoicePaidAmount,
  computeOutstandingBalance,
  isInvoiceOverdue,
} from '../services/invoices';
import type { Client } from '../types/client';
import type {
  Invoice,
  InvoiceStatus,
  PaymentRecord,
} from '../types/invoice';
import type { Project } from '../types/project';
import { formatCalendarDate, formatCurrency } from '../utils/formatters';
import { InvoiceStatusSelector } from './InvoiceStatusControl';

interface InvoiceDetailViewProps {
  invoice: Invoice;
  client: Client | null;
  project: Project | null;
  payments: PaymentRecord[];
  isUpdatingStatus: boolean;
  onBack: () => void;
  onEditInvoice: (invoice: Invoice) => void;
  onDeleteInvoice: (invoice: Invoice) => void;
  onUpdateStatus: (invoiceId: string, status: InvoiceStatus) => Promise<void>;
  onRecordPayment: () => void;
  onEditPayment: (payment: PaymentRecord) => void;
  onDeletePayment: (payment: PaymentRecord) => void;
  onScheduleOverdueFollowUp: (invoice: Invoice, client: Client | null) => Promise<void>;
  onLogOverdueActivity: (invoice: Invoice, client: Client) => void;
  onViewClientProfile: (client: Client) => void;
}

export function InvoiceDetailView({
  invoice,
  client,
  project,
  payments,
  isUpdatingStatus,
  onBack,
  onEditInvoice,
  onDeleteInvoice,
  onUpdateStatus,
  onRecordPayment,
  onEditPayment,
  onDeletePayment,
  onScheduleOverdueFollowUp,
  onLogOverdueActivity,
  onViewClientProfile,
}: InvoiceDetailViewProps) {
  const invoicePayments = payments.filter((p) => p.invoiceId === invoice.id);
  const amountPaid = computeInvoicePaidAmount(invoice.id, payments);
  const outstanding = computeOutstandingBalance(invoice, payments);
  const overdue = isInvoiceOverdue(invoice, payments);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6 print-only-container"
    >
      {/* Top Action Bar (hidden on print) */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-violet-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Invoices</span>
          </button>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-50">
              {invoice.invoiceNumber}
            </h1>
            <InvoiceStatusSelector
              value={invoice.status}
              isSaving={isUpdatingStatus}
              ariaLabel={`Status for invoice ${invoice.invoiceNumber}`}
              onChange={(nextStatus) => onUpdateStatus(invoice.id, nextStatus)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-4 text-xs font-medium text-slate-200 hover:border-violet-500/40 hover:text-white whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Print Invoice</span>
          </button>
          <button
            type="button"
            onClick={() => onEditInvoice(invoice)}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-4 text-xs font-medium text-slate-200 hover:border-violet-500/40 hover:text-white whitespace-nowrap shrink-0"
          >
            <Edit3 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={onRecordPayment}
            disabled={invoice.status === 'Cancelled' || outstanding <= 0}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Record Payment</span>
          </button>
          <button
            type="button"
            onClick={() => onDeleteInvoice(invoice)}
            aria-label={`Delete invoice ${invoice.invoiceNumber}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Suggested Actions for Overdue Invoices (hidden on print) */}
      {overdue && (
        <section
          aria-label="Suggested overdue invoice actions"
          className="no-print flex flex-col gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <div>
              <h2 className="text-xs font-semibold text-rose-200">
                Invoice Overdue · Suggested Next Actions
              </h2>
              <p className="mt-0.5 text-xs text-rose-200/80">
                Outstanding balance of {formatCurrency(outstanding, invoice.currency)} was due{' '}
                {formatCalendarDate(invoice.dueDate)}. Schedule a payment follow-up or log client contact.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onScheduleOverdueFollowUp(invoice, client)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-400/35 bg-[#0D1120] px-3 text-xs font-medium text-rose-100 hover:border-rose-400/60"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
              <span>Schedule Follow-Up</span>
            </button>
            {client && (
              <button
                type="button"
                onClick={() => onLogOverdueActivity(invoice, client)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 hover:border-violet-500/40"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                <span>Log Outreach</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Printable Invoice Sheet */}
      <section
        aria-label="Printable invoice document"
        className="print-sheet rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6 sm:p-10 space-y-8"
      >
        {/* Letterhead */}
        <div className="flex flex-col gap-6 border-b border-slate-800/80 pb-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-purple-700 no-print">
                <ShieldCheck className="h-4.5 w-4.5 text-white" aria-hidden="true" />
              </div>
              <div>
                <div className="text-lg font-bold tracking-tight text-slate-50">
                  ELEVATE Business Solutions
                </div>
                <div className="text-xs text-slate-400 print-muted">
                  Official Client Invoice
                </div>
              </div>
            </div>
          </div>

          <div className="sm:text-right space-y-1">
            <div className="text-xs font-medium text-slate-400 print-muted">
              INVOICE
            </div>
            <div className="font-mono text-xl font-bold text-slate-50">
              {invoice.invoiceNumber}
            </div>
            <div className="text-xs text-slate-400 print-muted tabular-nums">
              Status: <span className="font-semibold text-slate-200">{invoice.status}</span>
              {overdue && invoice.status !== 'Overdue' ? ' (Past Due)' : ''}
            </div>
          </div>
        </div>

        {/* Bill To & Dates */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <div className="text-xs font-medium text-slate-400 print-muted">
              Bill To
            </div>
            {client ? (
              <div className="mt-2 space-y-0.5 text-sm">
                <button
                  type="button"
                  onClick={() => onViewClientProfile(client)}
                  className="font-semibold text-slate-100 hover:text-violet-300 text-left no-print"
                >
                  {client.fullName}
                </button>
                <div className="hidden print:block font-semibold">
                  {client.fullName}
                </div>
                {client.businessName && (
                  <div className="text-slate-300">{client.businessName}</div>
                )}
                {client.email && (
                  <div className="text-xs text-slate-400 print-muted">
                    {client.email}
                  </div>
                )}
                {client.phone && (
                  <div className="font-mono text-xs text-slate-400 print-muted tabular-nums">
                    {client.phone}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-2 text-sm text-slate-400">
                Client record unavailable
              </div>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-4 text-xs sm:text-right">
            <div>
              <dt className="text-slate-400 print-muted">Issue Date</dt>
              <dd className="mt-1 font-mono text-slate-100 tabular-nums">
                {formatCalendarDate(invoice.issueDate)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 print-muted">Due Date</dt>
              <dd
                className={`mt-1 font-mono tabular-nums ${
                  overdue ? 'text-rose-400 font-semibold' : 'text-slate-100'
                }`}
              >
                {formatCalendarDate(invoice.dueDate)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 print-muted">Currency</dt>
              <dd className="mt-1 font-mono text-slate-100">{invoice.currency}</dd>
            </div>
            <div>
              <dt className="text-slate-400 print-muted">Project Reference</dt>
              <dd className="mt-1 text-slate-200">
                {project ? project.projectName : 'General'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 print-muted">
                <th className="py-3 pr-4">Description</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="py-3 pl-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {invoice.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-3.5 pr-4 text-slate-100">{item.description}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-300 tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                    {formatCurrency(item.unitPrice, invoice.currency)}
                  </td>
                  <td className="py-3.5 pl-4 text-right font-mono text-xs font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                    {formatCurrency(item.total, invoice.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Financial Summary */}
        <div className="flex justify-end border-t border-slate-800/80 pt-6">
          <dl className="w-full max-w-xs space-y-2.5 text-sm tabular-nums">
            <div className="flex items-center justify-between">
              <dt className="text-slate-400 print-muted">Subtotal</dt>
              <dd className="font-mono text-slate-200">
                {formatCurrency(invoice.subtotal, invoice.currency)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-400 print-muted">Invoice Total</dt>
              <dd className="font-mono font-semibold text-slate-50">
                {formatCurrency(invoice.total, invoice.currency)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-400 print-muted">Recorded Payments</dt>
              <dd className="font-mono text-emerald-400">
                -{formatCurrency(amountPaid, invoice.currency)}
              </dd>
            </div>
            <div className="flex items-center justify-between border-t border-slate-800 pt-2.5 text-base font-bold">
              <dt className="text-slate-100">Outstanding Balance</dt>
              <dd
                className={`font-mono ${
                  outstanding > 0 ? 'text-violet-300' : 'text-emerald-400'
                }`}
              >
                {formatCurrency(outstanding, invoice.currency)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Notes & Terms */}
        {(invoice.notes || invoice.terms) && (
          <div className="grid grid-cols-1 gap-6 border-t border-slate-800/80 pt-6 sm:grid-cols-2 text-xs">
            {invoice.notes && (
              <div>
                <h3 className="font-semibold text-slate-300 print-muted">Notes</h3>
                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-400 print-muted">
                  {invoice.notes}
                </p>
              </div>
            )}
            {invoice.terms && (
              <div>
                <h3 className="font-semibold text-slate-300 print-muted">
                  Payment Terms
                </h3>
                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-400 print-muted">
                  {invoice.terms}
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Recorded Payments Section (interactive, hidden on print) */}
      <section
        aria-label="Recorded payments"
        className="no-print rounded-2xl border border-slate-800/80 bg-[#0D1120] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Recorded Payments
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              {invoicePayments.length} payment record
              {invoicePayments.length === 1 ? '' : 's'} logged for this invoice
            </p>
          </div>
          <button
            type="button"
            onClick={onRecordPayment}
            disabled={invoice.status === 'Cancelled' || outstanding <= 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-600/15 px-3.5 text-xs font-medium text-violet-100 hover:bg-violet-600/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Payment</span>
          </button>
        </div>

        {invoicePayments.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-400">
            No payments recorded for this invoice yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3">Notes</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {invoicePayments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-slate-800/25">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                      {formatCalendarDate(payment.paymentDate)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-200">
                      {payment.method}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-400">
                      {payment.reference || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400 max-w-xs truncate">
                      {payment.notes || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                      {formatCurrency(payment.amount, payment.currency)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditPayment(payment)}
                          aria-label="Edit payment record"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-white"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePayment(payment)}
                          aria-label="Delete payment record"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </motion.div>
  );
}
