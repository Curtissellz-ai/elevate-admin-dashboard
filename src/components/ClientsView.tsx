import { useMemo } from 'react';
import {
  AlertTriangle,
  Edit3,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { Client } from '../types/client';
import type { Project } from '../types/project';
import { formatInquiryDate } from '../utils/formatters';
import { PaginationControls, usePagination } from './PaginationControls';

interface ClientsViewProps {
  clients: Client[];
  projects: Project[];
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onAddClient: () => void;
  onEditClient: (client: Client) => void;
  onSelectClient: (client: Client) => void;
  onRefresh: () => void;
}

export function ClientsView({
  clients,
  projects,
  isLoading,
  error,
  searchQuery,
  onSearchChange,
  onAddClient,
  onEditClient,
  onSelectClient,
  onRefresh,
}: ClientsViewProps) {
  const projectCountsByClient = useMemo(() => {
    const map = new Map<string, { total: number; active: number }>();
    for (const p of projects) {
      const current = map.get(p.clientId) ?? { total: 0, active: 0 };
      current.total += 1;
      if (p.status === 'In Progress' || p.status === 'Under Review') {
        current.active += 1;
      }
      map.set(p.clientId, current);
    }
    return map;
  }, [projects]);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.businessName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q),
    );
  }, [clients, searchQuery]);

  const {
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems: paginatedClients,
    setPage,
  } = usePagination(filteredClients, [searchQuery]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Page Title & Add Client CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Client Directory
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage active client profiles, contact records, and project history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-400 tabular-nums">
            Showing{' '}
            <span className="font-mono font-medium text-slate-200">
              {filteredClients.length}
            </span>{' '}
            of{' '}
            <span className="font-mono font-medium text-slate-200">
              {clients.length}
            </span>{' '}
            clients
          </span>
          <button
            type="button"
            onClick={onAddClient}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 transition-all hover:from-violet-500 hover:to-purple-500 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Client</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative w-full sm:max-w-md">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search clients by name, business, email, or phone..."
          aria-label="Search clients by name, business, email, or phone"
          className="h-10 w-full rounded-xl border border-slate-800 bg-[#0D1120] pl-10 pr-9 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear client search"
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-white">Failed to sync clients</p>
              <p className="mt-0.5 text-xs text-red-200/80">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-red-400/30 bg-red-500/10 px-3 text-xs font-medium text-red-100 hover:bg-red-500/20 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Loading State */}
      {isLoading ? (
        <div className="space-y-3">
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-400" aria-hidden="true" />
            <span>Retrieving client directory from Firestore...</span>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] divide-y divide-slate-800/70">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="flex items-center justify-between px-6 py-4"
              >
                <div className="space-y-2">
                  <div className="h-4 w-44 animate-pulse rounded bg-slate-800/80" />
                  <div className="h-3 w-64 animate-pulse rounded bg-slate-800/50" />
                </div>
                <div className="h-9 w-24 animate-pulse rounded-lg bg-slate-800/80" />
              </div>
            ))}
          </div>
        </div>
      ) : filteredClients.length === 0 ? (
        /* Empty State */
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-14 text-center">
          <Users className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            {searchQuery.trim() ? 'No matching clients found' : 'No clients in directory yet'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            {searchQuery.trim()
              ? 'Try another search term or clear your filter.'
              : 'Add a client directly or convert an existing inquiry into a client record.'}
          </p>
          {searchQuery.trim() ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="mt-5 inline-flex h-9 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-xs font-medium text-slate-200 hover:border-violet-500/50"
            >
              Clear Search
            </button>
          ) : (
            <button
              type="button"
              onClick={onAddClient}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white hover:from-violet-500 hover:to-purple-500"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add First Client</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0D1120]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                    <th className="px-5 py-3.5">Client Name</th>
                    <th className="px-5 py-3.5">Business</th>
                    <th className="px-5 py-3.5">Contact</th>
                    <th className="px-5 py-3.5">Projects</th>
                    <th className="px-5 py-3.5">Added</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {paginatedClients.map((client) => {
                    const counts = projectCountsByClient.get(client.id) ?? {
                      total: 0,
                      active: 0,
                    };
                    return (
                      <tr
                        key={client.id}
                        className="transition-colors hover:bg-slate-800/25"
                      >
                        <td className="px-5 py-4">
                          <button
                            type="button"
                            onClick={() => onSelectClient(client)}
                            className="font-semibold text-slate-100 hover:text-violet-300 text-left"
                          >
                            {client.fullName}
                          </button>
                          {client.sourceInquiryId && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              Converted from inquiry
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-4 text-slate-200">
                          {client.businessName || '—'}
                        </td>

                        <td className="px-5 py-4">
                          {client.email ? (
                            <a
                              href={`mailto:${client.email}`}
                              className="block text-xs text-slate-300 hover:text-violet-300 truncate max-w-[220px]"
                            >
                              {client.email}
                            </a>
                          ) : (
                            <span className="text-xs text-slate-500">No email</span>
                          )}
                          {client.phone && (
                            <span className="mt-0.5 block font-mono text-xs text-slate-500 tabular-nums">
                              {client.phone}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-xs text-slate-300 tabular-nums">
                          <span className="font-mono font-medium text-slate-100">
                            {counts.total}
                          </span>{' '}
                          total
                          {counts.active > 0 && (
                            <>
                              <span className="mx-1.5 text-slate-600" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-violet-300">
                                {counts.active} active
                              </span>
                            </>
                          )}
                        </td>

                        <td className="px-5 py-4 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {formatInquiryDate(client.createdAt)}
                        </td>

                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectClient(client)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white"
                            >
                              <Eye className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                              <span>Profile</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditClient(client)}
                              aria-label={`Edit ${client.fullName}`}
                              title="Edit client"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 transition-colors hover:border-violet-500/40 hover:text-white"
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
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

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {paginatedClients.map((client) => {
              const counts = projectCountsByClient.get(client.id) ?? {
                total: 0,
                active: 0,
              };
              return (
                <article
                  key={client.id}
                  className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectClient(client)}
                        className="text-base font-semibold text-slate-100 hover:text-violet-300 text-left truncate block"
                      >
                        {client.fullName}
                      </button>
                      <p className="mt-0.5 text-xs text-slate-400 truncate">
                        {client.businessName || 'No business specified'}
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">
                          {counts.total} project{counts.total === 1 ? '' : 's'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="text-xs text-slate-300 space-y-1">
                    {client.email && (
                      <a
                        href={`mailto:${client.email}`}
                        className="block text-violet-300 hover:underline truncate"
                      >
                        {client.email}
                      </a>
                    )}
                    {client.phone && (
                      <div className="font-mono text-slate-400 tabular-nums">
                        {client.phone}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-slate-800/80 pt-3">
                    <button
                      type="button"
                      onClick={() => onEditClient(client)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-300 hover:border-violet-500/40"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectClient(client)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-violet-600/20 border border-violet-500/35 px-3 text-xs font-medium text-violet-100"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>View Profile</span>
                    </button>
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
            itemLabel="clients"
            onPageChange={setPage}
          />
        </>
      )}
    </motion.div>
  );
}
