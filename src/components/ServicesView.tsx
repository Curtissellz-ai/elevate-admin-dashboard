import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  Package,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { ServiceItem } from '../types/service';
import { formatCurrency } from '../utils/formatters';

interface ServicesViewProps {
  services: ServiceItem[];
  isLoading: boolean;
  error: string | null;
  updatingIds: Record<string, boolean>;
  onCreateService: () => void;
  onEditService: (service: ServiceItem) => void;
  onToggleActive: (service: ServiceItem) => Promise<void>;
  onDeleteService: (service: ServiceItem) => void;
  onRefresh: () => void;
}

export function ServicesView({
  services,
  isLoading,
  error,
  updatingIds,
  onCreateService,
  onEditService,
  onToggleActive,
  onDeleteService,
  onRefresh,
}: ServicesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const s of services) {
      if (s.category) set.add(s.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((srv) => {
      if (categoryFilter !== 'All' && srv.category !== categoryFilter) {
        return false;
      }
      if (statusFilter === 'Active' && !srv.isActive) return false;
      if (statusFilter === 'Inactive' && srv.isActive) return false;
      if (!q) return true;
      return (
        srv.name.toLowerCase().includes(q) ||
        srv.category.toLowerCase().includes(q) ||
        srv.description.toLowerCase().includes(q) ||
        srv.packages.some((p) => p.name.toLowerCase().includes(q))
      );
    });
  }, [services, searchQuery, categoryFilter, statusFilter]);

  const stats = useMemo(() => {
    const activeServices = services.filter((s) => s.isActive).length;
    const totalPackages = services.reduce((sum, s) => sum + s.packages.length, 0);
    return {
      total: services.length,
      active: activeServices,
      inactive: services.length - activeServices,
      totalPackages,
    };
  }, [services]);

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
            Service &amp; Package Catalog
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Configure ELEVATE service lines, pricing packages in UGX, deliverables, and delivery timelines.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateService}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Service</span>
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Total Services</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-50 tabular-nums">
            {stats.total}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Active Offerings</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {stats.active}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Inactive Offerings</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-400 tabular-nums">
            {stats.inactive}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-4">
          <div className="text-xs font-medium text-slate-400">Pricing Packages</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-violet-300 tabular-nums">
            {stats.totalPackages}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search services or packages..."
              aria-label="Search services"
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

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by service category"
            className="h-10 rounded-xl border border-slate-800 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-800/80 bg-[#0D1120] p-1">
          {(['All', 'Active', 'Inactive'] as const).map((status) => (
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

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-white">Service catalog sync notice</p>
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

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200">
          <Loader2 className="h-4 w-4 animate-spin text-violet-400" aria-hidden="true" />
          <span>Loading service catalog from Firestore...</span>
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] px-6 py-14 text-center">
          <Briefcase className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            {services.length === 0
              ? 'No services configured yet'
              : 'No services match your filters'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            {services.length === 0
              ? 'Add your consulting services and UGX pricing packages to quickly populate quotations and pipeline opportunities.'
              : 'Adjust your search query or category filter.'}
          </p>
          {services.length === 0 && (
            <button
              type="button"
              onClick={onCreateService}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create First Service</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredServices.map((service) => {
            const isUpdating = Boolean(updatingIds[service.id]);
            return (
              <section
                key={service.id}
                className={`rounded-2xl border bg-[#0D1120] p-6 transition-colors ${
                  service.isActive
                    ? 'border-slate-800/80'
                    : 'border-slate-800/50 opacity-75'
                }`}
              >
                <div className="flex flex-col gap-4 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-bold text-slate-50">
                        {service.name}
                      </h2>
                      <span className="text-xs font-medium text-violet-300">
                        {service.category}
                      </span>
                      <span
                        className={`text-xs font-mono ${
                          service.isActive ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {service.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    {service.description && (
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-400 max-w-3xl">
                        {service.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => onToggleActive(service)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-300 hover:border-violet-500/40 hover:text-white disabled:opacity-50"
                    >
                      <Power className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{service.isActive ? 'Deactivate' : 'Activate'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditService(service)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-300 hover:border-violet-500/40 hover:text-white"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteService(service)}
                      aria-label={`Delete service ${service.name}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Package Grid */}
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {service.packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className={`flex flex-col justify-between rounded-xl border p-4 ${
                        pkg.isActive
                          ? 'border-slate-800 bg-[#070913]'
                          : 'border-slate-800/60 bg-[#070913]/50 opacity-65'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Package
                              className="h-4 w-4 shrink-0 text-violet-400"
                              aria-hidden="true"
                            />
                            <h3 className="text-sm font-semibold text-slate-100 truncate">
                              {pkg.name}
                            </h3>
                          </div>
                          {!pkg.isActive && (
                            <span className="text-[11px] font-mono text-slate-500">
                              Paused
                            </span>
                          )}
                        </div>

                        <div className="mt-3 font-mono text-xl font-bold text-slate-50 tabular-nums">
                          {formatCurrency(pkg.priceUgx, 'UGX')}
                        </div>

                        {pkg.deliveryTimeline && (
                          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400">
                            <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                            <span>Timeline: {pkg.deliveryTimeline}</span>
                          </div>
                        )}

                        {pkg.features.length > 0 && (
                          <ul className="mt-3 space-y-1.5 border-t border-slate-800/80 pt-3">
                            {pkg.features.map((feat, idx) => (
                              <li
                                key={idx}
                                className="flex items-start gap-2 text-xs text-slate-300"
                              >
                                <CheckCircle2
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400/80"
                                  aria-hidden="true"
                                />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
