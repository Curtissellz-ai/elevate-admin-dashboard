import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  FileCheck2,
  Loader2,
  Lock,
  Printer,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { isQuotationConverted } from '../services/quotations';
import type { Client } from '../types/client';
import type { Invoice } from '../types/invoice';
import type { Opportunity } from '../types/opportunity';
import {
  QUOTATION_STATUSES,
  type Quotation,
  type QuotationStatus,
} from '../types/quotation';
import { formatCalendarDate, formatCurrency } from '../utils/formatters';

interface QuotationDetailViewProps {
  quotation: Quotation;
  client: Client | null;
  opportunity: Opportunity | null;
  convertedInvoice: Invoice | null;
  isUpdatingStatus: boolean;
  isConvertingToInvoice: boolean;
  onBack: () => void;
  onEditQuotation: (quotation: Quotation) => void;
  onDeleteQuotation: (quotation: Quotation) => void;
  onUpdateStatus: (quotationId: string, status: QuotationStatus) => Promise<void>;
  onConvertToInvoice: (quotation: Quotation) => Promise<void>;
  onViewInvoice: (invoice: Invoice) => void;
  onViewClientProfile: (client: Client) => void;
}

export function QuotationDetailView({
  quotation,
  client,
  opportunity,
  convertedInvoice,
  isUpdatingStatus,
  isConvertingToInvoice,
  onBack,
  onEditQuotation,
  onDeleteQuotation,
  onUpdateStatus,
  onConvertToInvoice,
  onViewInvoice,
  onViewClientProfile,
}: QuotationDetailViewProps) {
  const handlePrintOrPdf = () => {
    const previousTitle = document.title;
    document.title = `ELEVATE-Quotation-${quotation.quotationNumber}`;
    window.print();
    window.setTimeout(() => {
      document.title = previousTitle || 'ELEVATE | Admin Portal';
    }, 300);
  };

  const isConvertedLocked = isQuotationConverted(quotation);
  const canConvertToInvoice =
    quotation.status === 'Accepted' && !isConvertedLocked;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6 print-only-container"
    >
      {/* Action Bar */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-violet-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Quotations</span>
          </button>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-50">
              {quotation.quotationNumber}
            </h1>
            <select
              value={quotation.status}
              disabled={isUpdatingStatus || isConvertedLocked}
              title={
                isConvertedLocked
                  ? 'Converted to Invoice — status is permanently locked'
                  : undefined
              }
              aria-label={`Status for quotation ${quotation.quotationNumber}`}
              onChange={(e) => {
                if (isConvertedLocked) return;
                onUpdateStatus(quotation.id, e.target.value as QuotationStatus);
              }}
              className="h-9 rounded-lg border border-slate-800 bg-[#0D1120] px-3 text-xs font-medium text-slate-100 focus:border-violet-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
            >
              {QUOTATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            {isConvertedLocked && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-200">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Converted to Invoice</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrintOrPdf}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-4 text-xs font-medium text-slate-200 hover:border-violet-500/40 hover:text-white whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            disabled={isConvertedLocked}
            onClick={() => {
              if (!isConvertedLocked) onEditQuotation(quotation);
            }}
            title={
              isConvertedLocked
                ? 'Converted to Invoice — editing is permanently locked'
                : 'Edit quotation'
            }
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-4 text-xs font-medium text-slate-200 hover:border-violet-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-800 disabled:hover:text-slate-200 whitespace-nowrap shrink-0"
          >
            <Edit3 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Edit</span>
          </button>

          {convertedInvoice ? (
            <button
              type="button"
              onClick={() => onViewInvoice(convertedInvoice)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>View Invoice {convertedInvoice.invoiceNumber}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!canConvertToInvoice || isConvertingToInvoice}
              onClick={() => onConvertToInvoice(quotation)}
              title={
                quotation.status !== 'Accepted'
                  ? 'Mark quotation as Accepted before converting to an invoice'
                  : 'Create Draft invoice from this accepted quotation'
              }
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              {isConvertingToInvoice ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Convert to Draft Invoice</span>
            </button>
          )}

          <button
            type="button"
            disabled={isConvertedLocked}
            onClick={() => {
              if (!isConvertedLocked) onDeleteQuotation(quotation);
            }}
            title={
              isConvertedLocked
                ? 'Converted to Invoice — deletion is permanently locked'
                : 'Delete quotation'
            }
            aria-label={`Delete quotation ${quotation.quotationNumber}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-rose-500/10"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Safeguard Note */}
      {isConvertedLocked && (
        <div className="no-print flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          <Lock className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>
            <strong className="text-white">Converted to Invoice:</strong> This quotation is permanently locked and cannot be edited, deleted, or changed in status.
          </span>
        </div>
      )}

      {quotation.status === 'Accepted' && !isConvertedLocked && (
        <div className="no-print rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-xs text-violet-200">
          Quotation accepted. Converting creates a <strong className="text-white">Draft invoice</strong> for review — payment records are only created when you explicitly record a received payment.
        </div>
      )}

      {/* Printable Quotation Document */}
      <section
        aria-label="Printable quotation document"
        className="print-sheet rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6 sm:p-10 space-y-8"
      >
        <div className="flex flex-col gap-6 border-b border-slate-800/80 pb-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-purple-700 no-print">
              <ShieldCheck className="h-4.5 w-4.5 text-white" aria-hidden="true" />
            </div>
            <div>
              <div className="text-lg font-bold tracking-tight text-slate-50">
                ELEVATE Business Solutions
              </div>
              <div className="text-xs text-slate-400 print-muted">
                Commercial Quotation &amp; Proposal
              </div>
            </div>
          </div>

          <div className="sm:text-right space-y-1">
            <div className="text-xs font-medium text-slate-400 print-muted">
              QUOTATION
            </div>
            <div className="font-mono text-xl font-bold text-slate-50">
              {quotation.quotationNumber}
            </div>
            <div className="text-xs text-slate-400 print-muted">
              Status:{' '}
              <span className="font-semibold text-slate-200">
                {quotation.status}
              </span>
            </div>
          </div>
        </div>

        {/* Client & Metadata */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <div className="text-xs font-medium text-slate-400 print-muted">
              Prepared For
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
                {formatCalendarDate(quotation.issueDate)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 print-muted">Valid Until</dt>
              <dd className="mt-1 font-mono text-slate-100 tabular-nums">
                {formatCalendarDate(quotation.validUntil)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 print-muted">Currency</dt>
              <dd className="mt-1 font-mono text-slate-100">
                {quotation.currency}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 print-muted">Opportunity</dt>
              <dd className="mt-1 text-slate-200">
                {opportunity ? opportunity.title : 'Direct Quote'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 print-muted">
                <th className="py-3 pr-4">Service / Deliverable</th>
                <th className="px-4 py-3">Package</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="py-3 pl-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {quotation.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-3.5 pr-4 text-slate-100">
                    {item.description}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-300">
                    {item.packageName || 'Custom'}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-300 tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                    {formatCurrency(item.unitPrice, quotation.currency)}
                  </td>
                  <td className="py-3.5 pl-4 text-right font-mono text-xs font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                    {formatCurrency(item.total, quotation.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end border-t border-slate-800/80 pt-6">
          <dl className="w-full max-w-xs space-y-2.5 text-sm tabular-nums">
            <div className="flex items-center justify-between">
              <dt className="text-slate-400 print-muted">Subtotal</dt>
              <dd className="font-mono text-slate-200">
                {formatCurrency(quotation.subtotal, quotation.currency)}
              </dd>
            </div>
            {quotation.discountAmount > 0 && (
              <div className="flex items-center justify-between">
                <dt className="text-slate-400 print-muted">
                  Discount
                  {quotation.discountType === 'percent'
                    ? ` (${quotation.discountValue}%)`
                    : ''}
                </dt>
                <dd className="font-mono text-amber-300">
                  -{formatCurrency(quotation.discountAmount, quotation.currency)}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-slate-800 pt-2.5 text-base font-bold">
              <dt className="text-slate-100">Proposed Total</dt>
              <dd className="font-mono text-violet-300">
                {formatCurrency(quotation.total, quotation.currency)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Notes & Terms */}
        {(quotation.notes || quotation.terms) && (
          <div className="grid grid-cols-1 gap-6 border-t border-slate-800/80 pt-6 sm:grid-cols-2 text-xs">
            {quotation.notes && (
              <div>
                <h3 className="font-semibold text-slate-300 print-muted">
                  Proposal Notes
                </h3>
                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-400 print-muted">
                  {quotation.notes}
                </p>
              </div>
            )}
            {quotation.terms && (
              <div>
                <h3 className="font-semibold text-slate-300 print-muted">
                  Payment Terms
                </h3>
                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-400 print-muted">
                  {quotation.terms}
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    </motion.div>
  );
}
