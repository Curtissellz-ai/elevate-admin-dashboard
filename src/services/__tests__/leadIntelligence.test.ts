import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildLeadIntelligenceMap,
  categorizeInquiry,
  DEFAULT_AUTOMATION_CONFIG,
  evaluateInquiryIntelligence,
  isCorporateEmail,
  loadAutomationConfig,
  saveAutomationConfig,
} from '@/src/services/leadIntelligence';
import {
  createMockAutomationConfig,
  createMockClient,
  createMockFollowUp,
  createMockInquiry,
} from '@/src/test/factories';

describe('leadIntelligence service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('loadAutomationConfig & saveAutomationConfig', () => {
    it('returns defaults when window is undefined and clamps/persists when window.localStorage is available', () => {
      expect(loadAutomationConfig()).toEqual(DEFAULT_AUTOMATION_CONFIG);

      vi.stubGlobal('window', { localStorage: globalThis.localStorage });

      const saved = saveAutomationConfig({
        autoCreateInquiryFollowUp: false,
        autoLogClientActivities: true,
        inquiryResponseSlaHours: 500,
        highPriorityScoreThreshold: 10,
        defaultFollowUpTime: '99:99',
      });

      expect(saved).toEqual({
        autoCreateInquiryFollowUp: false,
        autoLogClientActivities: true,
        inquiryResponseSlaHours: 168,
        highPriorityScoreThreshold: 30,
        defaultFollowUpTime: DEFAULT_AUTOMATION_CONFIG.defaultFollowUpTime,
      });
      expect(loadAutomationConfig()).toEqual(saved);

      globalThis.localStorage.setItem(
        'elevate_phase3_automation_config_v1',
        '{corrupt-json',
      );
      expect(loadAutomationConfig()).toEqual(DEFAULT_AUTOMATION_CONFIG);
    });
  });

  describe('categorizeInquiry & isCorporateEmail', () => {
    it('categorizes inquiries across service lines and falls back to General Inquiry', () => {
      expect(
        categorizeInquiry(
          createMockInquiry({
            business: 'Acme Retail',
            message: 'Need ERP, CRM, and payroll automation.',
          }),
        ),
      ).toBe('Enterprise Operations');

      expect(
        categorizeInquiry(
          createMockInquiry({
            business: 'Studio',
            message: 'Looking for a web app portal and ecommerce redesign.',
          }),
        ),
      ).toBe('Web & App Systems');

      expect(
        categorizeInquiry(
          createMockInquiry({
            business: 'Cafe',
            message: 'Need branding, logo identity, and SEO marketing.',
          }),
        ),
      ).toBe('Branding & Marketing');

      expect(
        categorizeInquiry(
          createMockInquiry({
            business: 'Holdings',
            message: 'Requesting strategy consulting and feasibility audit.',
          }),
        ),
      ).toBe('Business Consulting');

      expect(
        categorizeInquiry(
          createMockInquiry({
            business: '—',
            message: 'Hello, can we chat next week?',
          }),
        ),
      ).toBe('General Inquiry');
    });

    it('distinguishes corporate domains from free webmail providers and invalid emails', () => {
      expect(isCorporateEmail('ceo@kampalalabs.co.ug')).toBe(true);
      expect(isCorporateEmail('person@GMAIL.com')).toBe(false);
      expect(isCorporateEmail('person@proton.me')).toBe(false);
      expect(isCorporateEmail('invalid-email')).toBe(false);
      expect(isCorporateEmail('no-domain@')).toBe(false);
    });
  });

  describe('evaluateInquiryIntelligence & buildLeadIntelligenceMap', () => {
    const now = new Date('2026-11-15T12:00:00.000Z');

    it('calculates deterministic score, SLA breach bonus, and High priority routing', () => {
      const inquiry = createMockInquiry({
        id: 'inq_high',
        business: 'Nile Logistics Ltd',
        email: 'ops@nilelogistics.com',
        message:
          'Urgent request for an enterprise ERP and billing workflow platform. We have an approved budget and need a proposal and contract timeline asap so we can launch phase one.',
        status: 'Pending',
        createdAt: new Date('2026-11-14T00:00:00.000Z'), // 36h waiting >= 24h SLA
      });

      const intel = evaluateInquiryIntelligence(inquiry, {
        linkedClient: null,
        activeFollowUps: [],
        config: createMockAutomationConfig({
          inquiryResponseSlaHours: 24,
          highPriorityScoreThreshold: 65,
        }),
        now,
      });

      // 20 base + 18 business + 14 corp email + 12/20 msg + 20 intent + 8 cat + 8 SLA -> clamped 100
      expect(intel.score).toBe(100);
      expect(intel.priority).toBe('High');
      expect(intel.isUnanswered).toBe(true);
      expect(intel.hoursWaiting).toBe(36);
      expect(intel.actionKind).toBe('followup');
    });

    it('ignores "—" placeholder business and classifies sparse free-email inquiry as Low', () => {
      const inquiry = createMockInquiry({
        id: 'inq_low',
        business: '—',
        email: 'user@gmail.com',
        message: 'Hi there',
        status: 'Pending',
        createdAt: new Date('2026-11-15T10:00:00.000Z'), // 2h waiting
      });

      const intel = evaluateInquiryIntelligence(inquiry, {
        linkedClient: null,
        activeFollowUps: [],
        config: DEFAULT_AUTOMATION_CONFIG,
        now,
      });

      // 20 base + 4 free email + 4 short msg = 28
      expect(intel.score).toBe(28);
      expect(intel.priority).toBe('Low');
      expect(intel.isUnanswered).toBe(false);
      expect(intel.actionKind).toBe('followup');
    });

    it('routes actionKind correctly for converted, active-follow-up, and In Progress inquiries', () => {
      const baseInq = createMockInquiry({
        id: 'inq_1',
        status: 'In Progress',
        createdAt: new Date('2026-11-15T10:00:00.000Z'),
      });

      const inProgressNoClient = evaluateInquiryIntelligence(baseInq, {
        linkedClient: null,
        activeFollowUps: [],
        config: DEFAULT_AUTOMATION_CONFIG,
        now,
      });
      expect(inProgressNoClient.actionKind).toBe('convert');

      const convertedPending = evaluateInquiryIntelligence(
        createMockInquiry({ id: 'inq_1', status: 'Pending' }),
        {
          linkedClient: createMockClient({ id: 'cli_1', sourceInquiryId: 'inq_1' }),
          activeFollowUps: [],
          config: DEFAULT_AUTOMATION_CONFIG,
          now,
        },
      );
      expect(convertedPending.isConverted).toBe(true);
      expect(convertedPending.actionKind).toBe('update_status');

      const convertedActiveWithFollowUp = evaluateInquiryIntelligence(
        createMockInquiry({ id: 'inq_1', status: 'In Progress' }),
        {
          linkedClient: createMockClient({ id: 'cli_1', sourceInquiryId: 'inq_1' }),
          activeFollowUps: [
            createMockFollowUp({ clientId: 'cli_1', status: 'To Do' }),
          ],
          config: DEFAULT_AUTOMATION_CONFIG,
          now,
        },
      );
      expect(convertedActiveWithFollowUp.hasActiveFollowUp).toBe(true);
      expect(convertedActiveWithFollowUp.actionKind).toBe('view_client');
    });

    it('builds intelligence map keyed by inquiryId', () => {
      const inq1 = createMockInquiry({ id: 'inq_a' });
      const inq2 = createMockInquiry({ id: 'inq_b' });
      const map = buildLeadIntelligenceMap({
        inquiries: [inq1, inq2],
        linkedClientsByInquiryId: new Map(),
        followUps: [],
        config: DEFAULT_AUTOMATION_CONFIG,
        now,
      });
      expect(map.size).toBe(2);
      expect(map.get('inq_a')?.inquiryId).toBe('inq_a');
      expect(map.get('inq_b')?.inquiryId).toBe('inq_b');
    });
  });
});
