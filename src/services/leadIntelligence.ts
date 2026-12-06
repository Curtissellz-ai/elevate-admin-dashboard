import type {
  AutomationRuleConfig,
  FollowUpItem,
  LeadCategory,
  LeadIntelligence,
  LeadPriorityTier,
} from '../types/automation';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';

const CONFIG_STORAGE_KEY = 'elevate_phase3_automation_config_v1';

export const DEFAULT_AUTOMATION_CONFIG: AutomationRuleConfig = {
  autoCreateInquiryFollowUp: true,
  autoLogClientActivities: true,
  inquiryResponseSlaHours: 24,
  highPriorityScoreThreshold: 65,
  defaultFollowUpTime: '09:00',
};

export function loadAutomationConfig(): AutomationRuleConfig {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_AUTOMATION_CONFIG };
  }
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUTOMATION_CONFIG };
    const parsed = JSON.parse(raw) as Partial<AutomationRuleConfig>;
    return {
      autoCreateInquiryFollowUp:
        typeof parsed.autoCreateInquiryFollowUp === 'boolean'
          ? parsed.autoCreateInquiryFollowUp
          : DEFAULT_AUTOMATION_CONFIG.autoCreateInquiryFollowUp,
      autoLogClientActivities:
        typeof parsed.autoLogClientActivities === 'boolean'
          ? parsed.autoLogClientActivities
          : DEFAULT_AUTOMATION_CONFIG.autoLogClientActivities,
      inquiryResponseSlaHours:
        typeof parsed.inquiryResponseSlaHours === 'number' &&
        parsed.inquiryResponseSlaHours >= 1 &&
        parsed.inquiryResponseSlaHours <= 168
          ? Math.round(parsed.inquiryResponseSlaHours)
          : DEFAULT_AUTOMATION_CONFIG.inquiryResponseSlaHours,
      highPriorityScoreThreshold:
        typeof parsed.highPriorityScoreThreshold === 'number' &&
        parsed.highPriorityScoreThreshold >= 30 &&
        parsed.highPriorityScoreThreshold <= 95
          ? Math.round(parsed.highPriorityScoreThreshold)
          : DEFAULT_AUTOMATION_CONFIG.highPriorityScoreThreshold,
      defaultFollowUpTime:
        typeof parsed.defaultFollowUpTime === 'string' &&
        /^([01]\d|2[0-3]):([0-5]\d)$/.test(parsed.defaultFollowUpTime)
          ? parsed.defaultFollowUpTime
          : DEFAULT_AUTOMATION_CONFIG.defaultFollowUpTime,
    };
  } catch {
    return { ...DEFAULT_AUTOMATION_CONFIG };
  }
}

export function saveAutomationConfig(
  config: AutomationRuleConfig,
): AutomationRuleConfig {
  const sanitized: AutomationRuleConfig = {
    autoCreateInquiryFollowUp: Boolean(config.autoCreateInquiryFollowUp),
    autoLogClientActivities: Boolean(config.autoLogClientActivities),
    inquiryResponseSlaHours: Math.min(
      168,
      Math.max(1, Math.round(config.inquiryResponseSlaHours || 24)),
    ),
    highPriorityScoreThreshold: Math.min(
      95,
      Math.max(30, Math.round(config.highPriorityScoreThreshold || 65)),
    ),
    defaultFollowUpTime: /^([01]\d|2[0-3]):([0-5]\d)$/.test(
      config.defaultFollowUpTime,
    )
      ? config.defaultFollowUpTime
      : DEFAULT_AUTOMATION_CONFIG.defaultFollowUpTime,
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        CONFIG_STORAGE_KEY,
        JSON.stringify(sanitized),
      );
    } catch {
      // Ignore storage quota / privacy mode failures gracefully
    }
  }

  return sanitized;
}

const CATEGORY_RULES: Array<{
  category: LeadCategory;
  keywords: string[];
}> = [
  {
    category: 'Enterprise Operations',
    keywords: [
      'erp',
      'crm',
      'inventory',
      'payroll',
      'accounting',
      'automation',
      'workflow',
      'enterprise',
      'operations',
      'integration',
      'management system',
      'billing',
      'invoice',
      'pos',
    ],
  },
  {
    category: 'Web & App Systems',
    keywords: [
      'website',
      'web app',
      'webapp',
      'portal',
      'mobile app',
      'ios',
      'android',
      'ecommerce',
      'e-commerce',
      'software',
      'platform',
      'dashboard',
      'redesign',
      'booking',
      'api',
    ],
  },
  {
    category: 'Branding & Marketing',
    keywords: [
      'brand',
      'branding',
      'logo',
      'marketing',
      'seo',
      'social media',
      'campaign',
      'design',
      'identity',
      'ads',
      'content',
      'graphic',
    ],
  },
  {
    category: 'Business Consulting',
    keywords: [
      'consult',
      'consulting',
      'strategy',
      'advisory',
      'audit',
      'proposal',
      'training',
      'transformation',
      'growth',
      'feasibility',
      'restructuring',
    ],
  },
];

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'icloud.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
]);

const HIGH_INTENT_KEYWORDS = [
  'urgent',
  'asap',
  'immediately',
  'budget',
  'quote',
  'proposal',
  'timeline',
  'deadline',
  'contract',
  'retainer',
  'launch',
  'phase',
  'enterprise',
  'company',
  'organization',
];

export function categorizeInquiry(inquiry: Inquiry): LeadCategory {
  const haystack = `${inquiry.business} ${inquiry.message}`.toLowerCase();
  let bestCategory: LeadCategory = 'General Inquiry';
  let bestHits = 0;

  for (const rule of CATEGORY_RULES) {
    let hits = 0;
    for (const kw of rule.keywords) {
      if (haystack.includes(kw)) {
        hits += 1;
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestCategory = rule.category;
    }
  }

  return bestCategory;
}

export function isCorporateEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  const atIdx = trimmed.indexOf('@');
  if (atIdx === -1) return false;
  const domain = trimmed.slice(atIdx + 1);
  return Boolean(domain) && !FREE_EMAIL_DOMAINS.has(domain);
}

export function evaluateInquiryIntelligence(
  inquiry: Inquiry,
  options: {
    linkedClient: Client | null;
    activeFollowUps: FollowUpItem[];
    activeFollowUpInquiryIds?: Set<string>;
    activeFollowUpClientIds?: Set<string>;
    config: AutomationRuleConfig;
    now?: Date;
  },
): LeadIntelligence {
  const now = options.now ?? new Date();
  const category = categorizeInquiry(inquiry);
  const reasons: string[] = [];
  let score = 20; // Base submission score

  const normalizedBusiness =
    inquiry.business && inquiry.business !== '—' ? inquiry.business.trim() : '';
  if (normalizedBusiness.length >= 2) {
    score += 18;
    reasons.push('+18 Business name provided');
  }

  if (isCorporateEmail(inquiry.email)) {
    score += 14;
    reasons.push('+14 Company email domain');
  } else if (inquiry.email) {
    score += 4;
    reasons.push('+4 Valid contact email');
  }

  const msgLen = inquiry.message.trim().length;
  if (msgLen >= 180) {
    score += 20;
    reasons.push('+20 Detailed project scope (180+ chars)');
  } else if (msgLen >= 60) {
    score += 12;
    reasons.push('+12 Clear project brief (60+ chars)');
  } else if (msgLen > 0) {
    score += 4;
    reasons.push('+4 Initial project note');
  }

  const lowerMsg = `${normalizedBusiness} ${inquiry.message}`.toLowerCase();
  const matchedIntent = HIGH_INTENT_KEYWORDS.filter((kw) =>
    lowerMsg.includes(kw),
  );
  if (matchedIntent.length > 0) {
    const bonus = Math.min(20, matchedIntent.length * 7);
    score += bonus;
    reasons.push(
      `+${bonus} Commercial intent keywords (${matchedIntent.slice(0, 3).join(', ')})`,
    );
  }

  if (category !== 'General Inquiry') {
    score += 8;
    reasons.push(`+8 Matched service line (${category})`);
  }

  const hoursWaiting = inquiry.createdAt
    ? Math.max(
        0,
        Math.round((now.getTime() - inquiry.createdAt.getTime()) / (1000 * 60 * 60)),
      )
    : 0;

  const isUnanswered =
    inquiry.status === 'Pending' &&
    Boolean(inquiry.createdAt) &&
    hoursWaiting >= options.config.inquiryResponseSlaHours;

  if (isUnanswered) {
    score = Math.min(100, score + 8);
    reasons.push(`+8 Pending response > ${options.config.inquiryResponseSlaHours}h SLA`);
  }

  const clampedScore = Math.min(100, Math.max(0, score));

  let priority: LeadPriorityTier = 'Low';
  if (clampedScore >= options.config.highPriorityScoreThreshold) {
    priority = 'High';
  } else if (clampedScore >= 42) {
    priority = 'Medium';
  }

  const hasActiveFollowUp =
    options.activeFollowUpInquiryIds && options.activeFollowUpClientIds
      ? options.activeFollowUpInquiryIds.has(inquiry.id) ||
        Boolean(
          options.linkedClient &&
            options.activeFollowUpClientIds.has(options.linkedClient.id),
        )
      : options.activeFollowUps.some(
          (fu) =>
            fu.status !== 'Completed' &&
            (fu.inquiryId === inquiry.id ||
              (options.linkedClient && fu.clientId === options.linkedClient.id)),
        );

  const isConverted = Boolean(options.linkedClient);
  let suggestedAction = 'Review inquiry brief and confirm scope.';
  let actionKind: LeadIntelligence['actionKind'] = 'update_status';

  if (isConverted && options.linkedClient) {
    if (inquiry.status === 'Pending') {
      suggestedAction = 'Mark inquiry In Progress or Completed (client created).';
      actionKind = 'update_status';
    } else if (!hasActiveFollowUp && inquiry.status !== 'Completed') {
      suggestedAction = 'Schedule client onboarding follow-up.';
      actionKind = 'followup';
    } else {
      suggestedAction = `Manage active engagements on ${options.linkedClient.fullName}'s profile.`;
      actionKind = 'view_client';
    }
  } else if (isUnanswered) {
    suggestedAction = hasActiveFollowUp
      ? `Urgent: Pending ${hoursWaiting}h — contact lead and move to In Progress.`
      : `Urgent: Pending ${hoursWaiting}h — schedule immediate follow-up.`;
    actionKind = hasActiveFollowUp ? 'update_status' : 'followup';
  } else if (inquiry.status === 'Pending') {
    if (!hasActiveFollowUp) {
      suggestedAction =
        priority === 'High'
          ? 'High-score lead — schedule discovery call follow-up.'
          : 'Schedule initial response follow-up reminder.';
      actionKind = 'followup';
    } else {
      suggestedAction = 'Move to In Progress once outreach begins.';
      actionKind = 'update_status';
    }
  } else if (inquiry.status === 'In Progress') {
    suggestedAction = 'Convert qualified lead to a Client record.';
    actionKind = 'convert';
  } else if (inquiry.status === 'Completed') {
    suggestedAction = 'Convert completed inquiry to a Client directory profile.';
    actionKind = 'convert';
  }

  return {
    inquiryId: inquiry.id,
    category,
    score: clampedScore,
    priority,
    scoreReasons: reasons,
    isUnanswered,
    hoursWaiting,
    isConverted,
    linkedClientId: options.linkedClient?.id ?? null,
    hasActiveFollowUp,
    suggestedAction,
    actionKind,
  };
}

export function buildLeadIntelligenceMap(params: {
  inquiries: Inquiry[];
  linkedClientsByInquiryId: Map<string, Client>;
  followUps: FollowUpItem[];
  config: AutomationRuleConfig;
  now?: Date;
}): Map<string, LeadIntelligence> {
  const activeFollowUpInquiryIds = new Set<string>();
  const activeFollowUpClientIds = new Set<string>();
  for (const fu of params.followUps) {
    if (fu.status === 'Completed') continue;
    if (fu.inquiryId) activeFollowUpInquiryIds.add(fu.inquiryId);
    if (fu.clientId) activeFollowUpClientIds.add(fu.clientId);
  }

  const map = new Map<string, LeadIntelligence>();
  for (const inquiry of params.inquiries) {
    map.set(
      inquiry.id,
      evaluateInquiryIntelligence(inquiry, {
        linkedClient: params.linkedClientsByInquiryId.get(inquiry.id) ?? null,
        activeFollowUps: params.followUps,
        activeFollowUpInquiryIds,
        activeFollowUpClientIds,
        config: params.config,
        now: params.now,
      }),
    );
  }
  return map;
}
