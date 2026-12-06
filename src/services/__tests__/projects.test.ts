import { describe, expect, it } from 'vitest';
import {
  computeProjectStats,
  isValidIsoDateString,
  normalizeIsoDateField,
  normalizeProjectStatus,
  validateProjectInput,
} from '@/src/services/projects';
import { createMockProject } from '@/src/test/factories';
import type { ProjectInput } from '@/src/types/project';

function buildValidProjectInput(
  overrides: Partial<ProjectInput> = {},
): ProjectInput {
  return {
    clientId: 'cli_1',
    projectName: 'Operations Dashboard',
    description: 'Build phase 1 portal.',
    serviceType: 'Web & App Systems',
    status: 'In Progress',
    startDate: '2026-11-01',
    dueDate: '2026-12-01',
    ...overrides,
  };
}

describe('projects service pure helpers', () => {
  describe('isValidIsoDateString & normalizeIsoDateField', () => {
    it('validates real calendar dates including leap years and rejects nonexistent dates', () => {
      expect(isValidIsoDateString('')).toBe(true);
      expect(isValidIsoDateString('2024-02-29')).toBe(true);
      expect(isValidIsoDateString('2026-02-29')).toBe(false);
      expect(isValidIsoDateString('2026-04-31')).toBe(false);
      expect(isValidIsoDateString('2026-13-01')).toBe(false);
      expect(isValidIsoDateString('15-11-2026')).toBe(false);
    });

    it('trims valid ISO strings and clears malformed strings', () => {
      expect(normalizeIsoDateField(' 2026-11-15 ')).toBe('2026-11-15');
      expect(normalizeIsoDateField('   ')).toBe('');
      expect(normalizeIsoDateField('11/15/2026')).toBe('');
    });
  });

  describe('normalizeProjectStatus', () => {
    it('maps status aliases and defaults invalid values to Pending', () => {
      expect(normalizeProjectStatus('in_progress')).toBe('In Progress');
      expect(normalizeProjectStatus('under-review')).toBe('Under Review');
      expect(normalizeProjectStatus('done')).toBe('Completed');
      expect(normalizeProjectStatus('other')).toBe('Pending');
      expect(normalizeProjectStatus(undefined)).toBe('Pending');
    });
  });

  describe('validateProjectInput', () => {
    it('accepts valid project input and blank optional dates', () => {
      expect(validateProjectInput(buildValidProjectInput())).toEqual({});
      expect(
        validateProjectInput(
          buildValidProjectInput({ startDate: '', dueDate: '', description: '' }),
        ),
      ).toEqual({});
    });

    it('rejects missing client/name/serviceType, invalid dates, and dueDate earlier than startDate', () => {
      const errors = validateProjectInput(
        buildValidProjectInput({
          clientId: ' ',
          projectName: '',
          serviceType: '',
          startDate: '2026-12-10',
          dueDate: '2026-12-01',
        }),
      );
      expect(errors.clientId).toBeDefined();
      expect(errors.projectName).toBeDefined();
      expect(errors.serviceType).toBeDefined();
      expect(errors.dueDate).toContain('earlier');

      const badDates = validateProjectInput(
        buildValidProjectInput({
          startDate: '2026-02-30',
          dueDate: 'bad',
        }),
      );
      expect(badDates.startDate).toBeDefined();
      expect(badDates.dueDate).toBeDefined();
    });
  });

  describe('computeProjectStats', () => {
    it('counts pending, inProgress, underReview, active (inProgress + underReview), and completed', () => {
      const stats = computeProjectStats([
        createMockProject({ status: 'Pending' }),
        createMockProject({ status: 'In Progress' }),
        createMockProject({ status: 'In Progress' }),
        createMockProject({ status: 'Under Review' }),
        createMockProject({ status: 'Completed' }),
      ]);
      expect(stats).toEqual({
        total: 5,
        active: 3,
        completed: 1,
        pending: 1,
        underReview: 1,
        inProgress: 2,
      });
    });
  });
});
