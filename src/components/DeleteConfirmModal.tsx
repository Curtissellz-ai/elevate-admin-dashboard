import { AlertTriangle, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import type { Inquiry } from '../types/inquiry';

interface DeleteConfirmModalProps {
  inquiry: Inquiry | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteConfirmModal({
  inquiry,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!inquiry) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      aria-describedby="delete-modal-desc"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={isDeleting ? undefined : onCancel}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md rounded-2xl border border-slate-800 bg-[#0D1120] p-6 shadow-2xl shadow-black/60"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="delete-modal-title"
              className="text-base font-semibold text-slate-50"
            >
              Delete Inquiry?
            </h2>
            <p
              id="delete-modal-desc"
              className="mt-1.5 text-sm leading-relaxed text-slate-400"
            >
              This will permanently remove the inquiry from{' '}
              <strong className="font-medium text-slate-200">{inquiry.name}</strong>
              {inquiry.business && inquiry.business !== '—' ? (
                <>
                  {' '}
                  (<span className="text-slate-300">{inquiry.business}</span>)
                </>
              ) : null}{' '}
              from Firestore. This action cannot be undone.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="inline-flex h-10 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-900 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Deleting...</span>
              </>
            ) : (
              <span>Delete Inquiry</span>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
