import { useMemo } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  Edit3,
  Eye,
  FilePlus2,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  buildPaidByInvoiceMap,
  computeOutstandingBalanceFromPaid,
  isInvoiceOverdueFromPaid,
} from '../services/invoices';
import type { Client } from '../types/client';
import {
  INVOICE_STATUSES,
  type Invoice,
  type InvoiceStatus,
  type InvoiceStatusFilter,
  type PaymentRecord,
} from '../types/invoice';
import type { Project } from '../types/project';
import { formatCalendarDate, formatCurrency } from '../utils/formatters';
import { InvoiceStatusSelector } from './InvoiceStatusControl';
import { PaginationControls, usePagination } from './PaginationControls';

interface InvoicesViewProps {
  invoices: Invoice[];
  payments: PaymentRecord[];
  clients: Client[];
  projects: Project[];
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: InvoiceStatusFilter;
  onStatusFilterChange: (filter: InvoiceStatusFilter) => void;
  updatingIds: Record<string, boolean>;
  onCreateInvoice: () => void;
  onEditInvoice: (invoice: Invoice) => void;
  onSelectInvoice: (invoice: Invoice) => void;
  onDeleteInvoice: (invoice: Invoice) => void;
  onUpdateStatus: (invoiceId: string, status: InvoiceStatus) => Promise<void>;
  onScheduleOverdueFollowUp: (invoice: Invoice, client: Client | null) => Promise<void>;
  onSelectClientProfile: (client: Client) => void;
  onRefresh: () => void;
}

export function InvoicesView({
  invoices,
  payments,
  clients,
  projects,
  isLoading,
  error,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  updatingIds,
  onCreateInvoice,
  onEditInvoice,
  onSelectInvoice,
  onDeleteInvoice,
  onUpdateStatus,
  onScheduleOverdueFollowUp,
  onSelectClientProfile,
  onRefresh,
}: InvoicesViewProps) {
  const clientMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients],
  );
  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const paidByInvoice = useMemo(
    () => buildPaidByInvoiceMap(payments),
    [payments],
  );

  const summary = useMemo(() => {
    let totalInvoiced = 0;
    let outstanding = 0;
    let overdueCount = 0;
    for (const inv of invoices) {
      const paid = paidByInvoice.get(inv.id) ?? 0;
      if (inv.status !== 'Cancelled') {
        totalInvoiced += inv.total;
        outstanding += computeOutstandingBalanceFromPaid(inv, paid);
      }
      if (isInvoiceOverdueFromPaid(inv, paid)) {
        overdueCount += 1;
      }
    }
    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
    return { totalInvoiced, totalPaid, outstanding, overdueCount };
  }, [invoices, payments, paidByInvoice]);

  const filterTabs = useMemo<
    Array<{ value: InvoiceStatusFilter; label: string; count: number }>
  >(() => {
    const counts = new Map<InvoiceStatus, number>();
    for (const inv of invoices) {
      counts.set(inv.status, (counts.get(inv.status) ?? 0) + 1);
    }
    return [
      { value: 'All', label: 'All', count: invoices.length },
      ...INVOICE_STATUSES.map((status) => ({
        value: status as InvoiceStatusFilter,
        label: status,
        count: counts.get(status) ?? 0,
      })),
    ];
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'All' && inv.status !== statusFilter) return false;
      if (!q) return true;
      const client = clientMap.get(inv.clientId);
      const project = inv.projectId ? projectMap.get(inv.projectId) : undefined;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        (client?.fullName.toLowerCase().includes(q) ?? false) ||
        (client?.businessName.toLowerCase().includes(q) ?? false) ||
        (project?.projectName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [invoices, statusFilter, searchQuery, clientMap, projectMap]);

  const {
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems: paginatedInvoices,
    setPage,
  } = usePagination(filteredInvoices, [searchQuery, statusFilter]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== 'All';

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
            Invoices &amp; Payments
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Create itemized client invoices, print statements, and track received payments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-400 tabular-nums">
            Showing{' '}
            <span className="font-mono font-medium text-slate-200">
              {filteredInvoices.length}
            </span>{' '}
            of{' '}
            <span className="font-mono font-medium text-slate-200">
              {invoices.length}
            </span>{' '}
            invoices
          </span>
          <button
            type="button"
            onClick={onCreateInvoice}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Invoice</span>
          </button>
        </div>
      </div>

      {/* Financial Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Total Invoiced</div>
          <div className="mt-2 font-mono text-xl font-semibold text-slate-50 tabular-nums">
            {formatCurrency(summary.totalInvoiced, 'UGX')}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Recorded Payments</div>
          <div className="mt-2 font-mono text-xl font-semibold text-emerald-400 tabular-nums">
            {formatCurrency(summary.totalPaid, 'UGX')}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Outstanding Balance</div>
          <div className="mt-2 font-mono text-xl font-semibold text-violet-300 tabular-nums">
            {formatCurrency(summary.outstanding, 'UGX')}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Overdue Invoices</div>
          <div className="mt-2 font-mono text-xl font-semibold text-rose-400 tabular-nums">
            {summary.overdueCount}
          </div>
        </div>
      </div>

      {/* Search & Status Tabs */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="relative w-full xl:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search invoice #, client, or project..."
            aria-label="Search invoices"
            className="h-10 w-full rounded-xl border border-slate-800 bg-[#0D1120] pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear invoice search"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filter invoices by status"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800/80 bg-[#0D1120] p-1"
        >
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onStatusFilterChange(tab.value)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-violet-100' : 'text-slate-500'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-white">Failed to sync invoices</p>
              <p className="mt-0.5 text-xs text-red-200/80">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-red-400/30 bg-red-500/10 px-3 text-xs font-medium text-red-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Loading */}
      {isLoading ? (
        <div className="space-y-3">
          <div
            role="status"
            className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-400" aria-hidden="true" />
            <span>Retrieving invoices and payment ledger from Firestore...</span>
          </div>
        </div>
      ) : filteredInvoices.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-14 text-center">
          <FileText className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            {hasActiveFilters ? 'No matching invoices found' : 'No invoices created yet'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            {hasActiveFilters
              ? 'Try clearing your search or status filter.'
              : 'Create your first invoice to bill a client and track payments.'}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onStatusFilterChange('All');
              }}
              className="mt-5 inline-flex h-9 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-xs font-medium text-slate-200"
            >
              Clear Search &amp; Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onCreateInvoice}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white"
            >
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Create First Invoice</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0D1120]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                    <th className="px-5 py-3.5">Invoice #</th>
                    <th className="px-5 py-3.5">Client &amp; Project</th>
                    <th className="px-5 py-3.5">Due Date</th>
                    <th className="px-5 py-3.5 text-right">Total</th>
                    <th className="px-5 py-3.5 text-right">Paid</th>
                    <th className="px-5 py-3.5 text-right">Balance</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {paginatedInvoices.map((inv) => {
                    const client = clientMap.get(inv.clientId) ?? null;
                    const project = inv.projectId
                      ? projectMap.get(inv.projectId) ?? null
                      : null;
                    const paid = paidByInvoice.get(inv.id) ?? 0;
                    const balance = computeOutstandingBalanceFromPaid(inv, paid);
                    const overdue = isInvoiceOverdueFromPaid(inv, paid);
                    return (
                      <tr key={inv.id} className="hover:bg-slate-800/25">
                        <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-100 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectInvoice(inv)}
                            className="hover:text-violet-300"
                          >
                            {inv.invoiceNumber}
                          </button>
                        </td>

                        <td className="px-5 py-4">
                          {client ? (
                            <button
                              type="button"
                              onClick={() => onSelectClientProfile(client)}
                              className="text-left hover:text-violet-300 font-medium text-slate-100"
                            >
                              {client.fullName}
                            </button>
                          ) : (
                            <span className="text-slate-400">Unknown client</span>
                          )}
                          <div className="text-xs text-slate-500">
                            {project ? project.projectName : client?.businessName || '—'}
                          </div>
                        </td>

                        <td className="px-5 py-4 font-mono text-xs tabular-nums whitespace-nowrap">
                          <span className={overdue ? 'text-rose-400 font-medium' : 'text-slate-300'}>
                            {formatCalendarDate(inv.dueDate)}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-right font-mono text-xs font-medium text-slate-100 tabular-nums whitespace-nowrap">
                          {formatCurrency(inv.total, inv.currency)}
                        </td>

                        <td className="px-5 py-4 text-right font-mono text-xs text-emerald-400 tabular-nums whitespace-nowrap">
                          {formatCurrency(paid, inv.currency)}
                        </td>

                        <td className="px-5 py-4 text-right font-mono text-xs font-semibold text-violet-300 tabular-nums whitespace-nowrap">
                          {formatCurrency(balance, inv.currency)}
                        </td>

                        <td className="px-5 py-4">
                          <InvoiceStatusSelector
                            value={inv.status}
                            isSaving={Boolean(updatingIds[inv.id])}
                            ariaLabel={`Status for invoice ${inv.invoiceNumber}`}
                            onChange={(nextStatus) =>
                              onUpdateStatus(inv.id, nextStatus)
                            }
                          />
                        </td>

                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {overdue && (
                              <button
                                type="button"
                                onClick={() => onScheduleOverdueFollowUp(inv, client)}
                                title="Create overdue invoice follow-up"
                                aria-label={`Create overdue follow-up for ${inv.invoiceNumber}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                              >
                                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectInvoice(inv)}
                              title="View & print invoice"
                              aria-label={`View invoice ${inv.invoiceNumber}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-white"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditInvoice(inv)}
                              title="Edit invoice"
                              aria-label={`Edit invoice ${inv.invoiceNumber}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-violet-500/40 hover:text-white"
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteInvoice(inv)}
                              title="Delete invoice"
                              aria-label={`Delete invoice ${inv.invoiceNumber}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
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

          {/* Mobile / Tablet Cards */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {paginatedInvoices.map((inv) => {
              const client = clientMap.get(inv.clientId) ?? null;
              const paid = paidByInvoice.get(inv.id) ?? 0;
              const balance = computeOutstandingBalanceFromPaid(inv, paid);
              const overdue = isInvoiceOverdueFromPaid(inv, paid);
              return (
                <article
                  key={inv.id}
                  className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectInvoice(inv)}
                        className="font-mono text-sm font-bold text-slate-100 hover:text-violet-300"
                      >
                        {inv.invoiceNumber}
                      </button>
                      <div className="mt-0.5 text-xs text-slate-400">
                        {client?.fullName ?? 'Unknown client'}
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className={overdue ? 'text-rose-400' : ''}>
                          Due: {formatCalendarDate(inv.dueDate)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-sm font-semibold text-slate-100">
                        {formatCurrency(inv.total, inv.currency)}
                      </div>
                      <div className="text-[11px] text-violet-300">
                        Bal: {formatCurrency(balance, inv.currency)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800/80 pt-3">
                    <InvoiceStatusSelector
                      value={inv.status}
                      isSaving={Boolean(updatingIds[inv.id])}
                      ariaLabel={`Status for invoice ${inv.invoiceNumber}`}
                      onChange={(nextStatus) => onUpdateStatus(inv.id, nextStatus)}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectInvoice(inv)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-200"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditInvoice(inv)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-300"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteInvoice(inv)}
                        aria-label={`Delete invoice ${inv.invoiceNumber}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            itemLabel="invoices"
            onPageChange={setPage}
          />
        </>
      )}
    </motion.div>
  );
}
