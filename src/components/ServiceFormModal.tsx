import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Plus, Trash2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { validateServiceInput } from '../services/servicesCatalog';
import {
  SERVICE_CATEGORIES,
  type ServiceInput,
  type ServiceItem,
  type ServicePackage,
} from '../types/service';

interface ServiceFormModalProps {
  isOpen: boolean;
  editingService: ServiceItem | null;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (input: ServiceInput) => Promise<void>;
}

interface PackageDraft {
  id: string;
  name: string;
  priceUgxText: string;
  deliveryTimeline: string;
  featuresText: string;
  isActive: boolean;
}

function createEmptyPackageDraft(index: number): PackageDraft {
  return {
    id: `pkg_${Date.now()}_${index}`,
    name: '',
    priceUgxText: '',
    deliveryTimeline: '',
    featuresText: '',
    isActive: true,
  };
}

function draftToPackage(draft: PackageDraft): ServicePackage {
  const parsedPrice = Number(draft.priceUgxText.replace(/,/g, '').trim());
  const features = draft.featuresText
    .split('\n')
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);

  return {
    id: draft.id,
    name: draft.name.trim(),
    priceUgx: Number.isFinite(parsedPrice) ? Math.max(0, parsedPrice) : 0,
    deliveryTimeline: draft.deliveryTimeline.trim(),
    features,
    isActive: draft.isActive,
  };
}

export function ServiceFormModal({
  isOpen,
  editingService,
  isSubmitting,
  serverError,
  onClose,
  onSubmit,
}: ServiceFormModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(SERVICE_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [packageDrafts, setPackageDrafts] = useState<PackageDraft[]>([
    createEmptyPackageDraft(1),
  ]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingService) {
      setName(editingService.name);
      const isKnownCat = SERVICE_CATEGORIES.includes(editingService.category);
      if (isKnownCat) {
        setCategory(editingService.category);
        setCustomCategory('');
      } else {
        setCategory('__custom__');
        setCustomCategory(editingService.category);
      }
      setDescription(editingService.description);
      setIsActive(editingService.isActive);
      setPackageDrafts(
        editingService.packages.length > 0
          ? editingService.packages.map((pkg, idx) => ({
              id: pkg.id || `pkg_${idx + 1}`,
              name: pkg.name,
              priceUgxText: String(pkg.priceUgx),
              deliveryTimeline: pkg.deliveryTimeline,
              featuresText: pkg.features.join('\n'),
              isActive: pkg.isActive,
            }))
          : [createEmptyPackageDraft(1)],
      );
    } else {
      setName('');
      setCategory(SERVICE_CATEGORIES[0]);
      setCustomCategory('');
      setDescription('');
      setIsActive(true);
      setPackageDrafts([createEmptyPackageDraft(1)]);
    }
    setFieldErrors({});
  }, [isOpen, editingService]);

  if (!isOpen) return null;

  const resolvedCategory =
    category === '__custom__' ? customCategory.trim() : category;

  const handlePackageChange = (
    index: number,
    patch: Partial<PackageDraft>,
  ) => {
    setPackageDrafts((prev) =>
      prev.map((pkg, idx) => (idx === index ? { ...pkg, ...patch } : pkg)),
    );
  };

  const handleAddPackage = () => {
    setPackageDrafts((prev) => [
      ...prev,
      createEmptyPackageDraft(prev.length + 1),
    ]);
  };

  const handleRemovePackage = (index: number) => {
    if (packageDrafts.length <= 1) return;
    setPackageDrafts((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const input: ServiceInput = {
      name: name.trim(),
      category: resolvedCategory,
      description: description.trim(),
      isActive,
      packages: packageDrafts.map(draftToPackage),
    };

    const errors = validateServiceInput(input);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    await onSubmit(input);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-form-title"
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
        className="relative z-10 w-full max-w-3xl rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2 id="service-form-title" className="text-lg font-bold text-slate-50">
              {editingService ? 'Edit Service & Packages' : 'New Service & Packages'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Define service categories, UGX pricing tiers, deliverables, and timelines.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close service form"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="max-h-[75vh] overflow-y-auto px-6 py-5 space-y-5">
            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="service-name"
                  className="block text-xs font-medium text-slate-300"
                >
                  Service Name <span className="text-rose-400">*</span>
                </label>
                <input
                  id="service-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Custom Web Platform"
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-rose-400">{fieldErrors.name}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="service-category"
                  className="block text-xs font-medium text-slate-300"
                >
                  Category <span className="text-rose-400">*</span>
                </label>
                <select
                  id="service-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                >
                  {SERVICE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="__custom__">Custom Category...</option>
                </select>
                {category === '__custom__' && (
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="Enter category name"
                    className="mt-2 h-10 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                  />
                )}
                {fieldErrors.category && (
                  <p className="mt-1 text-xs text-rose-400">{fieldErrors.category}</p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="service-description"
                className="block text-xs font-medium text-slate-300"
              >
                Service Overview
              </label>
              <textarea
                id="service-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe scope, ideal client profile, and core value proposition..."
                className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#070913] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.description}</p>
              )}
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-200">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 bg-[#070913] text-violet-600 focus:ring-violet-500"
              />
              <span>Service is active and available for new quotations &amp; pipeline deals</span>
            </label>

            {/* Packages Builder */}
            <div className="space-y-3 border-t border-slate-800/80 pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Pricing Packages (UGX)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Enter your own package tiers, UGX prices, delivery timelines, and deliverables.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddPackage}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-600/15 px-3 text-xs font-medium text-violet-100 hover:bg-violet-600/25"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Package</span>
                </button>
              </div>

              {fieldErrors.packages && (
                <p className="text-xs text-rose-400">{fieldErrors.packages}</p>
              )}

              <div className="space-y-4">
                {packageDrafts.map((pkg, idx) => (
                  <div
                    key={pkg.id}
                    className="rounded-xl border border-slate-800 bg-[#070913] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-violet-300">
                        Package #{idx + 1}
                      </span>
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5 text-xs text-slate-300">
                          <input
                            type="checkbox"
                            checked={pkg.isActive}
                            onChange={(e) =>
                              handlePackageChange(idx, { isActive: e.target.checked })
                            }
                            className="h-3.5 w-3.5 rounded border-slate-700 bg-[#0D1120] text-violet-600"
                          />
                          <span>Active</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemovePackage(idx)}
                          disabled={packageDrafts.length <= 1}
                          aria-label={`Remove package ${idx + 1}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 text-slate-400 hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400">
                          Package Name *
                        </label>
                        <input
                          type="text"
                          value={pkg.name}
                          onChange={(e) =>
                            handlePackageChange(idx, { name: e.target.value })
                          }
                          placeholder="e.g. Starter / Growth / Enterprise"
                          className="mt-1 h-9 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400">
                          Price (UGX) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={pkg.priceUgxText}
                          onChange={(e) =>
                            handlePackageChange(idx, { priceUgxText: e.target.value })
                          }
                          placeholder="0"
                          className="mt-1 h-9 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-3 font-mono text-xs text-slate-100 placeholder:text-slate-600 tabular-nums focus:border-violet-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400">
                          Estimated Delivery Timeline
                        </label>
                        <input
                          type="text"
                          value={pkg.deliveryTimeline}
                          onChange={(e) =>
                            handlePackageChange(idx, {
                              deliveryTimeline: e.target.value,
                            })
                          }
                          placeholder="e.g. 2–3 Weeks"
                          className="mt-1 h-9 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-400">
                        Deliverables / Features (one per line)
                      </label>
                      <textarea
                        rows={3}
                        value={pkg.featuresText}
                        onChange={(e) =>
                          handlePackageChange(idx, { featuresText: e.target.value })
                        }
                        placeholder="Discovery & Strategy Workshop&#10;Responsive UI Design&#10;Deployment & Handover"
                        className="mt-1 w-full rounded-lg border border-slate-800 bg-[#0D1120] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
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
                  : editingService
                    ? 'Save Changes'
                    : 'Create Service'}
              </span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
