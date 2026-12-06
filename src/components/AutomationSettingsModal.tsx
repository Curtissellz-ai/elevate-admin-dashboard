import { useEffect, useState, type FormEvent } from 'react';
import { Download, Loader2, Sliders, X, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import type { AutomationRuleConfig } from '../types/automation';

interface AutomationSettingsModalProps {
  isOpen: boolean;
  config: AutomationRuleConfig;
  isSyncing: boolean;
  onClose: () => void;
  onSaveConfig: (nextConfig: AutomationRuleConfig) => void;
  onRunManualSync: () => Promise<void>;
  onExportWorkspaceBackup?: () => void;
}

export function AutomationSettingsModal({
  isOpen,
  config,
  isSyncing,
  onClose,
  onSaveConfig,
  onRunManualSync,
  onExportWorkspaceBackup,
}: AutomationSettingsModalProps) {
  const [draft, setDraft] = useState<AutomationRuleConfig>(config);

  useEffect(() => {
    if (isOpen) {
      setDraft(config);
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveConfig(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="automation-rules-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Sliders className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="automation-rules-title"
                className="text-base font-bold text-slate-50"
              >
                Automation &amp; Scoring Rules
              </h2>
              <p className="text-xs text-slate-400">
                Configure transparent workflow thresholds and safe deduplicated tasks.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close automation settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-5 px-6 py-5 max-h-[75vh] overflow-y-auto">
            {/* Workflow toggles */}
            <div className="space-y-3">
              <label className="flex items-start gap-3 rounded-xl border border-slate-800 bg-[#070913] p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.autoCreateInquiryFollowUp}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      autoCreateInquiryFollowUp: e.target.checked,
                    }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-700 bg-slate-900 text-violet-600 focus:ring-violet-500"
                />
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Auto-create follow-up for new Pending inquiries
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Uses deterministic IDs (<span className="font-mono">fu_inq_&lt;id&gt;</span>) so each inquiry receives at most one automated follow-up task.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-xl border border-slate-800 bg-[#070913] p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.autoLogClientActivities}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      autoLogClientActivities: e.target.checked,
                    }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-700 bg-slate-900 text-violet-600 focus:ring-violet-500"
                />
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Auto-log key client business activities
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Automatically records non-duplicate entries in Client Activity History on conversions, new invoices, recorded payments, and completed follow-ups.
                  </p>
                </div>
              </label>
            </div>

            {/* Numeric Rule Thresholds */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="rule-sla-hours"
                  className="block text-xs font-medium text-slate-300"
                >
                  Unanswered SLA (hrs)
                </label>
                <input
                  id="rule-sla-hours"
                  type="number"
                  min={1}
                  max={168}
                  value={draft.inquiryResponseSlaHours}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      inquiryResponseSlaHours: Number(e.target.value) || 24,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rule-score-threshold"
                  className="block text-xs font-medium text-slate-300"
                >
                  High Priority Score
                </label>
                <input
                  id="rule-score-threshold"
                  type="number"
                  min={30}
                  max={95}
                  value={draft.highPriorityScoreThreshold}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      highPriorityScoreThreshold: Number(e.target.value) || 65,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rule-default-time"
                  className="block text-xs font-medium text-slate-300"
                >
                  Default Reminder Time
                </label>
                <input
                  id="rule-default-time"
                  type="time"
                  value={draft.defaultFollowUpTime}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      defaultFollowUpTime: e.target.value,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 font-mono text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#070913] px-4 py-3">
              <div className="text-xs text-slate-300">
                Scan open Pending inquiries now and create any missing follow-up tasks safely.
              </div>
              <button
                type="button"
                disabled={isSyncing}
                onClick={onRunManualSync}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-600/15 px-3 text-xs font-medium text-violet-100 hover:bg-violet-600/25 disabled:opacity-60"
              >
                {isSyncing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Zap className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                )}
                <span>Sync Now</span>
              </button>
            </div>

            {onExportWorkspaceBackup ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#070913] px-4 py-3">
                <div className="text-xs text-slate-300">
                  Download an administrator-only JSON backup snapshot of all 11 workspace collections.
                </div>
                <button
                  type="button"
                  onClick={onExportWorkspaceBackup}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 hover:border-violet-500/40 hover:text-white"
                >
                  <Download className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                  <span>Backup JSON</span>
                </button>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800/80 bg-[#070913]/60 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-xl border border-slate-700 bg-[#0D1120] px-4 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 text-xs font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500"
            >
              Save Rules
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
