import { auth, AUTHORIZED_ADMIN_UID, firebaseConfig } from '../lib/firebase';
import type { ClientActivity } from '../types/activity';
import type { MarketingCampaign } from '../types/campaign';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';
import type { Invoice, PaymentRecord } from '../types/invoice';
import type { Opportunity } from '../types/opportunity';
import type { Project } from '../types/project';
import type { Quotation } from '../types/quotation';
import type { ServiceItem } from '../types/service';
import type { TaskItem } from '../types/task';

export const WORKSPACE_BACKUP_SCHEMA_VERSION = 'elevate-workspace-backup-v1' as const;

export const WORKSPACE_BACKUP_COLLECTION_KEYS = [
  'inquiries',
  'clients',
  'projects',
  'invoices',
  'payments',
  'tasks',
  'clientActivities',
  'services',
  'opportunities',
  'quotations',
  'campaigns',
] as const;

export type WorkspaceBackupCollectionKey =
  (typeof WORKSPACE_BACKUP_COLLECTION_KEYS)[number];

export interface WorkspaceBackupInput {
  inquiries: Inquiry[];
  clients: Client[];
  projects: Project[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  tasks: TaskItem[];
  clientActivities: ClientActivity[];
  services: ServiceItem[];
  opportunities: Opportunity[];
  quotations: Quotation[];
  campaigns: MarketingCampaign[];
}

export interface WorkspaceBackupDocument {
  schemaVersion: typeof WORKSPACE_BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  projectId: string;
  exportedByUid: string;
  totalRecords: number;
  counts: Record<WorkspaceBackupCollectionKey, number>;
  collections: WorkspaceBackupInput;
}

export interface WorkspaceBackupExportResult {
  filename: string;
  totalRecords: number;
  counts: Record<WorkspaceBackupCollectionKey, number>;
}

export function buildWorkspaceBackupFilename(referenceDate = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `elevate-workspace-backup-${year}-${month}-${day}.json`;
}

function serializeDatesSafe<T>(value: T): T {
  if (value instanceof Date) {
    return (Number.isNaN(value.getTime()) ? null : value.toISOString()) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => serializeDatesSafe(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = serializeDatesSafe(v);
    }
    return out as T;
  }
  return value;
}

export function buildWorkspaceBackupPayload(
  data: WorkspaceBackupInput,
  options?: {
    exportedAt?: Date;
    projectId?: string;
    exportedByUid?: string;
  },
): WorkspaceBackupDocument {
  const counts: Record<WorkspaceBackupCollectionKey, number> = {
    inquiries: data.inquiries.length,
    clients: data.clients.length,
    projects: data.projects.length,
    invoices: data.invoices.length,
    payments: data.payments.length,
    tasks: data.tasks.length,
    clientActivities: data.clientActivities.length,
    services: data.services.length,
    opportunities: data.opportunities.length,
    quotations: data.quotations.length,
    campaigns: data.campaigns.length,
  };

  const totalRecords = WORKSPACE_BACKUP_COLLECTION_KEYS.reduce(
    (sum, key) => sum + counts[key],
    0,
  );

  return {
    schemaVersion: WORKSPACE_BACKUP_SCHEMA_VERSION,
    exportedAt: (options?.exportedAt ?? new Date()).toISOString(),
    projectId: options?.projectId || String(firebaseConfig.projectId || 'elevate-business-system'),
    exportedByUid: options?.exportedByUid || auth.currentUser?.uid || '',
    totalRecords,
    counts,
    collections: serializeDatesSafe(data),
  };
}

export function serializeWorkspaceBackup(
  data: WorkspaceBackupInput,
  options?: {
    exportedAt?: Date;
    projectId?: string;
    exportedByUid?: string;
  },
): string {
  return JSON.stringify(buildWorkspaceBackupPayload(data, options), null, 2);
}

export function validateWorkspaceBackupPayload(rawJson: string): {
  valid: boolean;
  error: string | null;
  totalRecords: number;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'Backup payload is not valid JSON.', totalRecords: 0 };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Backup payload must be a JSON object.', totalRecords: 0 };
  }

  const doc = parsed as Partial<WorkspaceBackupDocument>;
  if (doc.schemaVersion !== WORKSPACE_BACKUP_SCHEMA_VERSION) {
    return {
      valid: false,
      error: `Unsupported backup schemaVersion: ${String(doc.schemaVersion ?? 'missing')}.`,
      totalRecords: 0,
    };
  }

  if (!doc.collections || typeof doc.collections !== 'object') {
    return { valid: false, error: 'Backup payload is missing collections object.', totalRecords: 0 };
  }

  let computedTotal = 0;
  const collectionsMap = doc.collections as unknown as Record<string, unknown>;
  for (const key of WORKSPACE_BACKUP_COLLECTION_KEYS) {
    const items = collectionsMap[key];
    if (!Array.isArray(items)) {
      return {
        valid: false,
        error: `Backup collection "${key}" must be an array.`,
        totalRecords: 0,
      };
    }
    if (doc.counts && typeof doc.counts[key] === 'number' && doc.counts[key] !== items.length) {
      return {
        valid: false,
        error: `Count mismatch for collection "${key}" (expected ${doc.counts[key]}, got ${items.length}).`,
        totalRecords: 0,
      };
    }
    computedTotal += items.length;
  }

  if (typeof doc.totalRecords === 'number' && doc.totalRecords !== computedTotal) {
    return {
      valid: false,
      error: `Total record count mismatch (expected ${doc.totalRecords}, got ${computedTotal}).`,
      totalRecords: 0,
    };
  }

  return { valid: true, error: null, totalRecords: computedTotal };
}

export function exportWorkspaceBackupJson(
  data: WorkspaceBackupInput,
): WorkspaceBackupExportResult {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error(
      'Unauthorized: Only the authorized administrator can export a full workspace backup.',
    );
  }

  const payload = buildWorkspaceBackupPayload(data, {
    exportedByUid: currentUser.uid,
    projectId: String(firebaseConfig.projectId || 'elevate-business-system'),
  });
  const jsonContent = JSON.stringify(payload, null, 2);
  const filename = buildWorkspaceBackupFilename();
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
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

  return {
    filename,
    totalRecords: payload.totalRecords,
    counts: payload.counts,
  };
}
