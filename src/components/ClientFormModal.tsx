import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { validateClientInput } from '../services/clients';
import type { Client, ClientInput } from '../types/client';

interface ClientFormModalProps {
  isOpen: boolean;
  editingClient: Client | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (input: ClientInput) => Promise<void>;
}

const EMPTY_FORM: ClientInput = {
  fullName: '',
  email: '',
  phone: '',
  businessName: '',
  notes: '',
};

export function ClientFormModal({
  isOpen,
  editingClient,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: ClientFormModalProps) {
  const [form, setForm] = useState<ClientInput>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingClient) {
      setForm({
        fullName: editingClient.fullName,
        email: editingClient.email,
        phone: editingClient.phone,
        businessName: editingClient.businessName === '—' ? '' : editingClient.businessName,
        notes: editingClient.notes,
        sourceInquiryId: editingClient.sourceInquiryId,
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setFieldErrors({});
  }, [isOpen, editingClient]);

  if (!isOpen) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateClientInput(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    await onSubmit(form);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-form-title"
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
            <h2 id="client-form-title" className="text-lg font-bold text-slate-50">
              {editingClient ? 'Edit Client Record' : 'Add New Client'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {editingClient
                ? 'Update contact details, business name, or internal notes.'
                : 'Create a new client profile in the ELEVATE directory.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close client form"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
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
                htmlFor="client-full-name"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Full Name <span className="text-rose-400">*</span>
              </label>
              <input
                id="client-full-name"
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                disabled={isSubmitting}
                placeholder="Jordan Blake"
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.fullName && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.fullName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="client-business-name"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Business Name <span className="text-slate-500">(optional)</span>
              </label>
              <input
                id="client-business-name"
                type="text"
                value={form.businessName}
                onChange={(e) => setForm((prev) => ({ ...prev, businessName: e.target.value }))}
                disabled={isSubmitting}
                placeholder="Northstar Logistics"
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.businessName && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.businessName}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="client-email"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Email Address <span className="text-rose-400">*</span>
              </label>
              <input
                id="client-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                disabled={isSubmitting}
                placeholder="jordan@northstar.co"
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="client-phone"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Phone Number
              </label>
              <input
                id="client-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                disabled={isSubmitting}
                placeholder="+44 20 7946 0921"
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.phone}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="client-notes"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Notes
            </label>
            <textarea
              id="client-notes"
              rows={4}
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
              disabled={isSubmitting}
              placeholder="Account context, preferences, billing contacts, or onboarding notes..."
              className="w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
            />
            {fieldErrors.notes && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.notes}</p>
            )}
          </div>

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
                  <span>{editingClient ? 'Saving...' : 'Creating...'}</span>
                </>
              ) : (
                <span>{editingClient ? 'Save Changes' : 'Create Client'}</span>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
