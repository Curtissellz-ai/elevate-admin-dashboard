import { AlertTriangle, CheckCircle2, Loader2, UserPlus } from 'lucide-react';
import { motion } from 'motion/react';
import type { Client } from '../types/client';
import type { Inquiry } from '../types/inquiry';

interface ConvertInquiryModalProps {
  inquiry: Inquiry | null;
  existingLinkedClient: Client | null;
  existingEmailMatch: Client | null;
  isConverting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
  onViewExistingClient: (client: Client) => void;
}

export function ConvertInquiryModal({
  inquiry,
  existingLinkedClient,
  existingEmailMatch,
  isConverting,
  onCancel,
  onConfirm,
  onViewExistingClient,
}: ConvertInquiryModalProps) {
  if (!inquiry) return null;

  const isDuplicateSource = Boolean(existingLinkedClient);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="convert-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={isConverting ? undefined : onCancel}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0D1120] p-6 shadow-2xl shadow-black/60"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 id="convert-modal-title" className="text-base font-semibold text-slate-50">
              {isDuplicateSource ? 'Inquiry Already Converted' : 'Convert Inquiry to Client'}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">
              {isDuplicateSource
                ? 'A client record linked to this inquiry already exists in the Client Directory.'
                : 'This will create a new client record linked to the original inquiry. The original inquiry record will remain preserved.'}
            </p>
          </div>
        </div>

        {/* Transferred details preview */}
        <dl className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-800/80 bg-[#070913] p-4 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Full Name</dt>
            <dd className="mt-0.5 font-medium text-slate-100">{inquiry.name}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Business Name</dt>
            <dd className="mt-0.5 font-medium text-slate-100">
              {inquiry.business && inquiry.business !== '—'
                ? inquiry.business
                : 'Not provided'}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-slate-500">Email Address</dt>
            <dd className="mt-0.5 font-medium text-slate-200 break-all">
              {inquiry.email || 'Missing email (cannot convert without email)'}
            </dd>
          </div>
        </dl>

        {isDuplicateSource && existingLinkedClient && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <div>
              Linked to{' '}
              <strong className="font-semibold text-white">
                {existingLinkedClient.fullName}
              </strong>
              {existingLinkedClient.businessName
                ? ` (${existingLinkedClient.businessName})`
                : ''}
              . Duplicate conversion is disabled.
            </div>
          </div>
        )}

        {!isDuplicateSource && existingEmailMatch && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              Another client record (
              <strong className="font-semibold text-white">
                {existingEmailMatch.fullName}
              </strong>
              ) already uses <span className="font-mono">{existingEmailMatch.email}</span>.
              Verify you want a separate client entry before proceeding.
            </div>
          </div>
        )}

        {!inquiry.email && !isDuplicateSource && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>
              This inquiry has no email address. Add the client manually if you need to
              supply an email.
            </span>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isConverting}
            className="inline-flex h-10 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-sm font-medium text-slate-200 hover:bg-slate-900 disabled:opacity-60"
          >
            Cancel
          </button>

          {isDuplicateSource && existingLinkedClient ? (
            <button
              type="button"
              onClick={() => onViewExistingClient(existingLinkedClient)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-sm font-semibold text-white hover:from-violet-500 hover:to-purple-500"
            >
              <span>View Client Profile</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onConfirm}
              disabled={isConverting || !inquiry.email}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-sm font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isConverting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Converting...</span>
                </>
              ) : (
                <span>Confirm & Create Client</span>
              )}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
