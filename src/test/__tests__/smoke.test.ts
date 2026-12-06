import { describe, expect, it } from 'vitest';
import { createMockInquiry, resetFactoryIds } from '@/src/test/factories';
import { formatCurrency } from '@/src/utils/formatters';

describe('Stage 1 testing infrastructure (unit environment)', () => {
  it('resolves @ alias, factories, and localStorage mock in node environment', () => {
    resetFactoryIds();
    const inquiry = createMockInquiry({ name: 'Test Lead' });

    expect(inquiry.id).toBe('inq_1');
    expect(inquiry.status).toBe('Pending');
    expect(formatCurrency(1500000, 'UGX')).toContain('1,500,000');

    globalThis.localStorage.setItem('elevate_smoke', 'ok');
    expect(globalThis.localStorage.getItem('elevate_smoke')).toBe('ok');
  });
});
