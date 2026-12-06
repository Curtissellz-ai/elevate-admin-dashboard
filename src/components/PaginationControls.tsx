import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const DEFAULT_PAGE_SIZE = 50;

export function usePagination<T>(
  items: T[],
  resetDeps: ReadonlyArray<unknown> = [],
  pageSize = DEFAULT_PAGE_SIZE,
) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, resetDeps);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);

  const paginatedItems = useMemo(() => {
    if (totalItems <= pageSize) return items;
    const start = (currentPage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, totalItems, pageSize, currentPage]);

  return {
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems,
    setPage,
    hasPagination: totalItems > pageSize,
  };
}

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize?: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
}

export function PaginationControls({
  currentPage,
  totalPages,
  totalItems,
  pageSize = DEFAULT_PAGE_SIZE,
  itemLabel = 'records',
  onPageChange,
}: PaginationControlsProps) {
  if (totalItems <= pageSize || totalPages <= 1) {
    return null;
  }

  const startIndex = (currentPage - 1) * pageSize + 1;
  const endIndex = Math.min(currentPage * pageSize, totalItems);

  return (
    <nav
      aria-label={`${itemLabel} pagination`}
      className="flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-[#0D1120] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="text-xs text-slate-400 tabular-nums">
        Page{' '}
        <span className="font-mono font-semibold text-slate-200">
          {currentPage}
        </span>{' '}
        of{' '}
        <span className="font-mono font-semibold text-slate-200">
          {totalPages}
        </span>{' '}
        <span className="mx-1.5 text-slate-600" aria-hidden="true">
          ·
        </span>
        Rows{' '}
        <span className="font-mono text-slate-300">
          {startIndex}–{endIndex}
        </span>{' '}
        of{' '}
        <span className="font-mono text-slate-300">{totalItems}</span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          aria-label={`Previous ${itemLabel} page`}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Previous</span>
        </button>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          aria-label={`Next ${itemLabel} page`}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-800 bg-[#070913] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
