import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { firebaseConfig, isFirebaseConfigured } from '../lib/firebase';

interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  authError: string | null;
  accessDenied: boolean;
  isSubmitting: boolean;
}

export function LoginScreen({
  onLogin,
  authError,
  accessDenied,
  isSubmitting,
}: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const configured = isFirebaseConfigured();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setValidationError('Enter both your administrator email address and password.');
      return;
    }

    await onLogin(trimmedEmail, password);
  };

  const displayError = validationError || authError;

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-[#070913] px-4 py-12 sm:px-6 lg:px-8">
      {/* Subtle ambient violet top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(124,58,237,0.16),transparent)]"
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="relative mx-auto w-full max-w-md"
      >
        {/* Brand Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 shadow-lg shadow-violet-950/50">
            <ShieldCheck className="h-6 w-6 text-white" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            ELEVATE Admin Dashboard
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Private administrator portal for ELEVATE Business Solutions
          </p>
        </div>

        {/* Login Surface */}
        <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-6 shadow-2xl shadow-black/40 sm:p-8">
          {!configured && (
            <div
              role="status"
              className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200"
            >
              <p className="font-semibold text-amber-300">
                Firebase Web API Key required
              </p>
              <p className="mt-1 text-amber-200/90">
                Set <code className="font-mono text-amber-100">VITE_FIREBASE_API_KEY</code> (and
                remaining placeholders in <code className="font-mono text-amber-100">src/lib/firebase.ts</code>)
                for project <code className="font-mono text-amber-100">{firebaseConfig.projectId}</code> before
                signing in.
              </p>
            </div>
          )}

          {displayError && (
            <div
              role="alert"
              className={`mb-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${
                accessDenied
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  : 'border-red-500/30 bg-red-500/10 text-red-200'
              }`}
            >
              {accessDenied ? (
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              )}
              <div>
                <p className="font-medium text-white">
                  {accessDenied ? 'Access Denied' : 'Authentication Failed'}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                  {displayError}
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label
                htmlFor="admin-email"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Administrator Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="admin@elevate-solutions.com"
                  className="h-11 w-full rounded-xl border border-slate-800 bg-[#070913] pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-600 transition-colors focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-xl border border-slate-800 bg-[#070913] pl-10 pr-11 text-sm text-slate-100 placeholder:text-slate-600 transition-colors focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800/80 hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-sm font-semibold text-white shadow-lg shadow-violet-950/40 transition-all hover:from-violet-500 hover:to-purple-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D1120] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <span>Sign In to Dashboard</span>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-800/80 pt-5 text-center text-xs text-slate-500">
            <span>Protected by Firebase Authentication</span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>Authorized Admin UID Required</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
