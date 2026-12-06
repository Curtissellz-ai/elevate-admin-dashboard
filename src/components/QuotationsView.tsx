import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { isQuotationConverted } from '../services/quotations';
import type { Client } from '../types/client';
import {
  QUOTATION_STATUSES,
  type Quotation,
  type QuotationStatus,
  type QuotationStatusFilter,
} from '../types/quotation';
import { formatCalendarDate, formatCurrency } from '../utils/formatters';
import { PaginationControls, usePagination } from './PaginationControls';

interface QuotationsViewProps {
  quotations: Quotation[];
  clients: Client[];
  isLoading: boolean;
  error: string | null;
  updatingIds: Record<string, boolean>;
  onCreateQuotation: () => void;
  onEditQuotation: (quotation: Quotation) => void;
  onSelectQuotation: (quotation: Quotation) => void;
  onDeleteQuotation: (quotation: Quotation) => void;
  onUpdateStatus: (quotationId: string, status: QuotationStatus) => Promise<void>;
  onSelectClientProfile: (client: Client) => void;
  onRefresh: () => void;
}

const STATUS_TEXT: Record<QuotationStatus, string> = {
  Draft: 'text-slate-300',
  Sent: 'text-indigo-300',
  Accepted: 'text-emerald-400',
  Rejected: 'text-rose-400',
  Expired: 'text-amber-300',
};

export function QuotationsView({
  quotations,
  clients,
  isLoading,
  error,
  updatingIds,
  onCreateQuotation,
  onEditQuotation,
  onSelectQuotation,
  onDeleteQuotation,
  onUpdateStatus,
  onSelectClientProfile,
  onRefresh,
}: QuotationsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<QuotationStatusFilter>('All');

  const clientMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients],
  );

  const filteredQuotations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quotations.filter((qt) => {
      if (statusFilter !== 'All' && qt.status !== statusFilter) return false;
      if (!q) return true;
      const client = clientMap.get(qt.clientId);
      return (
        qt.quotationNumber.toLowerCase().includes(q) ||
        (client?.fullName.toLowerCase().includes(q) ?? false) ||
        (client?.businessName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [quotations, statusFilter, searchQuery, clientMap]);

  const {
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems: paginatedQuotations,
    setPage,
  } = usePagination(filteredQuotations, [searchQuery, statusFilter]);

  const stats = useMemo(() => {
    let sentValue = 0;
    let acceptedValue = 0;
    let acceptedCount = 0;
    let convertedCount = 0;
    for (const q of quotations) {
      if (q.status === 'Sent') sentValue += q.total;
      if (q.status === 'Accepted') {
        acceptedValue += q.total;
        acceptedCount += 1;
      }
      if (q.convertedInvoiceId) convertedCount += 1;
    }

    return {
      total: quotations.length,
      sentValue,
      acceptedValue,
      acceptedCount,
      convertedCount,
    };
  }, [quotations]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Quotations &amp; Proposals
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Build branded UGX proposals, export printable PDF quotes, and convert accepted quotes into Draft invoices.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateQuotation}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Quotation</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Total Quotations</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-50 tabular-nums">
            {stats.total}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Open Sent Quotes</div>
          <div className="mt-1.5 font-mono text-xl font-bold text-indigo-300 tabular-nums">
            {formatCurrency(stats.sentValue, 'UGX')}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Accepted Value</div>
          <div className="mt-1.5 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {formatCurrency(stats.acceptedValue, 'UGX')}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {stats.acceptedCount} accepted
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">
            Converted to Invoices
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-violet-300 tabular-nums">
            {stats.convertedCount}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search quote number or client..."
            aria-label="Search quotations"
            className="h-10 w-full rounded-xl border border-slate-800 bg-[#0D1120] pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800/80 bg-[#0D1120] p-1">
          {(['All', ...QUOTATION_STATUSES] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                statusFilter === status
                  ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-white">Quotations sync notice</p>
              <p className="mt-0.5 text-xs text-amber-200/85">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 text-xs font-medium text-amber-100 hover:bg-amber-500/20 shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200">
          <Loader2 className="h-4 w-4 animate-spin text-violet-400" aria-hidden="true" />
          <span>Loading quotations from Firestore...</span>
        </div>
      ) : filteredQuotations.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-14 text-center">
          <FileSpreadsheet className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            {quotations.length === 0
              ? 'No quotations created yet'
              : 'No matching quotations found'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            {quotations.length === 0
              ? 'Create a branded quotation using your configured services and send it to a client.'
              : 'Adjust your search query or quotation status filter.'}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0D1120]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                  <th className="px-5 py-3.5">Quotation #</th>
                  <th className="px-5 py-3.5">Client</th>
                  <th className="px-5 py-3.5">Issue / Valid Until</th>
                  <th className="px-5 py-3.5 text-right">Total</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {paginatedQuotations.map((qt) => {
                  const client = clientMap.get(qt.clientId);
                  const isUpdating = Boolean(updatingIds[qt.id]);
                  const isConvertedLocked = isQuotationConverted(qt);

                  return (
                    <tr
                      key={qt.id}
                      className="transition-colors hover:bg-slate-800/25"
                    >
                      <td className="px-5 py-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectQuotation(qt)}
                          className="font-mono text-xs font-semibold text-violet-300 hover:text-violet-200"
                        >
                          {qt.quotationNumber}
                        </button>
                        {isConvertedLocked && (
                          <div className="mt-1 inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-300">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>Converted to Invoice</span>
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        {client ? (
                          <button
                            type="button"
                            onClick={() => onSelectClientProfile(client)}
                            className="text-left text-xs font-medium text-slate-100 hover:text-violet-300"
                          >
                            <div>{client.fullName}</div>
                            {client.businessName && (
                              <div className="text-slate-400">
                                {client.businessName}
                              </div>
                            )}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">Unknown Client</span>
                        )}
                      </td>

                      <td className="px-5 py-4 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        <div>{formatCalendarDate(qt.issueDate)}</div>
                        <div className="text-[11px] text-slate-500">
                          Exp: {formatCalendarDate(qt.validUntil)}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-right font-mono text-xs font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                        <div>{formatCurrency(qt.total, qt.currency)}</div>
                        {qt.discountAmount > 0 && (
                          <div className="text-[11px] font-normal text-amber-300">
                            -{formatCurrency(qt.discountAmount, qt.currency)} disc.
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={qt.status}
                            disabled={isUpdating || isConvertedLocked}
                            title={
                              isConvertedLocked
                                ? 'Converted to Invoice — status is permanently locked'
                                : undefined
                            }
                            aria-label={`Status for ${qt.quotationNumber}`}
                            onChange={(e) => {
                              if (isConvertedLocked) return;
                              onUpdateStatus(
                                qt.id,
                                e.target.value as QuotationStatus,
                              );
                            }}
                            className={`h-8 rounded-lg border border-slate-800 bg-[#070913] px-2.5 text-xs font-medium focus:border-violet-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${
                              STATUS_TEXT[qt.status]
                            }`}
                          >
                            {QUOTATION_STATUSES.map((st) => (
                              <option
                                key={st}
                                value={st}
                                className="text-slate-100"
                              >
                                {st}
                              </option>
                            ))}
                          </select>
                          {isConvertedLocked && (
                            <Lock
                              className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                              aria-label="Locked"
                            />
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectQuotation(qt)}
                            title="View printable quotation"
                            aria-label={`View ${qt.quotationNumber}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-white"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={isConvertedLocked}
                            onClick={() => {
                              if (!isConvertedLocked) onEditQuotation(qt);
                            }}
                            title={
                              isConvertedLocked
                                ? 'Converted to Invoice — editing is permanently locked'
                                : 'Edit quotation'
                            }
                            aria-label={`Edit ${qt.quotationNumber}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-slate-800 disabled:hover:text-slate-400"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={isConvertedLocked}
                            onClick={() => {
                              if (!isConvertedLocked) onDeleteQuotation(qt);
                            }}
                            title={
                              isConvertedLocked
                                ? 'Converted to Invoice — deletion is permanently locked'
                                : 'Delete quotation'
                            }
                            aria-label={`Delete ${qt.quotationNumber}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-rose-500/40 hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-slate-800 disabled:hover:text-slate-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <PaginationControls
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          itemLabel="quotations"
          onPageChange={setPage}
        />
      </>
      )}
    </motion.div>
  );
}
