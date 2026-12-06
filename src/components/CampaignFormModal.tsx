import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Search, X } from 'lucide-react';
import { motion } from 'motion/react';
import { validateCampaignInput } from '../services/campaigns';
import {
  CAMPAIGN_STATUSES,
  MARKETING_CHANNELS,
  type CampaignInput,
  type CampaignStatus,
  type MarketingCampaign,
  type MarketingChannel,
} from '../types/campaign';
import type { Inquiry } from '../types/inquiry';

interface CampaignFormModalProps {
  isOpen: boolean;
  inquiries: Inquiry[];
  editingCampaign: MarketingCampaign | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (input: CampaignInput) => Promise<void>;
}

export function CampaignFormModal({
  isOpen,
  inquiries,
  editingCampaign,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: CampaignFormModalProps) {
  const [form, setForm] = useState<CampaignInput>({
    name: '',
    channel: 'Social Media',
    status: 'Active',
    startDate: '',
    endDate: '',
    budgetUgx: 0,
    attributedInquiryIds: [],
    notes: '',
  });
  const [budgetText, setBudgetText] = useState('0');
  const [inquirySearch, setInquirySearch] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingCampaign) {
      setForm({
        name: editingCampaign.name,
        channel: editingCampaign.channel,
        status: editingCampaign.status,
        startDate: editingCampaign.startDate,
        endDate: editingCampaign.endDate,
        budgetUgx: editingCampaign.budgetUgx,
        attributedInquiryIds: [...editingCampaign.attributedInquiryIds],
        notes: editingCampaign.notes,
      });
      setBudgetText(String(editingCampaign.budgetUgx));
    } else {
      setForm({
        name: '',
        channel: 'Social Media',
        status: 'Active',
        startDate: '',
        endDate: '',
        budgetUgx: 0,
        attributedInquiryIds: [],
        notes: '',
      });
      setBudgetText('0');
    }
    setInquirySearch('');
    setFieldErrors({});
  }, [isOpen, editingCampaign]);

  const filteredInquiries = useMemo(() => {
    const q = inquirySearch.trim().toLowerCase();
    if (!q) return inquiries;
    return inquiries.filter(
      (inq) =>
        inq.name.toLowerCase().includes(q) ||
        inq.email.toLowerCase().includes(q) ||
        inq.business.toLowerCase().includes(q),
    );
  }, [inquiries, inquirySearch]);

  if (!isOpen) return null;

  const toggleInquiryLink = (inquiryId: string) => {
    setForm((prev) => {
      const exists = prev.attributedInquiryIds.includes(inquiryId);
      return {
        ...prev,
        attributedInquiryIds: exists
          ? prev.attributedInquiryIds.filter((id) => id !== inquiryId)
          : [...prev.attributedInquiryIds, inquiryId],
      };
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const numericBudget = Number(budgetText.replace(/,/g, '').trim());
    const payload: CampaignInput = {
      ...form,
      budgetUgx: Number.isFinite(numericBudget) ? Math.max(0, numericBudget) : 0,
    };
    const errors = validateCampaignInput(payload);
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
      aria-labelledby="campaign-form-title"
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
            <h2
              id="campaign-form-title"
              className="text-lg font-bold text-slate-50"
            >
              {editingCampaign ? 'Edit Campaign' : 'Create Marketing Campaign'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Track campaign channels, budgets, and explicitly attributed inquiries.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close campaign form"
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
                htmlFor="camp-name"
                className="block text-xs font-medium text-slate-300"
              >
                Campaign Name <span className="text-rose-400">*</span>
              </label>
              <input
                id="camp-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Q4 LinkedIn B2B Advisory Outreach"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.name}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="camp-channel"
                  className="block text-xs font-medium text-slate-300"
                >
                  Channel
                </label>
                <select
                  id="camp-channel"
                  value={form.channel}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      channel: e.target.value as MarketingChannel,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  {MARKETING_CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="camp-status"
                  className="block text-xs font-medium text-slate-300"
                >
                  Status
                </label>
                <select
                  id="camp-status"
                  value={form.status}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      status: e.target.value as CampaignStatus,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  {CAMPAIGN_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="camp-budget"
                  className="block text-xs font-medium text-slate-300"
                >
                  Budget (UGX)
                </label>
                <input
                  id="camp-budget"
                  type="number"
                  min="0"
                  step="1"
                  value={budgetText}
                  onChange={(e) => setBudgetText(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 font-mono text-sm text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none"
                />
                {fieldErrors.budgetUgx && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.budgetUgx}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="camp-start"
                  className="block text-xs font-medium text-slate-300"
                >
                  Start Date
                </label>
                <input
                  id="camp-start"
                  type="date"
                  value={form.startDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, startDate: e.target.value }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
                {fieldErrors.startDate && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.startDate}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="camp-end"
                  className="block text-xs font-medium text-slate-300"
                >
                  End Date
                </label>
                <input
                  id="camp-end"
                  type="date"
                  value={form.endDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, endDate: e.target.value }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
                {fieldErrors.endDate && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.endDate}
                  </p>
                )}
              </div>
            </div>

            {/* Inquiry Attribution Selector */}
            <div className="space-y-2 rounded-xl border border-slate-800 bg-[#070913] p-4">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-200">
                  Attributed Inquiries ({form.attributedInquiryIds.length} linked)
                </label>
                <div className="relative w-48">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={inquirySearch}
                    onChange={(e) => setInquirySearch(e.target.value)}
                    placeholder="Filter inquiries..."
                    className="h-8 w-full rounded-lg border border-slate-800 bg-[#0D1120] pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="max-h-40 overflow-y-auto divide-y divide-slate-800/60">
                {filteredInquiries.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-500">
                    No matching inquiries available.
                  </div>
                ) : (
                  filteredInquiries.map((inq) => {
                    const checked = form.attributedInquiryIds.includes(inq.id);
                    return (
                      <label
                        key={inq.id}
                        className="flex items-center justify-between gap-3 py-2 px-1 cursor-pointer hover:bg-slate-800/30 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleInquiryLink(inq.id)}
                            className="h-3.5 w-3.5 rounded border-slate-700 bg-[#0D1120] text-violet-600"
                          />
                          <span className="font-medium text-slate-200 truncate">
                            {inq.name}
                          </span>
                          {inq.business !== '—' && (
                            <span className="text-slate-400 truncate">
                              ({inq.business})
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                          {inq.status}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
              {fieldErrors.attributedInquiryIds && (
                <p className="text-xs text-rose-400">
                  {fieldErrors.attributedInquiryIds}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="camp-notes"
                className="block text-xs font-medium text-slate-300"
              >
                Campaign Notes
              </label>
              <textarea
                id="camp-notes"
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Target audience, creatives, landing pages..."
                className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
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
                  : editingCampaign
                    ? 'Save Campaign'
                    : 'Create Campaign'}
              </span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
