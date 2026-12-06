import { auth, AUTHORIZED_ADMIN_UID } from '../lib/firebase';
import type { Inquiry } from '../types/inquiry';

const FORMULA_PREFIX_PATTERN = /^[\t\r ]*[=+\-@]|^[\t\r]/;

/**
 * Escapes a single CSV field according to RFC 4180 and neutralizes
 * spreadsheet formula prefixes (=, +, -, @, tab, CR) on untrusted text.
 */
export function escapeCsvValue(value: string | null | undefined): string {
  const raw = value ?? '';
  const sanitized = FORMULA_PREFIX_PATTERN.test(raw) ? `'${raw}` : raw;
  const needsQuoting = /[",\r\n]/.test(sanitized) || /^\s|\s$/.test(sanitized);
  const escaped = sanitized.replace(/"/g, '""');
  return needsQuoting ? `"${escaped}"` : escaped;
}

export function formatCsvSubmissionDate(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toISOString();
}

export function buildCsvFilename(referenceDate = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `elevate-inquiries-${year}-${month}-${day}.csv`;
}

export function serializeInquiriesToCsv(inquiries: Inquiry[]): string {
  const headers = [
    'Name',
    'Email',
    'Business',
    'Message',
    'Submission Date',
    'Status',
  ];

  const rows = inquiries.map((inquiry) =>
    [
      escapeCsvValue(inquiry.name),
      escapeCsvValue(inquiry.email),
      escapeCsvValue(inquiry.business),
      escapeCsvValue(inquiry.message),
      escapeCsvValue(formatCsvSubmissionDate(inquiry.createdAt)),
      escapeCsvValue(inquiry.status),
    ].join(','),
  );

  // Prefix UTF-8 BOM so spreadsheet software preserves Unicode characters cleanly
  return `\uFEFF${[headers.join(','), ...rows].join('\r\n')}`;
}

export function exportInquiriesToCsv(inquiries: Inquiry[]): string {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error(
      'Unauthorized: Only the authorized administrator can export inquiries.',
    );
  }

  const csvContent = serializeInquiriesToCsv(inquiries);
  const filename = buildCsvFilename();
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.setAttribute('download', filename);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return filename;
}
