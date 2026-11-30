import React, { useState } from 'react';
import { KeyRound, Mail, X } from 'lucide-react';
import { EmailDeliveryMeta, useAuth } from '../context/AuthContext';
import { PikkoMascotSvg } from './PikkoMascotSvg';
import { PikkoIcon } from './icons/PikkoIcon';

interface SignInPanelProps {
  mode?: 'modal' | 'page';
  onClose?: () => void;
  onSwitchToCreateAccount: () => void;
}

type ModalMode = 'signin' | 'forgot' | 'reset';

export const SignInPanel: React.FC<SignInPanelProps> = ({
  mode = 'modal',
  onClose,
  onSwitchToCreateAccount,
}) => {
  const { signIn, requestPasswordReset, resetPassword } = useAuth();

  const [panelMode, setPanelMode] = useState<ModalMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [previewResetToken, setPreviewResetToken] = useState<string | null>(null);
  const [resetDeliveryMeta, setResetDeliveryMeta] = useState<EmailDeliveryMeta | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const resetFormState = (nextMode: ModalMode) => {
    setPanelMode(nextMode);
    setError(null);
    setInfo(null);
    setResetDeliveryMeta(null);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await requestPasswordReset(email.trim());
      setInfo(res.message);
      setResetDeliveryMeta(res.emailDelivery ?? null);
      if (res.resetPreviewToken) {
        setPreviewResetToken(res.resetPreviewToken);
        setResetToken(res.resetPreviewToken);
      }
      setPanelMode('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare password reset.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (newPassword !== confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const msg = await resetPassword(resetToken.trim(), newPassword);
      setNewPassword('');
      setConfirmNewPassword('');
      setPreviewResetToken(null);
      setPanelMode('signin');
      setInfo(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`bg-white rounded-3xl border-2 border-sky-200 w-full p-6 sm:p-7 space-y-5 shadow-2xl ${
        mode === 'modal' ? 'max-w-md' : 'max-w-md mx-auto'
      }`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-sky-100 pb-3.5">
        <div className="flex items-center gap-3">
          <PikkoMascotSvg pose="smiling" className="w-12 h-14 shrink-0" />
          <div>
            <p className="text-xs font-bold text-sky-700 inline-flex items-center gap-1">
              <PikkoIcon name="account" className="w-4 h-4" />
              <span>Parent Sign In</span>
            </p>
            <h1 id="signin-modal-title" className="font-display text-2xl font-bold text-slate-900">
              {panelMode === 'signin'
                ? 'Welcome Back!'
                : panelMode === 'forgot'
                ? 'Forgot Password'
                : 'Create New Password'}
            </h1>
          </div>
        </div>
        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
            aria-label="Close Sign In modal"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {info && (
        <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
          {info}
        </p>
      )}
      {error && (
        <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
          {error}
        </p>
      )}

      {panelMode === 'signin' && (
        <form onSubmit={handleSignInSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="signin-email" className="block text-xs font-bold text-slate-800 mb-1">
              Email Address
            </label>
            <input
              id="signin-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="parent@example.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="signin-password" className="block text-xs font-bold text-slate-800">
                Password
              </label>
              <button
                type="button"
                onClick={() => resetFormState('forgot')}
                className="text-xs font-bold text-purple-700 hover:underline cursor-pointer"
              >
                Forgot Password?
              </button>
            </div>
            <input
              id="signin-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Signing In...' : 'Sign In to Child Activity'}
          </button>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-600">New to PIKKO?</span>
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onSwitchToCreateAccount();
              }}
              className="font-bold text-purple-700 hover:underline cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </form>
      )}

      {panelMode === 'forgot' && (
        <form onSubmit={handleForgotSubmit} className="space-y-4" noValidate>
          <p className="text-xs text-slate-600 leading-relaxed">
            Enter your registered parent email address and we&apos;ll prepare a secure password-reset link.
          </p>
          <div>
            <label htmlFor="forgot-email" className="block text-xs font-bold text-slate-800 mb-1">
              Registered Email Address
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="parent@example.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-full text-sm font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <KeyRound className="w-4 h-4" />
            <span>{busy ? 'Sending Link...' : 'Send Password-Reset Link'}</span>
          </button>
          <button
            type="button"
            onClick={() => resetFormState('signin')}
            className="w-full text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            ← Back to Sign In
          </button>
          <p className="text-[11px] text-center text-slate-500 pt-1">
            Need help? Contact{' '}
            <a
              href="mailto:coloring.pikko@gmail.com"
              className="font-bold text-purple-700 hover:underline"
            >
              coloring.pikko@gmail.com
            </a>
          </p>
        </form>
      )}

      {panelMode === 'reset' && (
        <form onSubmit={handleResetSubmit} className="space-y-4" noValidate>
          {resetDeliveryMeta && (
            <div
              className={`rounded-xl border p-3 text-[11px] space-y-1 ${
                resetDeliveryMeta.sent
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <p className="font-bold inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {resetDeliveryMeta.sent
                    ? `Email sent from PIKKO (${resetDeliveryMeta.fromAddress})`
                    : 'Transactional Email Not Configured'}
                </span>
              </p>
              <p>
                {resetDeliveryMeta.sent
                  ? `Reply-To: ${resetDeliveryMeta.replyTo}. Check your inbox or spam folder.`
                  : previewResetToken
                  ? 'Use the local preview token below to complete your password reset.'
                  : 'Please contact coloring.pikko@gmail.com if you need password reset assistance.'}
              </p>
            </div>
          )}
          {previewResetToken && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-slate-700 space-y-1">
              <p className="font-bold text-slate-900">Preview Reset Link Token Ready</p>
              <p className="break-all font-mono text-[10px] text-purple-800">{previewResetToken}</p>
            </div>
          )}
          <div>
            <label htmlFor="reset-token" className="block text-xs font-bold text-slate-800 mb-1">
              Reset Token
            </label>
            <input
              id="reset-token"
              type="text"
              required
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              placeholder="Paste reset token"
              className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
            />
          </div>
          <div>
            <label htmlFor="reset-new-pw" className="block text-xs font-bold text-slate-800 mb-1">
              New Password
            </label>
            <input
              id="reset-new-pw"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="8+ chars, upper, lower & number"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
            />
          </div>
          <div>
            <label htmlFor="reset-confirm-pw" className="block text-xs font-bold text-slate-800 mb-1">
              Confirm New Password
            </label>
            <input
              id="reset-confirm-pw"
              type="password"
              required
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-full text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Updating Password...' : 'Save New Password'}
          </button>
          <button
            type="button"
            onClick={() => resetFormState('signin')}
            className="w-full text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            ← Return to Sign In
          </button>
        </form>
      )}
    </div>
  );
};

interface SignInModalProps {
  onSwitchToCreateAccount: () => void;
}

export const SignInModal: React.FC<SignInModalProps> = ({ onSwitchToCreateAccount }) => {
  const { signInModalOpen, closeSignInModal } = useAuth();

  if (!signInModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-sky-900/25 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-modal-title"
    >
      <SignInPanel
        mode="modal"
        onClose={closeSignInModal}
        onSwitchToCreateAccount={onSwitchToCreateAccount}
      />
    </div>
  );
};
