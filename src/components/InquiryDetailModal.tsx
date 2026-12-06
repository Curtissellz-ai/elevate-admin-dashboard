import {
  AlertCircle,
  Building2,
  Calendar,
  CalendarPlus,
  GitBranch,
  Mail,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { LeadIntelligence } from '../types/automation';
import type { Client } from '../types/client';
import type { Inquiry, InquiryStatus } from '../types/inquiry';
import type { Opportunity } from '../types/opportunity';
import { formatInquiryDateTime } from '../utils/formatters';
import { StatusSelector } from './StatusControl';

interface InquiryDetailModalProps {
  inquiry: Inquiry | null;
  intelligence: LeadIntelligence | null;
  linkedClient: Client | null;
  linkedOpportunity: Opportunity | null;
  isUpdating: boolean;
  onClose: () => void;
  onUpdateStatus: (inquiryId: string, status: InquiryStatus) => Promise<void>;
  onRequestDelete: (inquiry: Inquiry) => void;
  onRequestConvertToClient: (inquiry: Inquiry) => void;
  onAddToPipeline: (inquiry: Inquiry) => void;
  onViewOpportunity: (opportunity: Opportunity) => void;
  onScheduleFollowUp: (inquiry: Inquiry) => void;
  onViewClient: (client: Client) => void;
}

export function InquiryDetailModal({
  inquiry,
  intelligence,
  linkedClient,
  linkedOpportunity,
  isUpdating,
  onClose,
  onUpdateStatus,
  onRequestDelete,
  onRequestConvertToClient,
  onAddToPipeline,
  onViewOpportunity,
  onScheduleFollowUp,
  onViewClient,
}: InquiryDetailModalProps) {
  if (!inquiry) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inquiry-detail-title"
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
        className="relative z-10 w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 px-6 py-5">
          <div className="min-w-0">
            <h2
              id="inquiry-detail-title"
              className="text-lg font-bold text-slate-50 truncate"
            >
              {inquiry.name}
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
              Record ID: {inquiry.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inquiry details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-6 px-6 py-6 max-h-[75vh] overflow-y-auto">
          {/* Transparent Lead Intelligence Card */}
          {intelligence && (
            <section
              aria-label="Lead intelligence evaluation"
              className="rounded-xl border border-violet-500/25 bg-[#070913] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-slate-400">
                    Rule-Based Lead Assessment
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-100">
                    {intelligence.category}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div
                    className={`text-sm font-bold ${
                      intelligence.priority === 'High'
                        ? 'text-rose-400'
                        : intelligence.priority === 'Medium'
                          ? 'text-amber-300'
                          : 'text-slate-300'
                    }`}
                  >
                    {intelligence.priority} Priority · {intelligence.score}/100
                  </div>
                </div>
              </div>

              {intelligence.isUnanswered && (
                <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Unanswered for {intelligence.hoursWaiting}h while Pending
                  </span>
                </div>
              )}

              <div className="text-xs text-violet-200">
                <strong className="text-slate-300">Suggested Next Action:</strong>{' '}
                {intelligence.suggestedAction}
              </div>

              {intelligence.scoreReasons.length > 0 && (
                <div className="border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                  <span className="font-medium text-slate-300">Score factors:</span>{' '}
                  {intelligence.scoreReasons.join(' · ')}
                </div>
              )}
            </section>
          )}

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Mail className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Email Address</span>
              </dt>
              <dd className="mt-1 text-sm text-slate-100 break-all">
                {inquiry.email ? (
                  <a
                    href={`mailto:${inquiry.email}`}
                    className="text-violet-300 hover:underline"
                  >
                    {inquiry.email}
                  </a>
                ) : (
                  'Not provided'
                )}
              </dd>
            </div>

            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Building2 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Business Name</span>
              </dt>
              <dd className="mt-1 text-sm text-slate-100">{inquiry.business}</dd>
            </div>

            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Submission Date</span>
              </dt>
              <dd className="mt-1 font-mono text-xs text-slate-200 tabular-nums">
                {formatInquiryDateTime(inquiry.createdAt)}
              </dd>
            </div>

            <div>
              <dt className="mb-1.5 text-xs font-medium text-slate-400">
                Current Status
              </dt>
              <dd>
                <StatusSelector
                  value={inquiry.status}
                  isSaving={isUpdating}
                  ariaLabel={`Update status for ${inquiry.name}`}
                  onChange={(nextStatus) => onUpdateStatus(inquiry.id, nextStatus)}
                />
              </dd>
            </div>
          </dl>

          <div className="border-t border-slate-800/80 pt-5">
            <h3 className="text-xs font-medium text-slate-400">
              Project Description
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
              {inquiry.message || 'No project description provided.'}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 bg-[#070913]/60 px-6 py-4">
          <button
            type="button"
            onClick={() => onRequestDelete(inquiry)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Delete Inquiry</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {linkedOpportunity ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewOpportunity(linkedOpportunity);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3.5 text-xs font-medium text-indigo-300 transition-colors hover:bg-indigo-500/20"
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>In Pipeline ({linkedOpportunity.stage})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAddToPipeline(inquiry)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1120] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-indigo-500/50 hover:text-white"
              >
                <GitBranch className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
                <span>Add to Pipeline</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onScheduleFollowUp(inquiry);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1120] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/50 hover:text-white"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
              <span>Schedule Follow-Up</span>
            </button>

            {linkedClient ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewClient(linkedClient);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>View Client Profile</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRequestConvertToClient(inquiry)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-600/15 px-3.5 text-xs font-medium text-violet-100 transition-colors hover:bg-violet-600/25"
              >
                <UserPlus className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                <span>Convert to Client</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-lg bg-slate-800 px-4 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
