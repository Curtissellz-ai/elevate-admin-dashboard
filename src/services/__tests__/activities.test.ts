import { describe, expect, it } from 'vitest';
import {
  normalizeActivityType,
  validateActivityInput,
} from '@/src/services/activities';
import type { ClientActivityInput } from '@/src/types/activity';

function buildValidActivityInput(
  overrides: Partial<ClientActivityInput> = {},
): ClientActivityInput {
  return {
    clientId: 'cli_1',
    projectId: null,
    activityType: 'Meeting',
    description: 'Reviewed project milestones with stakeholder.',
    activityDate: '2026-11-15',
    ...overrides,
  };
}

describe('activities service pure helpers', () => {
  describe('normalizeActivityType', () => {
    it('matches known activity types case-insensitively and defaults to General Update', () => {
      expect(normalizeActivityType('phone call')).toBe('Phone Call');
      expect(normalizeActivityType('EMAIL FOLLOW-UP')).toBe('Email Follow-up');
      expect(normalizeActivityType('unknown')).toBe('General Update');
      expect(normalizeActivityType(null)).toBe('General Update');
    });
  });

  describe('validateActivityInput', () => {
    it('accepts valid activity input and rejects missing clientId, empty/long description, or bad date', () => {
      expect(validateActivityInput(buildValidActivityInput())).toEqual({});

      const errors = validateActivityInput(
        buildValidActivityInput({
          clientId: ' ',
          description: '',
          activityDate: '2026-02-30',
        }),
      );
      expect(errors.clientId).toBeDefined();
      expect(errors.description).toBeDefined();
      expect(errors.activityDate).toBeDefined();

      expect(
        validateActivityInput(
          buildValidActivityInput({ description: 'a'.repeat(4001) }),
        ).description,
      ).toBeDefined();
    });
  });
});
