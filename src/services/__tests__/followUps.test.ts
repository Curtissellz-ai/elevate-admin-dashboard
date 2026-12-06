import { describe, expect, it } from 'vitest';
import {
  extractFollowUpsFromTasks,
  formatTaskWithFollowUpMeta,
  formatTime24ToDisplay,
  isFollowUpDueToday,
  isFollowUpOverdue,
  isFollowUpUpcoming,
  isValidTimeString,
  mapTaskToFollowUpItem,
  parseTaskFollowUpMeta,
  sortFollowUps,
  stripFollowUpMeta,
  validateFollowUpInput,
} from '@/src/services/followUps';
import { createMockFollowUp, createMockTask } from '@/src/test/factories';
import type { FollowUpInput } from '@/src/types/automation';

function buildValidFollowUpInput(
  overrides: Partial<FollowUpInput> = {},
): FollowUpInput {
  return {
    title: 'Call Kampala Labs CEO',
    notes: 'Discuss phase 1 proposal.',
    clientId: 'cli_1',
    projectId: null,
    inquiryId: null,
    priority: 'High',
    status: 'To Do',
    dueDate: '2026-11-16',
    dueTime: '14:30',
    ...overrides,
  };
}

describe('followUps service pure helpers', () => {
  describe('isValidTimeString & formatTime24ToDisplay', () => {
    it('validates 24-hour HH:MM strings and formats 12-hour display labels', () => {
      expect(isValidTimeString('00:00')).toBe(true);
      expect(isValidTimeString('23:59')).toBe(true);
      expect(isValidTimeString('24:00')).toBe(false);
      expect(isValidTimeString('9:30')).toBe(false);

      expect(formatTime24ToDisplay('00:15')).toBe('12:15 AM');
      expect(formatTime24ToDisplay('09:05')).toBe('9:05 AM');
      expect(formatTime24ToDisplay('12:00')).toBe('12:00 PM');
      expect(formatTime24ToDisplay('15:45')).toBe('3:45 PM');
      expect(formatTime24ToDisplay('bad')).toBe('');
    });
  });

  describe('follow-up metadata packing, parsing & 4000-char cap', () => {
    it('round-trips structured metadata without exposing tokens in cleanNotes', () => {
      const packed = formatTaskWithFollowUpMeta('Confirm kickoff date.', {
        dueTime: '09:30',
        inquiryId: 'inq_12',
        invoiceId: 'inv_3',
        sourceKind: 'invoice',
        dedupeKey: 'fu_inv_inv_3',
      });

      expect(packed).toContain('[[ELEVATE_FU:');
      expect(stripFollowUpMeta(packed)).toBe('Confirm kickoff date.');

      const parsed = parseTaskFollowUpMeta(packed);
      expect(parsed).toEqual({
        cleanNotes: 'Confirm kickoff date.',
        meta: {
          isFollowUp: true,
          dueTime: '09:30',
          inquiryId: 'inq_12',
          invoiceId: 'inv_3',
          sourceKind: 'invoice',
          dedupeKey: 'fu_inv_inv_3',
        },
      });
    });

    it('truncates oversized notes so packed task description stays <= 4000 chars and marker remains intact', () => {
      const longNotes = 'A'.repeat(4200);
      const packed = formatTaskWithFollowUpMeta(longNotes, {
        dueTime: '10:00',
        inquiryId: 'inq_big',
        invoiceId: null,
        sourceKind: 'inquiry',
        dedupeKey: 'fu_inq_inq_big',
      });

      expect(packed.length).toBeLessThanOrEqual(4000);
      const parsed = parseTaskFollowUpMeta(packed);
      expect(parsed.meta.isFollowUp).toBe(true);
      expect(parsed.meta.inquiryId).toBe('inq_big');
      expect(parsed.meta.dueTime).toBe('10:00');
    });

    it('returns non-follow-up metadata cleanly when marker is absent or malformed', () => {
      expect(parseTaskFollowUpMeta('Plain task notes').meta.isFollowUp).toBe(
        false,
      );
      expect(
        parseTaskFollowUpMeta('Broken [[ELEVATE_FU:time=09:00').meta.isFollowUp,
      ).toBe(false);
      expect(
        formatTaskWithFollowUpMeta('', {
          dueTime: '',
          inquiryId: null,
          invoiceId: null,
          sourceKind: 'manual',
          dedupeKey: null,
        }),
      ).toBe('[[ELEVATE_FU:source=manual]]');
    });
  });

  describe('mapTaskToFollowUpItem, extractFollowUpsFromTasks & sortFollowUps', () => {
    it('extracts marker-backed tasks and "Follow up:" legacy titles while ignoring regular tasks', () => {
      const markedTask = createMockTask({
        id: 't_marked',
        title: 'Discovery Call',
        description: formatTaskWithFollowUpMeta('Call note', {
          dueTime: '11:00',
          inquiryId: 'inq_1',
          invoiceId: null,
          sourceKind: 'inquiry',
          dedupeKey: 'fu_inq_inq_1',
        }),
        clientId: null,
        dueDate: '2026-11-18',
      });

      const titleFallbackTask = createMockTask({
        id: 't_title',
        title: 'Follow up: Check proposal status',
        description: 'Plain text description',
        clientId: 'cli_9',
        dueDate: '2026-11-16',
      });

      const regularTask = createMockTask({
        id: 't_regular',
        title: 'Deploy staging build',
        description: 'Internal milestone',
      });

      expect(mapTaskToFollowUpItem(regularTask)).toBeNull();

      const extracted = extractFollowUpsFromTasks([
        markedTask,
        regularTask,
        titleFallbackTask,
      ]);
      expect(extracted.map((f) => f.id)).toEqual(['t_title', 't_marked']);
      expect(extracted[0].sourceKind).toBe('client');
      expect(extracted[1].dueTime).toBe('11:00');
    });

    it('sorts active follow-ups before completed ones, then earliest dueDate and dueTime', () => {
      const sorted = sortFollowUps([
        createMockFollowUp({
          id: 'done',
          status: 'Completed',
          dueDate: '2026-11-01',
        }),
        createMockFollowUp({
          id: 'later_time',
          status: 'To Do',
          dueDate: '2026-11-10',
          dueTime: '15:00',
        }),
        createMockFollowUp({
          id: 'earlier_time',
          status: 'To Do',
          dueDate: '2026-11-10',
          dueTime: '08:30',
        }),
      ]);
      expect(sorted.map((s) => s.id)).toEqual([
        'earlier_time',
        'later_time',
        'done',
      ]);
    });
  });

  describe('validateFollowUpInput', () => {
    it('accepts valid input and enforces required link target, date, time, and note length', () => {
      expect(validateFollowUpInput(buildValidFollowUpInput())).toEqual({});

      const errors = validateFollowUpInput(
        buildValidFollowUpInput({
          title: '',
          clientId: null,
          inquiryId: null,
          dueDate: '2026-02-30',
          dueTime: '25:99',
          notes: 'n'.repeat(3601),
        }),
      );
      expect(errors.title).toBeDefined();
      expect(errors.target).toBeDefined();
      expect(errors.dueDate).toBeDefined();
      expect(errors.dueTime).toBeDefined();
      expect(errors.notes).toBeDefined();
    });
  });

  describe('isFollowUpOverdue, isFollowUpDueToday & isFollowUpUpcoming', () => {
    const fixedNow = new Date(2026, 10, 15, 14, 0, 0); // 2026-11-15 14:00

    it('evaluates date and intraday time boundaries accurately', () => {
      expect(
        isFollowUpOverdue(
          { dueDate: '2026-11-14', dueTime: '', status: 'To Do' },
          fixedNow,
        ),
      ).toBe(true);
      expect(
        isFollowUpOverdue(
          { dueDate: '2026-11-15', dueTime: '13:59', status: 'To Do' },
          fixedNow,
        ),
      ).toBe(true);
      expect(
        isFollowUpOverdue(
          { dueDate: '2026-11-15', dueTime: '14:00', status: 'To Do' },
          fixedNow,
        ),
      ).toBe(false);
      expect(
        isFollowUpOverdue(
          { dueDate: '2026-11-15', dueTime: '16:00', status: 'To Do' },
          fixedNow,
        ),
      ).toBe(false);
      expect(
        isFollowUpOverdue(
          { dueDate: '2026-11-10', dueTime: '', status: 'Completed' },
          fixedNow,
        ),
      ).toBe(false);

      expect(
        isFollowUpDueToday(
          { dueDate: '2026-11-15', status: 'To Do' },
          fixedNow,
        ),
      ).toBe(true);
      expect(
        isFollowUpDueToday(
          { dueDate: '2026-11-15', status: 'Completed' },
          fixedNow,
        ),
      ).toBe(false);

      expect(
        isFollowUpUpcoming(
          { dueDate: '2026-11-15', dueTime: '16:00', status: 'To Do' },
          fixedNow,
        ),
      ).toBe(true);
      expect(
        isFollowUpUpcoming(
          { dueDate: '2026-11-14', dueTime: '', status: 'To Do' },
          fixedNow,
        ),
      ).toBe(false);
    });
  });
});
