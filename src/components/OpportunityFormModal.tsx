import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Lock, X } from 'lucide-react';
import { motion } from 'motion/react';
import { validateOpportunityInput } from '../services/opportunities';
import { MARKETING_CHANNELS, type MarketingCampaign } from '../types/campaign';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';
import {
  OPPORTUNITY_STAGES,
  type Opportunity,
  type OpportunityInput,
  type OpportunityStage,
} from '../types/opportunity';
import type { ServiceItem } from '../types/service';
import { TASK_PRIORITIES, type TaskPriority } from '../types/task';

interface OpportunityFormModalProps {
  isOpen: boolean;
  clients: Client[];
  inquiries: Inquiry[];
  services: ServiceItem[];
  campaigns: MarketingCampaign[];
  editingOpportunity: Opportunity | null;
  defaultClientId?: string | null;
  defaultInquiryId?: string | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (input: OpportunityInput) => Promise<void>;
}

export function OpportunityFormModal({
  isOpen,
  clients,
  inquiries,
  services,
  campaigns,
  editingOpportunity,
  defaultClientId = null,
  defaultInquiryId = null,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: OpportunityFormModalProps) {
  const [form, setForm] = useState<OpportunityInput>({
    title: '',
    inquiryId: null,
    clientId: null,
    serviceId: null,
    stage: 'New Lead',
    value: 0,
    currency: 'UGX',
    expectedCloseDate: '',
    priority: 'Medium',
    sourceChannel: 'Unknown',
    campaignId: null,
    notes: '',
    lostReason: '',
  });
  const [valueText, setValueText] = useState('0');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingOpportunity) {
      setForm({
        title: editingOpportunity.title,
        inquiryId: editingOpportunity.inquiryId,
        clientId: editingOpportunity.clientId,
        serviceId: editingOpportunity.serviceId,
        stage: editingOpportunity.stage,
        value: editingOpportunity.value,
        currency: editingOpportunity.currency || 'UGX',
        expectedCloseDate: editingOpportunity.expectedCloseDate,
        priority: editingOpportunity.priority,
        sourceChannel: editingOpportunity.sourceChannel || 'Unknown',
        campaignId: editingOpportunity.campaignId,
        notes: editingOpportunity.notes,
        lostReason: editingOpportunity.lostReason,
      });
      setValueText(String(editingOpportunity.value));
    } else {
      setForm({
        title: '',
        inquiryId: defaultInquiryId ?? null,
        clientId: defaultClientId ?? null,
        serviceId: null,
        stage: 'New Lead',
        value: 0,
        currency: 'UGX',
        expectedCloseDate: '',
        priority: 'Medium',
        sourceChannel: 'Unknown',
        campaignId: null,
        notes: '',
        lostReason: '',
      });
      setValueText('0');
    }
    setFieldErrors({});
  }, [isOpen, editingOpportunity, defaultClientId, defaultInquiryId]);

  const isInquiryLocked = Boolean(
    editingOpportunity?.inquiryId && editingOpportunity.inquiryId.trim(),
  );

  if (!isOpen) return null;

  const handleCampaignChange = (nextCampaignId: string) => {
    const camp = campaigns.find((c) => c.id === nextCampaignId);
    setForm((prev) => ({
      ...prev,
      campaignId: nextCampaignId || null,
      sourceChannel: camp ? camp.channel : prev.sourceChannel,
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const numericVal = Number(valueText.replace(/,/g, '').trim());
    const payload: OpportunityInput = {
      ...form,
      value: Number.isFinite(numericVal) ? numericVal : 0,
    };

    const errors = validateOpportunityInput(payload);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    await onSubmit(payload);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="opp-form-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={isSubmitting ? undefined : onClose}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2 id="opp-form-title" className="text-lg font-bold text-slate-50">
              {editingOpportunity ? 'Edit Opportunity' : 'New Pipeline Opportunity'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Track deal stage, expected UGX value, closing timeline, and source attribution.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close opportunity form"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="max-h-[75vh] overflow-y-auto px-6 py-5 space-y-4">
            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="opp-title"
                className="block text-xs font-medium text-slate-300"
              >
                Opportunity Title <span className="text-rose-400">*</span>
              </label>
              <input
                id="opp-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. ERP Operations Overhaul — Kampala Logistics Ltd"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
              {fieldErrors.title && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.title}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="opp-stage"
                  className="block text-xs font-medium text-slate-300"
                >
                  Pipeline Stage
                </label>
                <select
                  id="opp-stage"
                  value={form.stage}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      stage: e.target.value as OpportunityStage,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  {OPPORTUNITY_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="opp-value"
                  className="block text-xs font-medium text-slate-300"
                >
                  Estimated Value ({form.currency})
                </label>
                <input
                  id="opp-value"
                  type="number"
                  min="0"
                  step="1"
                  value={valueText}
                  onChange={(e) => setValueText(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 font-mono text-sm text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
                />
                {fieldErrors.value && (
                  <p className="mt-1 text-xs text-rose-400">{fieldErrors.value}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="opp-priority"
                  className="block text-xs font-medium text-slate-300"
                >
                  Priority
                </label>
                <select
                  id="opp-priority"
                  value={form.priority}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      priority: e.target.value as TaskPriority,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  {TASK_PRIORITIES.map((prio) => (
                    <option key={prio} value={prio}>
                      {prio}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="opp-client"
                  className="block text-xs font-medium text-slate-300"
                >
                  Linked Client (optional)
                </label>
                <select
                  id="opp-client"
                  value={form.clientId ?? ''}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, clientId: e.target.value || null }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">Unassigned / Prospect</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName}
                      {c.businessName ? ` (${c.businessName})` : ''}
                    </option>
                  ))}
                </select>
                {fieldErrors.clientId && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.clientId}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="opp-inquiry"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
                >
                  <span>
                    Linked Inquiry {isInquiryLocked ? '(Locked)' : '(optional)'}
                  </span>
                  {isInquiryLocked && (
                    <Lock className="h-3 w-3 text-amber-300" aria-hidden="true" />
                  )}
                </label>
                <select
                  id="opp-inquiry"
                  value={form.inquiryId ?? ''}
                  disabled={isInquiryLocked}
                  title={
                    isInquiryLocked
                      ? 'Linked inquiry cannot be changed or removed once associated.'
                      : undefined
                  }
                  onChange={(e) => {
                    if (isInquiryLocked) return;
                    setForm((p) => ({ ...p, inquiryId: e.target.value || null }));
                  }}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
                >
                  <option value="">None</option>
                  {isInquiryLocked &&
                    editingOpportunity?.inquiryId &&
                    !inquiries.some((i) => i.id === editingOpportunity.inquiryId) && (
                      <option value={editingOpportunity.inquiryId}>
                        Inquiry ({editingOpportunity.inquiryId})
                      </option>
                    )}
                  {inquiries.map((inq) => (
                    <option key={inq.id} value={inq.id}>
                      {inq.name}
                      {inq.business !== '—' ? ` — ${inq.business}` : ''}
                    </option>
                  ))}
                </select>
                {isInquiryLocked && (
                  <p className="mt-1 text-[11px] text-amber-300/90">
                    Inquiry association is permanently locked once linked.
                  </p>
                )}
                {fieldErrors.inquiryId && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.inquiryId}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="opp-service"
                  className="block text-xs font-medium text-slate-300"
                >
                  Target Service
                </label>
                <select
                  id="opp-service"
                  value={form.serviceId ?? ''}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, serviceId: e.target.value || null }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">General / Unspecified</option>
                  {services.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.name}
                    </option>
                  ))}
                </select>
                {fieldErrors.serviceId && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.serviceId}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="opp-close-date"
                  className="block text-xs font-medium text-slate-300"
                >
                  Expected Closing Date
                </label>
                <input
                  id="opp-close-date"
                  type="date"
                  value={form.expectedCloseDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, expectedCloseDate: e.target.value }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
                {fieldErrors.expectedCloseDate && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.expectedCloseDate}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="opp-channel"
                  className="block text-xs font-medium text-slate-300"
                >
                  Source Channel
                </label>
                <select
                  id="opp-channel"
                  value={form.sourceChannel}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, sourceChannel: e.target.value }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  {MARKETING_CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
                {fieldErrors.sourceChannel && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.sourceChannel}
                  </p>
                )}
              </div>
            </div>

            {campaigns.length > 0 && (
              <div>
                <label
                  htmlFor="opp-campaign"
                  className="block text-xs font-medium text-slate-300"
                >
                  Attributed Marketing Campaign (optional)
                </label>
                <select
                  id="opp-campaign"
                  value={form.campaignId ?? ''}
                  onChange={(e) => handleCampaignChange(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  <option value="">No specific campaign</option>
                  {campaigns.map((camp) => (
                    <option key={camp.id} value={camp.id}>
                      {camp.name} ({camp.channel})
                    </option>
                  ))}
                </select>
                {fieldErrors.campaignId && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.campaignId}
                  </p>
                )}
              </div>
            )}

            {form.stage === 'Lost' && (
              <div>
                <label
                  htmlFor="opp-lost-reason"
                  className="block text-xs font-medium text-rose-300"
                >
                  Lost Reason
                </label>
                <input
                  id="opp-lost-reason"
                  type="text"
                  value={form.lostReason}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, lostReason: e.target.value }))
                  }
                  placeholder="e.g. Budget constraints, timeline mismatch, selected alternative vendor"
                  className="mt-1.5 h-10 w-full rounded-xl border border-rose-500/35 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
                />
                {fieldErrors.lostReason && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.lostReason}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="opp-notes"
                className="block text-xs font-medium text-slate-300"
              >
                Sales Notes
              </label>
              <textarea
                id="opp-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Key stakeholders, decision criteria, next steps..."
                className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
              {fieldErrors.notes && (
                <p className="mt-1 text-xs text-rose-400">
                  {fieldErrors.notes}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800/80 bg-[#070913]/60 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-10 rounded-xl border border-slate-800 bg-[#0D1120] px-4 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 disabled:opacity-60"
            >
              {isSubmitting && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {isSubmitting
                  ? 'Saving...'
                  : editingOpportunity
                    ? 'Save Opportunity'
                    : 'Create Opportunity'}
              </span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
