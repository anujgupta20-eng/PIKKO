import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MailCheck,
  ShieldCheck,
  X,
} from 'lucide-react';
import { EmailDeliveryMeta, useAuth } from '../context/AuthContext';
import { PikkoOfficialMascot } from './PikkoBrandAssets';

function maskEmailClient(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const maskedLocal =
    local.length <= 2
      ? `${local[0] || '*'}***`
      : `${local.slice(0, 2)}***${local[local.length - 1]}`;
  const dotIdx = domain.lastIndexOf('.');
  if (dotIdx <= 1) return `${maskedLocal}@***`;
  const host = domain.slice(0, dotIdx);
  const tld = domain.slice(dotIdx);
  const maskedHost =
    host.length <= 2 ? `${host[0] || '*'}**` : `${host[0]}***${host[host.length - 1]}`;
  return `${maskedLocal}@${maskedHost}${tld}`;
}

export const ParentPinGateModal: React.FC = () => {
  const {
    parent,
    activeChild,
    pinModalOpen,
    pinResetNotice,
    clearPinResetNotice,
    closePinModal,
    verifyParentPin,
    setupLegacyPin,
    requestPinRecovery,
  } = useAuth();

  const [mode, setMode] = useState<'verify' | 'forgot'>('verify');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [legacyPassword, setLegacyPassword] = useState('');
  const [legacyNewPin, setLegacyNewPin] = useState('');
  const [legacyConfirmPin, setLegacyConfirmPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Forgot PIN recovery state
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);
  const [recoveryResult, setRecoveryResult] = useState<{
    maskedEmail: string;
    expiresInMinutes: number;
    emailDeliveryMode: 'smtp' | 'development-preview';
    emailDelivery?: EmailDeliveryMeta;
    pinRecoveryPreviewToken?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (pinModalOpen) {
      setMode('verify');
      setPin('');
      setLegacyPassword('');
      setLegacyNewPin('');
      setLegacyConfirmPin('');
      setError(null);
      setOwnershipConfirmed(false);
      setRecoveryResult(null);
    }
  }, [pinModalOpen]);

  if (!pinModalOpen || !parent) return null;

  const maskedEmail = maskEmailClient(parent.email);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearPinResetNotice();
    if (!/^\d{6}$/.test(pin.trim())) {
      setError('Please enter your 6-digit Parent PIN.');
      return;
    }
    setBusy(true);
    try {
      await verifyParentPin(pin.trim());
      setPin('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify Parent PIN.');
    } finally {
      setBusy(false);
    }
  };

  const handleLegacySetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!legacyPassword) {
      setError('Please enter your parent account password.');
      return;
    }
    if (!/^\d{6}$/.test(legacyNewPin)) {
      setError('Please create a 6-digit numeric Parent PIN.');
      return;
    }
    if (legacyNewPin !== legacyConfirmPin) {
      setError('New PIN and Confirm PIN do not match.');
      return;
    }
    setBusy(true);
    try {
      await setupLegacyPin(legacyPassword, legacyNewPin, legacyConfirmPin);
      setLegacyPassword('');
      setLegacyNewPin('');
      setLegacyConfirmPin('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save Parent PIN.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendPinResetLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!ownershipConfirmed) {
      setError('Please confirm that the masked registered email belongs to you.');
      return;
    }
    setBusy(true);
    try {
      const res = await requestPinRecovery();
      setRecoveryResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to prepare PIN recovery link.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenPreviewResetScreen = () => {
    if (!recoveryResult?.pinRecoveryPreviewToken) return;
    const tokenParam = encodeURIComponent(recoveryResult.pinRecoveryPreviewToken);
    closePinModal();
    window.location.hash = `#pin-reset=${tokenParam}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-indigo-950/35 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-pin-title"
    >
      <div className="bg-white rounded-3xl border-2 border-purple-300 max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-purple-100 pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-white border-2 border-amber-300 p-0.5 shrink-0 overflow-hidden flex items-center justify-center">
              <PikkoOfficialMascot className="w-full h-full" />
            </div>
            <div>
              <p className="text-xs font-bold text-purple-700 inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" />
                <span>Parent Access Protection</span>
              </p>
              <h2 id="parent-pin-title" className="font-display text-2xl font-bold text-slate-900">
                {mode === 'forgot'
                  ? 'Recover Parent PIN'
                  : parent.hasParentPin
                  ? 'Enter 6-Digit Parent PIN'
                  : 'Create Your Parent PIN'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={closePinModal}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
            aria-label="Close Parent PIN dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!parent.hasParentPin ? (
          <form onSubmit={handleLegacySetup} className="space-y-4">
            <p className="text-xs text-slate-700 leading-relaxed">
              Your account was created before 6-digit Parent PINs were added. Enter your password and create a 6-digit numeric Parent PIN below.
            </p>
            <div>
              <label htmlFor="legacy-pin-password" className="block text-xs font-bold text-slate-800 mb-1">
                Parent Account Password
              </label>
              <input
                id="legacy-pin-password"
                type="password"
                value={legacyPassword}
                onChange={(e) => setLegacyPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="legacy-new-pin" className="block text-xs font-bold text-slate-800">
                  Create 6-Digit Parent PIN
                </label>
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  className="text-[11px] font-bold text-purple-700 hover:underline cursor-pointer"
                >
                  {showPin ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                id="legacy-new-pin"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                value={legacyNewPin}
                onChange={(e) => setLegacyNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="• • • • • •"
                className="w-full px-4 py-2.5 text-center text-xl font-mono font-bold tracking-[0.4em] rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
              />
            </div>
            <div>
              <label htmlFor="legacy-confirm-pin" className="block text-xs font-bold text-slate-800 mb-1">
                Confirm 6-Digit Parent PIN
              </label>
              <input
                id="legacy-confirm-pin"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                value={legacyConfirmPin}
                onChange={(e) => setLegacyConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="• • • • • •"
                className="w-full px-4 py-2.5 text-center text-xl font-mono font-bold tracking-[0.4em] rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
              />
            </div>
            {error && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy || legacyNewPin.length !== 6 || legacyConfirmPin.length !== 6}
              className="w-full py-3 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Saving PIN...' : 'Save 6-Digit Parent PIN'}
            </button>
          </form>
        ) : mode === 'forgot' ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setMode('verify');
                setError(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-purple-800 hover:text-purple-950 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to PIN Entry</span>
            </button>

            {!recoveryResult ? (
              <form onSubmit={handleSendPinResetLink} className="space-y-4">
                <p className="text-xs text-slate-700 leading-relaxed">
                  For your child&apos;s safety, PIN recovery links are sent exclusively to your registered parent account email address.
                </p>

                <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-sky-900">
                    Registered Parent Email
                  </p>
                  <p className="text-sm font-mono font-bold text-slate-900" data-testid="masked-recovery-email">
                    {maskedEmail}
                  </p>
                </div>

                <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ownershipConfirmed}
                    onChange={(e) => setOwnershipConfirmed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-purple-600 rounded cursor-pointer"
                  />
                  <span>
                    I confirm this registered email address ({maskedEmail}) belongs to my parent account.
                  </span>
                </label>

                {error && (
                  <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy || !ownershipConfirmed}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
                >
                  <MailCheck className="w-4 h-4" />
                  <span>{busy ? 'Preparing Link...' : 'Send PIN Reset Link'}</span>
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div
                  className={`rounded-2xl border-2 p-4 space-y-2 text-xs ${
                    recoveryResult.emailDelivery?.sent
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  <p className="font-bold flex items-center gap-1.5 text-sm">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        recoveryResult.emailDelivery?.sent ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    />
                    <span>
                      {recoveryResult.emailDelivery?.sent
                        ? `PIN Reset Email Sent (${recoveryResult.expiresInMinutes} min expiry)`
                        : recoveryResult.pinRecoveryPreviewToken
                        ? `Local PIN Reset Ready (${recoveryResult.expiresInMinutes} min expiry)`
                        : 'Email Delivery Not Configured'}
                    </span>
                  </p>
                  <p className="leading-relaxed">{recoveryResult.message}</p>
                  <p className="text-[11px] opacity-90">
                    {recoveryResult.emailDelivery?.sent
                      ? `From: PIKKO <${recoveryResult.emailDelivery.fromAddress}> · Reply-To: ${recoveryResult.emailDelivery.replyTo}`
                      : recoveryResult.pinRecoveryPreviewToken
                      ? 'Transactional email is not configured locally. Use the recovery button below in this environment.'
                      : 'Please contact coloring.pikko@gmail.com if you need help resetting your Parent PIN.'}
                  </p>
                </div>

                {recoveryResult.emailDeliveryMode === 'development-preview' &&
                  recoveryResult.pinRecoveryPreviewToken && (
                    <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 space-y-2.5">
                      <p className="text-[11px] font-bold text-amber-950">
                        Single-Use Recovery Link (Valid 15 Minutes)
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenPreviewResetScreen}
                        className="w-full py-2.5 px-4 rounded-full text-xs font-bold text-white bg-indigo-900 hover:bg-indigo-800 cursor-pointer"
                      >
                        Open PIN Reset Screen
                      </button>
                    </div>
                  )}

                <button
                  type="button"
                  onClick={() => setMode('verify')}
                  className="w-full py-2.5 px-4 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Return to PIN Entry
                </button>
              </div>
            )}
            <p className="text-[11px] text-center text-slate-500 pt-1">
              Need help? Email{' '}
              <a
                href="mailto:coloring.pikko@gmail.com"
                className="font-bold text-purple-700 hover:underline"
              >
                coloring.pikko@gmail.com
              </a>
            </p>
          </div>
        ) : (
          <form onSubmit={handlePinSubmit} className="space-y-4" noValidate>
            {pinResetNotice && (
              <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-3 text-xs font-semibold text-emerald-950 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{pinResetNotice}</span>
              </div>
            )}

            <p className="text-xs text-slate-600 leading-relaxed">
              Parent Settings, Book Creator, Subscriptions, and External Sharing are protected. Enter your 6-digit PIN to continue.
            </p>

            <div>
              <label htmlFor="verify-parent-pin" className="block text-xs font-bold text-slate-800 mb-1.5">
                6-Digit Parent PIN
              </label>
              <div className="relative">
                <input
                  id="verify-parent-pin"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  autoFocus
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="• • • • • •"
                  className="w-full px-4 py-3 text-center text-2xl font-mono font-bold tracking-[0.4em] rounded-2xl border-2 border-purple-200 focus:outline-none focus:border-purple-600 bg-purple-50/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>5 incorrect attempts locks briefly.</span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setRecoveryResult(null);
                    setOwnershipConfirmed(false);
                    setMode('forgot');
                  }}
                  className="text-xs font-bold text-purple-700 hover:text-purple-950 underline underline-offset-2 cursor-pointer shrink-0"
                >
                  Forgot PIN?
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={closePinModal}
                className="flex-1 py-2.5 px-4 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Return to {activeChild?.childName ? `${activeChild.childName}'s Activity` : 'Child Activity'}
              </button>
              <button
                type="submit"
                disabled={busy || pin.length !== 6}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>{busy ? 'Checking...' : 'Unlock Parent Area'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

