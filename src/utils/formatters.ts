import type { ProjectStatus } from '../types/project';

export function formatInquiryDate(date: Date | null): string {
  if (!date) {
    return 'Date unavailable';
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatInquiryDateTime(date: Date | null): string {
  if (!date) {
    return 'Submission timestamp unavailable';
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatCalendarDate(isoDate: string): string {
  if (!isoDate) {
    return 'Not set';
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return isoDate;
  }
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getTodayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isIsoDateBeforeToday(isoDate: string, now = new Date()): boolean {
  if (!isoDate) return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return false;
  return isoDate.trim() < getTodayIsoDate(now);
}

export function isUpcomingIsoDate(
  isoDate: string,
  daysAhead = 7,
  now = new Date(),
): boolean {
  if (!isoDate) return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return false;
  const todayIso = getTodayIsoDate(now);
  const futureDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead);
  const futureIso = getTodayIsoDate(futureDate);
  return isoDate.trim() >= todayIso && isoDate.trim() <= futureIso;
}

export function isProjectOverdue(
  dueDate: string,
  status: ProjectStatus,
  now = new Date(),
): boolean {
  if (!dueDate || status === 'Completed') {
    return false;
  }
  return isIsoDateBeforeToday(dueDate, now);
}

export function formatCurrency(amount: number, currency = 'UGX'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const code = (currency || 'UGX').trim().toUpperCase();
  try {
    return new Intl.NumberFormat('en-UG', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: code === 'UGX' ? 0 : 2,
    }).format(safeAmount);
  } catch {
    return `${code} ${safeAmount.toLocaleString('en-US', {
      maximumFractionDigits: 2,
    })}`;
  }
}

export function formatCompactCurrency(amount: number, currency = 'UGX'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const code = (currency || 'UGX').trim().toUpperCase();
  if (Math.abs(safeAmount) >= 1_000_000) {
    return `${code} ${(safeAmount / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(safeAmount) >= 1_000) {
    return `${code} ${(safeAmount / 1_000).toFixed(0)}K`;
  }
  return formatCurrency(safeAmount, code);
}
