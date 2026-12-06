import { describe, expect, it } from 'vitest';
import {
  buildConvertedClientDocId,
  validateClientInput,
} from '@/src/services/clients';
import type { ClientInput } from '@/src/types/client';

function buildValidClientInput(
  overrides: Partial<ClientInput> = {},
): ClientInput {
  return {
    fullName: 'Grace Namukasa',
    email: 'grace@kampalalabs.co.ug',
    phone: '+256 700 123456',
    businessName: 'Kampala Labs Ltd',
    notes: 'Converted client.',
    sourceInquiryId: null,
    ...overrides,
  };
}

describe('clients service pure helpers', () => {
  describe('validateClientInput', () => {
    it('accepts valid client input including optional blank businessName, phone, and notes', () => {
      expect(validateClientInput(buildValidClientInput())).toEqual({});
      expect(
        validateClientInput(
          buildValidClientInput({
            businessName: '',
            phone: '',
            notes: '',
          }),
        ),
      ).toEqual({});
    });

    it('rejects missing or invalid fullName and email', () => {
      const errors = validateClientInput(
        buildValidClientInput({
          fullName: '   ',
          email: 'not-an-email',
        }),
      );
      expect(errors.fullName).toBeDefined();
      expect(errors.email).toBeDefined();
    });

    it('enforces maximum field character limits', () => {
      const errors = validateClientInput(
        buildValidClientInput({
          fullName: 'a'.repeat(121),
          email: `${'a'.repeat(245)}@example.com`,
          businessName: 'b'.repeat(121),
          phone: '1'.repeat(41),
          notes: 'n'.repeat(4001),
        }),
      );
      expect(errors.fullName).toBeDefined();
      expect(errors.email).toBeDefined();
      expect(errors.businessName).toBeDefined();
      expect(errors.phone).toBeDefined();
      expect(errors.notes).toBeDefined();
    });
  });

  describe('buildConvertedClientDocId', () => {
    it('builds deterministic inq_<id> document ID with trimmed inquiry ID', () => {
      expect(buildConvertedClientDocId('abc123')).toBe('inq_abc123');
      expect(buildConvertedClientDocId('  xyz_9  ')).toBe('inq_xyz_9');
    });
  });
});
