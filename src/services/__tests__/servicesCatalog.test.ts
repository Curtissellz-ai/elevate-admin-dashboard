import { describe, expect, it } from 'vitest';
import {
  normalizeServiceCategory,
  sanitizeServicePackages,
  validateServiceInput,
} from '@/src/services/servicesCatalog';
import { createMockServicePackage } from '@/src/test/factories';
import { SERVICE_CATEGORIES, type ServiceInput } from '@/src/types/service';

function buildValidServiceInput(
  overrides: Partial<ServiceInput> = {},
): ServiceInput {
  return {
    name: 'Custom Web Platform',
    category: 'Web & App Systems',
    description: 'Full-stack web portals.',
    isActive: true,
    packages: [createMockServicePackage()],
    ...overrides,
  };
}

describe('servicesCatalog service pure helpers', () => {
  describe('normalizeServiceCategory', () => {
    it('trims valid strings and falls back to the primary default category', () => {
      expect(normalizeServiceCategory('  Advisory  ')).toBe('Advisory');
      expect(normalizeServiceCategory('')).toBe(SERVICE_CATEGORIES[0]);
      expect(normalizeServiceCategory(null)).toBe(SERVICE_CATEGORIES[0]);
    });
  });

  describe('sanitizeServicePackages', () => {
    it('rounds non-negative prices, trims names/timelines, filters blank features, and assigns fallback ID', () => {
      const sanitized = sanitizeServicePackages([
        {
          id: '  ',
          name: '  Starter  ',
          priceUgx: -100,
          deliveryTimeline: ' 2 weeks ',
          features: [' Feature A ', '  ', 'Feature B'],
          isActive: true,
        },
        {
          id: 'pkg_custom',
          name: 'Pro',
          priceUgx: 1250000.6,
          deliveryTimeline: '4 weeks',
          features: ['SLA'],
          isActive: false,
        },
      ]);

      expect(sanitized[0].id).toMatch(/^pkg_1_/);
      expect(sanitized[0].name).toBe('Starter');
      expect(sanitized[0].priceUgx).toBe(0);
      expect(sanitized[0].deliveryTimeline).toBe('2 weeks');
      expect(sanitized[0].features).toEqual(['Feature A', 'Feature B']);
      expect(sanitized[1].priceUgx).toBe(1250001);
      expect(sanitized[1].isActive).toBe(false);
    });
  });

  describe('validateServiceInput', () => {
    it('accepts valid service definitions and enforces package/feature caps', () => {
      expect(validateServiceInput(buildValidServiceInput())).toEqual({});

      expect(
        validateServiceInput(buildValidServiceInput({ packages: [] })).packages,
      ).toContain('at least one');

      expect(
        validateServiceInput(
          buildValidServiceInput({
            packages: Array.from({ length: 26 }, (_, i) =>
              createMockServicePackage({ id: `p_${i}` }),
            ),
          }),
        ).packages,
      ).toContain('25');

      expect(
        validateServiceInput(
          buildValidServiceInput({
            packages: [
              createMockServicePackage({
                features: Array.from({ length: 31 }, (_, i) => `Feat ${i}`),
              }),
            ],
          }),
        ).packages,
      ).toContain('30');

      expect(
        validateServiceInput(
          buildValidServiceInput({
            packages: [createMockServicePackage({ priceUgx: -1 })],
          }),
        ).packages,
      ).toBeDefined();
    });
  });
});
