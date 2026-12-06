import { describe, expect, it } from 'vitest';
import { createMockInquiry } from '@/src/test/factories';
import {
  buildCsvFilename,
  escapeCsvValue,
  formatCsvSubmissionDate,
  serializeInquiriesToCsv,
} from '@/src/utils/csvExport';

describe('csvExport utilities', () => {
  describe('escapeCsvValue', () => {
    it('returns plain strings unquoted and nullish values empty', () => {
      expect(escapeCsvValue('Kampala Labs')).toBe('Kampala Labs');
      expect(escapeCsvValue('')).toBe('');
      expect(escapeCsvValue(null)).toBe('');
      expect(escapeCsvValue(undefined)).toBe('');
    });

    it('quotes and escapes commas, double quotes, newlines, and leading/trailing spaces', () => {
      expect(escapeCsvValue('Acme, Ltd')).toBe('"Acme, Ltd"');
      expect(escapeCsvValue('Say "Hello"')).toBe('"Say ""Hello"""');
      expect(escapeCsvValue('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
      expect(escapeCsvValue('Line 1\r\nLine 2')).toBe('"Line 1\r\nLine 2"');
      expect(escapeCsvValue(' padded')).toBe('" padded"');
      expect(escapeCsvValue('padded ')).toBe('"padded "');
    });

    it('neutralizes spreadsheet formula prefixes to prevent formula execution', () => {
      expect(escapeCsvValue('=CMD|\'/C calc\'!A0')).toBe("'=CMD|'/C calc'!A0");
      expect(escapeCsvValue('=HYPERLINK("https://evil.test","Open")')).toBe(
        '"\'=HYPERLINK(""https://evil.test"",""Open"")"',
      );
      expect(escapeCsvValue('+1+1')).toBe("'+1+1");
      expect(escapeCsvValue('-100')).toBe("'-100");
      expect(escapeCsvValue('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
      expect(escapeCsvValue('  =1+1')).toBe("'  =1+1");
      expect(escapeCsvValue('\t=1+1')).toBe("'\t=1+1");
    });
  });

  describe('formatCsvSubmissionDate', () => {
    it('formats valid Date to ISO string and handles null or invalid Date', () => {
      const date = new Date('2026-11-15T08:30:00.000Z');
      expect(formatCsvSubmissionDate(date)).toBe('2026-11-15T08:30:00.000Z');
      expect(formatCsvSubmissionDate(null)).toBe('');
      expect(formatCsvSubmissionDate(new Date('invalid'))).toBe('');
    });
  });

  describe('buildCsvFilename', () => {
    it('builds zero-padded filename from reference date', () => {
      expect(buildCsvFilename(new Date(2026, 0, 7))).toBe(
        'elevate-inquiries-2026-01-07.csv',
      );
      expect(buildCsvFilename(new Date(2026, 10, 28))).toBe(
        'elevate-inquiries-2026-11-28.csv',
      );
    });
  });

  describe('serializeInquiriesToCsv', () => {
    it('prefixes UTF-8 BOM, outputs exact headers, and serializes rows with CRLF', () => {
      const inq = createMockInquiry({
        name: 'Amina, K.',
        email: 'amina@example.com',
        business: 'Nile "Tech" Ltd',
        message: 'Line A\nLine B',
        status: 'In Progress',
        createdAt: new Date('2026-11-10T12:00:00.000Z'),
      });

      const csv = serializeInquiriesToCsv([inq]);
      expect(csv.startsWith('\uFEFF')).toBe(true);

      const lines = csv.slice(1).split('\r\n');
      expect(lines[0]).toBe(
        'Name,Email,Business,Message,Submission Date,Status',
      );
      expect(lines.slice(1).join('\r\n')).toBe(
        '"Amina, K.",amina@example.com,"Nile ""Tech"" Ltd","Line A\nLine B",2026-11-10T12:00:00.000Z,In Progress',
      );
    });

    it('returns header-only CSV when inquiry list is empty', () => {
      const csv = serializeInquiriesToCsv([]);
      expect(csv).toBe(
        '\uFEFFName,Email,Business,Message,Submission Date,Status',
      );
    });
  });
});
