import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface OwnerAuthModalProps {
  open: boolean;
  needsSetup: boolean;
  usesEnvPasscode: boolean;
  onClose: () => void;
  onAuthenticated: (token: string) => void;
}

export function OwnerAuthModal({
  open,
  needsSetup,
  usesEnvPasscode,
  onClose,
  onAuthenticated,
}: OwnerAuthModalProps) {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPasscode('');
      setConfirmPasscode('');
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsSetup) {
      if (passcode.trim().length < 6) {
        setError('Passcode must be at least 6 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('Passcodes do not match.');
        return;
      }
    } else if (!passcode.trim()) {
      setError('Enter your owner passcode.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/auth/setup' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setError(data.error ?? 'Authentication failed.');
        setSubmitting(false);
        return;
      }
      onAuthenticated(data.token);
    } catch {
      setError('Network error while verifying passcode.');
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-auth-title"
      data-testid="owner-auth-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/12 bg-zinc-950 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-zinc-100">
              {needsSetup ? (
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="owner-auth-title"
                className="font-display text-lg font-semibold text-zinc-100"
              >
                {needsSetup ? 'Claim Owner Access' : 'Owner Sign In'}
              </h2>
              <p className="text-xs text-zinc-400">
                {needsSetup
                  ? 'Set a private passcode so only you can edit this bio.'
                  : usesEnvPasscode
                    ? 'Enter your configured owner passcode.'
                    : 'Enter your passcode to unlock customization.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="owner-passcode-input"
              className="mb-1.5 block text-xs font-medium text-zinc-300"
            >
              {needsSetup ? 'Create Passcode (min 6 characters)' : 'Owner Passcode'}
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                id="owner-passcode-input"
                type="password"
                autoFocus
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                placeholder="••••••••"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="h-11 w-full rounded-xl border border-white/12 bg-zinc-900 pr-3 pl-9 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
              />
            </div>
          </div>

          {needsSetup && (
            <div>
              <label
                htmlFor="owner-passcode-confirm"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                Confirm Passcode
              </label>
              <input
                id="owner-passcode-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                className="h-11 w-full rounded-xl border border-white/12 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-white/40 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-amber-300" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-white/12 bg-white/5 px-4 text-xs font-medium text-zinc-300 hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              data-testid="owner-auth-submit"
              className="h-10 rounded-xl bg-zinc-100 px-4 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-50"
            >
              {submitting
                ? 'Verifying…'
                : needsSetup
                  ? 'Set Passcode & Edit'
                  : 'Unlock Editor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
