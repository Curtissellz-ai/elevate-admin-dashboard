import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createMockCampaign,
  createMockClient,
  createMockClientActivity,
  createMockInquiry,
  createMockInvoice,
  createMockOpportunity,
  createMockPayment,
  createMockProject,
  createMockQuotation,
  createMockService,
  createMockTask,
} from '@/src/test/factories';

const { mockAuth } = vi.hoisted(() => ({
  mockAuth: { currentUser: null as { uid: string } | null },
}));

vi.mock('@/src/lib/firebase', () => ({
  auth: mockAuth,
  AUTHORIZED_ADMIN_UID: 'QdOepojzpPV8cTB8jSqgU003lGL2',
  firebaseConfig: { projectId: 'elevate-business-system' },
}));

import {
  buildWorkspaceBackupFilename,
  exportWorkspaceBackupJson,
  serializeWorkspaceBackup,
  validateWorkspaceBackupPayload,
  WORKSPACE_BACKUP_COLLECTION_KEYS,
  WORKSPACE_BACKUP_SCHEMA_VERSION,
  type WorkspaceBackupInput,
} from '@/src/utils/workspaceBackup';

function createSampleWorkspace(): WorkspaceBackupInput {
  return {
    inquiries: [createMockInquiry({ id: 'inq_1' })],
    clients: [createMockClient({ id: 'cli_1' })],
    projects: [createMockProject({ id: 'proj_1' })],
    invoices: [createMockInvoice({ id: 'inv_1' })],
    payments: [createMockPayment({ id: 'pay_1' })],
    tasks: [createMockTask({ id: 'task_1' })],
    clientActivities: [createMockClientActivity({ id: 'act_1' })],
    services: [createMockService({ id: 'svc_1' })],
    opportunities: [createMockOpportunity({ id: 'opp_1' })],
    quotations: [createMockQuotation({ id: 'qt_1' })],
    campaigns: [createMockCampaign({ id: 'camp_1' })],
  };
}

describe('workspaceBackup utilities', () => {
  beforeEach(() => {
    mockAuth.currentUser = null;
  });

  it('builds deterministic dated backup filenames and serializes all 11 collections cleanly', () => {
    expect(buildWorkspaceBackupFilename(new Date(2026, 10, 30))).toBe(
      'elevate-workspace-backup-2026-11-30.json',
    );

    const raw = serializeWorkspaceBackup(createSampleWorkspace(), {
      exportedAt: new Date('2026-11-30T10:00:00.000Z'),
      projectId: 'elevate-business-system',
      exportedByUid: 'QdOepojzpPV8cTB8jSqgU003lGL2',
    });

    const parsed = JSON.parse(raw);
    expect(parsed.schemaVersion).toBe(WORKSPACE_BACKUP_SCHEMA_VERSION);
    expect(parsed.totalRecords).toBe(11);
    expect(Object.keys(parsed.collections)).toEqual(
      Array.from(WORKSPACE_BACKUP_COLLECTION_KEYS),
    );
    expect(parsed.collections.inquiries[0].id).toBe('inq_1');
    expect(raw).not.toContain('AIzaSy');

    expect(validateWorkspaceBackupPayload(raw)).toEqual({
      valid: true,
      error: null,
      totalRecords: 11,
    });
  });

  it('detects tampered, malformed, or count-mismatched backup payloads', () => {
    expect(validateWorkspaceBackupPayload('{bad json').valid).toBe(false);

    const raw = serializeWorkspaceBackup(createSampleWorkspace());
    const tampered = JSON.parse(raw);
    tampered.totalRecords = 999;
    expect(validateWorkspaceBackupPayload(JSON.stringify(tampered))).toEqual({
      valid: false,
      error: expect.stringMatching(/Total record count mismatch/i),
      totalRecords: 0,
    });

    const missingCol = JSON.parse(raw);
    delete missingCol.collections.quotations;
    expect(validateWorkspaceBackupPayload(JSON.stringify(missingCol))).toEqual({
      valid: false,
      error: expect.stringMatching(/quotations/i),
      totalRecords: 0,
    });
  });

  it('denies workspace backup export for unauthenticated or non-admin users', () => {
    expect(() => exportWorkspaceBackupJson(createSampleWorkspace())).toThrow(/Unauthorized/i);

    mockAuth.currentUser = { uid: 'non_admin_user_123' };
    expect(() => exportWorkspaceBackupJson(createSampleWorkspace())).toThrow(/Unauthorized/i);
  });

  it('triggers JSON download for the authorized administrator and cleans up object URL', () => {
    mockAuth.currentUser = { uid: 'QdOepojzpPV8cTB8jSqgU003lGL2' };

    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const originalDocument = globalThis.document;

    const clickSpy = vi.fn();
    const removeChildSpy = vi.fn();
    const appendChildSpy = vi.fn();
    const setAttributeSpy = vi.fn();
    const revokeSpy = vi.fn();

    URL.createObjectURL = vi.fn(() => 'blob:mock-backup-url');
    URL.revokeObjectURL = revokeSpy;
    (globalThis as { document: unknown }).document = {
      createElement: () => ({
        href: '',
        style: {},
        setAttribute: setAttributeSpy,
        click: clickSpy,
      }),
      body: {
        appendChild: appendChildSpy,
        removeChild: removeChildSpy,
      },
    };

    try {
      const result = exportWorkspaceBackupJson(createSampleWorkspace());
      expect(result.filename).toMatch(/^elevate-workspace-backup-\d{4}-\d{2}-\d{2}\.json$/);
      expect(result.totalRecords).toBe(11);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeSpy).toHaveBeenCalledWith('blob:mock-backup-url');
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      (globalThis as { document: unknown }).document = originalDocument;
    }
  });
});
