import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildAutoInquiryFollowUpDocId,
  buildAutoInvoiceFollowUpDocId,
  buildNotificationFeed,
  getDismissedAutoInquiryIds,
  markAutoInquiryDismissed,
} from '@/src/services/automation';
import { DEFAULT_AUTOMATION_CONFIG, evaluateInquiryIntelligence } from '@/src/services/leadIntelligence';
import {
  createMockClient,
  createMockFollowUp,
  createMockInquiry,
  createMockInvoice,
  createMockTask,
} from '@/src/test/factories';

describe('automation service pure helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('deterministic follow-up document ID builders', () => {
    it('builds fu_inq_<id> and fu_inv_<id> with trimmed identifiers', () => {
      expect(buildAutoInquiryFollowUpDocId(' inq_42 ')).toBe('fu_inq_inq_42');
      expect(buildAutoInvoiceFollowUpDocId(' inv_9 ')).toBe('fu_inv_inv_9');
    });
  });

  describe('getDismissedAutoInquiryIds & markAutoInquiryDismissed', () => {
    it('handles missing window safely and persists/recovers dismissed inquiry IDs', () => {
      expect(getDismissedAutoInquiryIds().size).toBe(0);

      vi.stubGlobal('window', { localStorage: globalThis.localStorage });
      markAutoInquiryDismissed('inq_1');
      markAutoInquiryDismissed('inq_2');
      markAutoInquiryDismissed('');

      const set = getDismissedAutoInquiryIds();
      expect(set.has('inq_1')).toBe(true);
      expect(set.has('inq_2')).toBe(true);
      expect(set.size).toBe(2);

      globalThis.localStorage.setItem(
        'elevate_dismissed_auto_inquiry_fu_v1',
        '{corrupt',
      );
      expect(getDismissedAutoInquiryIds().size).toBe(0);
    });
  });

  describe('buildNotificationFeed', () => {
    const fixedNow = new Date(2026, 10, 15, 14, 0, 0); // 2026-11-15 14:00

    it('emits notifications across all 5 sources, avoids double-counting follow-up tasks, and sorts urgent -> warning -> info', () => {
      const client = createMockClient({
        id: 'cli_1',
        fullName: 'Grace Namukasa',
        sourceInquiryId: 'inq_old',
        createdAt: new Date(2026, 10, 12, 10, 0, 0), // 3 days ago -> recent conversion info
      });

      const inqSlaHigh = createMockInquiry({
        id: 'inq_sla',
        name: 'High SLA Lead',
        business: 'Nile Corp',
        email: 'cto@nilecorp.com',
        message:
          'Urgent enterprise ERP and workflow integration quote needed asap with approved budget and timeline.',
        status: 'Pending',
        createdAt: new Date(2026, 10, 13, 10, 0, 0), // >48h ago
      });

      const inqPendingHigh = createMockInquiry({
        id: 'inq_high_fresh',
        name: 'Fresh High Lead',
        business: 'Savannah Tech',
        email: 'founder@savannahtech.co.ug',
        message:
          'We need an enterprise CRM portal quote and proposal urgently for Q1 launch.',
        status: 'Pending',
        createdAt: new Date(2026, 10, 15, 11, 0, 0), // 3h ago (<24h SLA)
      });

      const leadIntelMap = new Map([
        [
          inqSlaHigh.id,
          evaluateInquiryIntelligence(inqSlaHigh, {
            linkedClient: null,
            activeFollowUps: [],
            config: DEFAULT_AUTOMATION_CONFIG,
            now: fixedNow,
          }),
        ],
        [
          inqPendingHigh.id,
          evaluateInquiryIntelligence(inqPendingHigh, {
            linkedClient: null,
            activeFollowUps: [],
            config: DEFAULT_AUTOMATION_CONFIG,
            now: fixedNow,
          }),
        ],
      ]);

      const fuOverdue = createMockFollowUp({
        id: 'fu_1',
        title: 'Call overdue prospect',
        clientId: 'cli_1',
        dueDate: '2026-11-14',
        dueTime: '09:00',
        status: 'To Do',
      });
      const fuToday = createMockFollowUp({
        id: 'fu_2',
        title: 'Send deck today',
        dueDate: '2026-11-15',
        dueTime: '17:00',
        status: 'To Do',
      });

      const overdueInvoice = createMockInvoice({
        id: 'inv_1',
        invoiceNumber: 'ELV-2026-0001',
        clientId: 'cli_1',
        status: 'Sent',
        total: 1000000,
        dueDate: '2026-11-10',
      });

      const tasks = [
        // Shares id with fuOverdue -> must NOT emit duplicate task notification
        createMockTask({
          id: 'fu_1',
          title: 'Call overdue prospect',
          dueDate: '2026-11-14',
          status: 'To Do',
        }),
        // Regular overdue task -> emits warning
        createMockTask({
          id: 'tsk_reg',
          title: 'Audit server logs',
          dueDate: '2026-11-13',
          status: 'To Do',
        }),
      ];

      const feed = buildNotificationFeed({
        followUps: [fuOverdue, fuToday],
        tasks,
        inquiries: [inqSlaHigh, inqPendingHigh],
        leadIntelMap,
        invoices: [overdueInvoice],
        payments: [],
        clients: [client],
        now: fixedNow,
      });

      const ids = feed.map((n) => n.id);
      expect(ids).toContain('notif_fu_overdue_fu_1');
      expect(ids).toContain('notif_fu_today_fu_2');
      expect(ids).toContain('notif_inq_unanswered_inq_sla');
      expect(ids).toContain('notif_inq_high_inq_high_fresh');
      expect(ids).toContain('notif_inv_overdue_inv_1');
      expect(ids).toContain('notif_task_overdue_tsk_reg');
      expect(ids).not.toContain('notif_task_overdue_fu_1');
      expect(ids).toContain('notif_conv_cli_1');

      // Strictly ordered urgent -> warning -> info
      const rank = { urgent: 0, warning: 1, info: 2 };
      for (let i = 1; i < feed.length; i += 1) {
        expect(rank[feed[i].severity]).toBeGreaterThanOrEqual(
          rank[feed[i - 1].severity],
        );
      }
    });
  });
});
