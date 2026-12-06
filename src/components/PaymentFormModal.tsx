import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { validatePaymentInput } from '../services/invoices';
import {
  PAYMENT_METHODS,
  type Invoice,
  type PaymentInput,
  type PaymentMethod,
  type PaymentRecord,
} from '../types/invoice';
import { formatCurrency, getTodayIsoDate } from '../utils/formatters';

interface PaymentFormModalProps {
  isOpen: boolean;
  invoice: Invoice | null;
  existingPayments: PaymentRecord[];
  editingPayment: PaymentRecord | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (
    input: PaymentInput,
    allowCorrectionOverride: boolean,
  ) => Promise<void>;
}

export function PaymentFormModal({
  isOpen,
  invoice,
  existingPayments,
  editingPayment,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: PaymentFormModalProps) {
  const [amountStr, setAmountStr] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayIsoDate());
  const [method, setMethod] = useState<PaymentMethod>('Bank Transfer');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [allowCorrectionOverride, setAllowCorrectionOverride] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen || !invoice) return;
    if (editingPayment) {
      setAmountStr(String(editingPayment.amount));
      setPaymentDate(editingPayment.paymentDate || getTodayIsoDate());
      setMethod(editingPayment.method);
      setReference(editingPayment.reference);
      setNotes(editingPayment.notes);
      setAllowCorrectionOverride(false);
    } else {
      const paidSoFar = existingPayments
        .filter((p) => p.invoiceId === invoice.id)
        .reduce((sum, p) => sum + p.amount, 0);
      const remaining = Math.max(0, Math.round((invoice.total - paidSoFar) * 100) / 100);
      setAmountStr(remaining > 0 ? String(remaining) : '');
      setPaymentDate(getTodayIsoDate());
      setMethod('Bank Transfer');
      setReference('');
      setNotes('');
      setAllowCorrectionOverride(false);
    }
    setFieldErrors({});
  }, [isOpen, invoice, editingPayment, existingPayments]);

  if (!isOpen || !invoice) return null;

  const otherPaymentsTotal = existingPayments
    .filter(
      (p) => p.invoiceId === invoice.id && p.id !== editingPayment?.id,
    )
    .reduce((sum, p) => sum + p.amount, 0);
  const remainingBalance = Math.max(
    0,
    Math.round((invoice.total - otherPaymentsTotal) * 100) / 100,
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const numericAmount = Number(amountStr);
    const input: PaymentInput = {
      invoiceId: invoice.id,
      clientId: invoice.clientId,
      amount: numericAmount,
      currency: invoice.currency,
      paymentDate,
      method,
      reference,
      notes,
    };

    const errors = validatePaymentInput(input, invoice, existingPayments, {
      editingPaymentId: editingPayment?.id,
      allowCorrectionOverride,
    });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    await onSubmit(input, allowCorrectionOverride);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-form-title"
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
        className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2 id="payment-form-title" className="text-lg font-bold text-slate-50">
              {editingPayment ? 'Edit Recorded Payment' : 'Record Payment'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Invoice <span className="font-mono text-slate-200">{invoice.invoiceNumber}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              Remaining balance:{' '}
              <span className="font-mono text-violet-300 tabular-nums">
                {formatCurrency(remainingBalance, invoice.currency)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close payment form"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="rounded-xl border border-slate-800/80 bg-[#070913] px-3.5 py-2.5 text-[11px] text-slate-400">
            Internal record-keeping only. Never store bank passwords, PINs, or payment card numbers.
          </div>

          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="payment-amount"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Amount Received ({invoice.currency}) <span className="text-rose-400">*</span>
              </label>
              <input
                id="payment-amount"
                type="number"
                min="0.01"
                step="any"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 font-mono text-sm text-slate-100 tabular-nums focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.amount && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.amount}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="payment-date"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Payment Date <span className="text-rose-400">*</span>
              </label>
              <input
                id="payment-date"
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.paymentDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.paymentDate}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="payment-method"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Payment Method <span className="text-rose-400">*</span>
              </label>
              <select
                id="payment-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                disabled={isSubmitting}
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m} className="bg-[#0D1120]">
                    {m}
                  </option>
                ))}
              </select>
              {fieldErrors.method && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.method}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="payment-reference"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Transaction Reference <span className="text-slate-500">(optional)</span>
              </label>
              <input
                id="payment-reference"
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                disabled={isSubmitting}
                placeholder="Receipt / MoMo ID / Transfer Ref"
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.reference && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.reference}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="payment-notes"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Notes <span className="text-slate-500">(optional)</span>
            </label>
            <textarea
              id="payment-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isSubmitting}
              placeholder="Deposit milestone, installment note, etc."
              className="w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
            />
            {fieldErrors.notes && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.notes}</p>
            )}
          </div>

          {editingPayment && (
            <label className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200 cursor-pointer">
              <input
                type="checkbox"
                checked={allowCorrectionOverride}
                onChange={(e) => setAllowCorrectionOverride(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-700 bg-[#070913] accent-violet-600"
              />
              <span>
                Explicitly allow correcting this existing payment record even if total
                recorded payments exceed the invoice total.
              </span>
            </label>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-800/80 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="inline-flex h-10 items-center rounded-xl border border-slate-700 bg-[#070913] px-4 text-sm font-medium text-slate-200 hover:bg-slate-900 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 text-sm font-semibold text-white shadow-md shadow-violet-950/40 hover:from-violet-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{editingPayment ? 'Save Payment Correction' : 'Record Payment'}</span>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
