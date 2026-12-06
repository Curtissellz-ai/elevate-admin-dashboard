import { describe, expect, it } from 'vitest';
import {
  isTaskOverdue,
  isTaskUpcoming,
  normalizeTaskPriority,
  normalizeTaskStatus,
  validateTaskInput,
} from '@/src/services/tasks';
import { createMockTask } from '@/src/test/factories';
import type { TaskInput } from '@/src/types/task';

function buildValidTaskInput(overrides: Partial<TaskInput> = {}): TaskInput {
  return {
    title: 'Prepare deployment checklist',
    description: 'Verify production build steps.',
    clientId: 'cli_1',
    projectId: null,
    priority: 'Medium',
    status: 'To Do',
    startDate: '2026-11-10',
    dueDate: '2026-11-18',
    ...overrides,
  };
}

describe('tasks service pure helpers', () => {
  const fixedNow = new Date(2026, 10, 15, 10, 0, 0); // 2026-11-15

  describe('normalizeTaskPriority & normalizeTaskStatus', () => {
    it('normalizes priorities and statuses case-insensitively with defaults', () => {
      expect(normalizeTaskPriority('HIGH')).toBe('High');
      expect(normalizeTaskPriority('low')).toBe('Low');
      expect(normalizeTaskPriority('other')).toBe('Medium');

      expect(normalizeTaskStatus('in_progress')).toBe('In Progress');
      expect(normalizeTaskStatus('done')).toBe('Completed');
      expect(normalizeTaskStatus(undefined)).toBe('To Do');
    });
  });

  describe('validateTaskInput', () => {
    it('accepts valid task input and rejects missing title, oversized description, invalid dates, and dueDate < startDate', () => {
      expect(validateTaskInput(buildValidTaskInput())).toEqual({});

      const errors = validateTaskInput(
        buildValidTaskInput({
          title: ' ',
          description: 'd'.repeat(4001),
          startDate: '2026-11-20',
          dueDate: '2026-11-10',
        }),
      );
      expect(errors.title).toBeDefined();
      expect(errors.description).toBeDefined();
      expect(errors.dueDate).toContain('earlier');

      const badDate = validateTaskInput(
        buildValidTaskInput({
          startDate: '2026-02-30',
          dueDate: 'invalid',
        }),
      );
      expect(badDate.startDate).toBeDefined();
      expect(badDate.dueDate).toBeDefined();
    });
  });

  describe('isTaskOverdue & isTaskUpcoming', () => {
    it('detects overdue and upcoming windows while exempting Completed tasks', () => {
      const overdue = createMockTask({
        dueDate: '2026-11-14',
        status: 'In Progress',
      });
      const dueToday = createMockTask({
        dueDate: '2026-11-15',
        status: 'To Do',
      });
      const upcoming = createMockTask({
        dueDate: '2026-11-22',
        status: 'To Do',
      });
      const completedPast = createMockTask({
        dueDate: '2026-11-01',
        status: 'Completed',
      });

      expect(isTaskOverdue(overdue, fixedNow)).toBe(true);
      expect(isTaskOverdue(dueToday, fixedNow)).toBe(false);
      expect(isTaskOverdue(completedPast, fixedNow)).toBe(false);

      expect(isTaskUpcoming(dueToday, 7, fixedNow)).toBe(true);
      expect(isTaskUpcoming(upcoming, 7, fixedNow)).toBe(true);
      expect(isTaskUpcoming(overdue, 7, fixedNow)).toBe(false);
      expect(isTaskUpcoming(completedPast, 7, fixedNow)).toBe(false);
    });
  });
});
