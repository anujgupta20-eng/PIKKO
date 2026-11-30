import React, { useEffect, useRef, useState } from 'react';
import { Check, Clock, Eye, EyeOff, Lock, MailCheck, ShieldCheck, Upload, X } from 'lucide-react';
import { ChildAgeGroup, SubscriptionPlanId, useAuth } from '../context/AuthContext';
import { PRICING_PLANS } from '../data/phase1Data';
import { AGE_COMPLEXITY_LEVELS } from '../data/rieEngine';
import { PikkoMascotSvg } from './PikkoMascotSvg';
import { PikkoIcon } from './icons/PikkoIcon';

interface CreateAccountPanelProps {
  mode?: 'modal' | 'page';
  onClose?: () => void;
  onSuccessToDashboard: () => void;
  onSwitchToSignIn: () => void;
}

export const CreateAccountPanel: React.FC<CreateAccountPanelProps> = ({
  mode = 'modal',
  onClose,
  onSuccessToDashboard,
  onSwitchToSignIn,
}) => {
  const {
    createAccountModalOpen,
    preselectedRegistrationPlan,
    register,
    finishRegistrationOnboarding,
    verifyEmail,
    resendVerification,
    parent,
    pendingVerificationToken,
  } = useAuth();

  const [step, setStep] = useState<'form' | 'verify-plan'>('form');
  const [parentName, setParentName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [parentPin, setParentPin] = useState('');
  const [confirmParentPin, setConfirmParentPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [childName, setChildName] = useState('');
  const [ageGroup, setAgeGroup] = useState<ChildAgeGroup>('5-6');
  const [childPictureDataUrl, setChildPictureDataUrl] = useState<string | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>('free');
  const [manualVerifyToken, setManualVerifyToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (step === 'form') {
      setSelectedPlan('free');
    }
  }, [preselectedRegistrationPlan, createAccountModalOpen, step]);

  const hasLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNum = /[0-9]/.test(password);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Child picture must be a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Child picture must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setChildPictureDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!parentName.trim()) {
      setError('Please enter your Parent / Guardian name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!hasLen || !hasUpper || !hasLower || !hasNum) {
      setError('Please meet all password strength requirements below.');
      return;
    }
    if (!/^\d{6}$/.test(parentPin)) {
      setError('Please create a 6-digit numeric Parent PIN.');
      return;
    }
    if (parentPin !== confirmParentPin) {
      setError('Parent PIN and Confirm Parent PIN do not match.');
      return;
    }
    if (!childName.trim()) {
      setError('Please enter your child’s name.');
      return;
    }
    if (!consentAccepted) {
      setError('Please confirm parental consent before creating the child profile.');
      return;
    }

    setBusy(true);
    try {
      const res = await register({
        parentName: parentName.trim(),
        email: email.trim(),
        password,
        parentPin,
        confirmParentPin,
        childName: childName.trim(),
        ageGroup,
        consentAccepted,
        childPictureDataUrl,
        subscriptionPlan: selectedPlan,
      });
      if (res.verificationPreviewToken) {
        setManualVerifyToken(res.verificationPreviewToken);
      }
      setParentPin('');
      setConfirmParentPin('');
      setStep('verify-plan');
      setInfo(
        res.message ||
          'Free account created with your 6-digit Parent PIN! Confirm your email below or jump straight in.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEmail = async (tokenToUse: string) => {
    setError(null);
    setBusy(true);
    try {
      await verifyEmail(tokenToUse);
      setInfo('Email verified! Your parent account is confirmed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseAndFinish = () => {
    finishRegistrationOnboarding();
    setStep('form');
    setPassword('');
    setParentPin('');
    setConfirmParentPin('');
    setError(null);
    setInfo(null);
    onClose?.();
    if (parent) {
      onSuccessToDashboard();
    }
  };

  const selectedPlanInfo = PRICING_PLANS.find((p) => p.id === selectedPlan) || PRICING_PLANS[0];
  const isAwaitingPayment = parent?.subscriptionStatus === 'awaiting-payment';
  const activePlanInfo =
    PRICING_PLANS.find((p) => p.id === (parent?.subscriptionPlan || 'free')) || PRICING_PLANS[0];
  const recordedPlanInfo =
    PRICING_PLANS.find((p) => p.id === (parent?.selectedPlan || selectedPlan)) || PRICING_PLANS[0];

  return (
    <div
      className={`bg-white rounded-3xl border-2 border-purple-200 w-full p-6 sm:p-8 shadow-2xl space-y-5 ${
        mode === 'modal' ? 'max-w-2xl my-auto max-h-[92vh] overflow-y-auto' : 'max-w-3xl mx-auto'
      }`}
    >
      <div className="flex items-start justify-between gap-4 border-b border-purple-100 pb-4">
        <div className="flex items-center gap-3">
          <PikkoMascotSvg pose="smiling" className="w-14 h-16 shrink-0" />
          <div>
            <p className="text-xs font-bold text-purple-700 inline-flex items-center gap-1.5">
              <PikkoIcon name="account" className="w-4 h-4" />
              <span>Parent-Controlled Registration</span>
            </p>
            <h1 id="create-account-title" className="font-display text-2xl font-bold text-slate-900">
              {step === 'form'
                ? 'Create Your PIKKO Family Account'
                : 'Confirm Email & Open Child Activity'}
            </h1>
          </div>
        </div>
        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={step === 'verify-plan' ? handleCloseAndFinish : onClose}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
            aria-label="Close Create Account modal"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {step === 'form' ? (
        <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-parent-name" className="block text-xs font-bold text-slate-800 mb-1">
                Parent Name *
              </label>
              <input
                id="reg-parent-name"
                type="text"
                required
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="e.g., Maya Patel"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
              />
            </div>
            <div>
              <label htmlFor="reg-email" className="block text-xs font-bold text-slate-800 mb-1">
                Parent Email Address *
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="parent@example.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-password" className="block text-xs font-bold text-slate-800 mb-1">
                Password *
              </label>
              <input
                id="reg-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
              />
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold">
                <span className={hasLen ? 'text-emerald-700' : 'text-slate-500'}>
                  {hasLen ? '✓' : '○'} 8+ chars
                </span>
                <span className={hasUpper ? 'text-emerald-700' : 'text-slate-500'}>
                  {hasUpper ? '✓' : '○'} Uppercase
                </span>
                <span className={hasLower ? 'text-emerald-700' : 'text-slate-500'}>
                  {hasLower ? '✓' : '○'} Lowercase
                </span>
                <span className={hasNum ? 'text-emerald-700' : 'text-slate-500'}>
                  {hasNum ? '✓' : '○'} Number
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="reg-child-name" className="block text-xs font-bold text-slate-800 mb-1">
                Child Name *
              </label>
              <input
                id="reg-child-name"
                type="text"
                required
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="e.g., Leo"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Used to label {childName.trim() ? `${childName.trim()}'s Activity` : "your child's activity"} privately.
              </p>
            </div>
          </div>

          {/* Parent-Chosen 6-Digit PIN Creation */}
          <div className="rounded-2xl border-2 border-purple-200 bg-purple-50/45 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-purple-950 inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-purple-700" />
                <span>Create Your 6-Digit Parent PIN</span>
              </p>
              <button
                type="button"
                onClick={() => setShowPins((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-800 hover:text-purple-950 cursor-pointer"
              >
                {showPins ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPins ? 'Hide PIN' : 'Show PIN'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-parent-pin" className="block text-xs font-bold text-slate-800 mb-1">
                  Create 6-Digit Parent PIN *
                </label>
                <input
                  id="reg-parent-pin"
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  autoComplete="off"
                  required
                  value={parentPin}
                  onChange={(e) => setParentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6 numeric digits"
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-bold tracking-[0.35em] rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
                />
              </div>
              <div>
                <label htmlFor="reg-confirm-pin" className="block text-xs font-bold text-slate-800 mb-1">
                  Confirm 6-Digit Parent PIN *
                </label>
                <input
                  id="reg-confirm-pin"
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  autoComplete="off"
                  required
                  value={confirmParentPin}
                  onChange={(e) =>
                    setConfirmParentPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="Re-enter 6 digits"
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-bold tracking-[0.35em] rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-600 leading-snug">
              Choose 6 numbers you will remember. This PIN protects Parent Settings, Registered Devices, and Child Activity history from your child&apos;s screen.
              {parentPin.length === 6 && confirmParentPin.length === 6 && (
                <span
                  className={`ml-1.5 font-bold ${
                    parentPin === confirmParentPin ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {parentPin === confirmParentPin ? '✓ PINs match' : '✕ PINs do not match'}
                </span>
              )}
            </p>
          </div>

          <div>
            <label htmlFor="reg-age-group" className="block text-xs font-bold text-slate-800 mb-1">
              Child Age &amp; Sketch Detail Level
            </label>
            <select
              id="reg-age-group"
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value as ChildAgeGroup)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
            >
              {AGE_COMPLEXITY_LEVELS.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.label} — {tier.shortDesc}
                </option>
              ))}
            </select>
          </div>

          {/* Soft Launch Account Tier (Free-Only Open Registration) */}
          <div className="rounded-2xl border-2 border-purple-200 bg-purple-50/40 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-purple-700" />
                <span>Soft Launch Plan: Free ($0/month)</span>
              </p>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                Active Now · No Card Required
              </span>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              Includes 5 daily allocated colouring pictures, saved child gallery, printable outlines, and 1 My PIKKO device shortcut. Additional paid plans are coming soon.
            </p>
          </div>

          {/* Optional Private Child Picture Upload */}
          <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Upload Child Picture <span className="text-sky-700">(Optional)</span>
                </p>
                <p className="text-[11px] text-slate-600">
                  Stored privately for your family only—never shared or publicly accessible.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-sky-900 bg-white border border-sky-300 hover:bg-sky-100 rounded-full cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{childPictureDataUrl ? 'Replace Picture' : 'Upload Picture'}</span>
                </button>
                {childPictureDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setChildPictureDataUrl(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-full cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            {childPictureDataUrl && (
              <div className="flex items-center gap-3 pt-1">
                <img
                  src={childPictureDataUrl}
                  alt="Child profile preview"
                  className="w-14 h-14 rounded-2xl object-cover border-2 border-sky-300 bg-white"
                />
                <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" />
                  Private preview ready (PNG/JPEG/WebP verified)
                </span>
              </div>
            )}
          </div>

          {/* Parental Consent */}
          <label className="flex items-start gap-2.5 bg-amber-50/80 border border-amber-200 rounded-2xl p-3.5 text-xs text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-purple-600 rounded cursor-pointer"
            />
            <span>
              <strong>Parental Consent:</strong> I am the parent or legal guardian and consent to PIKKO creating a private, ad-free creative profile for my child.
            </span>
          </label>

          {error && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onSwitchToSignIn();
              }}
              className="text-xs font-bold text-purple-700 hover:underline text-left cursor-pointer"
            >
              Already have an account? Sign In
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-3 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Creating Account...' : 'Create Parent Account'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          {/* Confirmation Box for Parent-Chosen PIN */}
          <div className="rounded-2xl bg-purple-50 border-2 border-purple-300 p-4 flex items-start gap-3">
            <Lock className="w-5 h-5 text-purple-700 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 space-y-1">
              <p className="text-sm font-bold text-purple-950">
                Your 6-Digit Parent PIN Is Active
              </p>
              <p className="leading-relaxed">
                Your chosen 6-digit PIN is securely hashed and saved. Keep it private—you will need it to open Parent Settings, Registered Devices, and Child Activity from {childName || 'your child'}&apos;s screen.
              </p>
            </div>
          </div>

          {/* Email Ownership Verification Box */}
          <div
            className={`rounded-2xl border-2 p-4 space-y-2.5 ${
              parent?.emailVerified
                ? 'bg-emerald-50 border-emerald-300'
                : 'bg-amber-50 border-amber-300'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
                <MailCheck className="w-5 h-5 text-purple-700" />
                <span>
                  {parent?.emailVerified
                    ? `Email Verified (${parent.email})`
                    : `Confirm Email Ownership (${parent?.email})`}
                </span>
              </p>
              {parent?.emailVerified ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-white border border-emerald-300 px-3 py-1 rounded-full">
                  <Check className="w-3.5 h-3.5" />
                  Verified
                </span>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    setError(null);
                    try {
                      const res = await resendVerification();
                      if (res.verificationPreviewToken) {
                        setManualVerifyToken(res.verificationPreviewToken);
                      }
                      if (res.message) setInfo(res.message);
                    } catch (err) {
                      setError(
                        err instanceof Error ? err.message : 'Unable to resend verification email.'
                      );
                    }
                  }}
                  className="text-xs font-bold text-purple-700 hover:underline cursor-pointer"
                >
                  Resend Verification
                </button>
              )}
            </div>

            {!parent?.emailVerified && (
              <div className="space-y-2">
                <p className="text-xs text-slate-700">
                  Enter your verification code or click below to confirm email ownership:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={manualVerifyToken}
                    onChange={(e) => setManualVerifyToken(e.target.value)}
                    placeholder="Verification code"
                    className="flex-1 min-w-[180px] px-3 py-1.5 text-xs rounded-xl border border-amber-300 bg-white"
                  />
                  <button
                    type="button"
                    disabled={busy || !manualVerifyToken.trim()}
                    onClick={() => handleVerifyEmail(manualVerifyToken.trim())}
                    className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-full cursor-pointer"
                  >
                    Confirm Email
                  </button>
                  {pendingVerificationToken && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleVerifyEmail(pendingVerificationToken)}
                      className="px-4 py-1.5 text-xs font-bold text-purple-900 bg-white border border-purple-300 hover:bg-purple-50 rounded-full cursor-pointer"
                    >
                      Quick Verify
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Honest Subscription Status Summary */}
          <div
            className={`rounded-2xl border-2 p-4 space-y-2 ${
              isAwaitingPayment
                ? 'border-amber-300 bg-amber-50/75'
                : 'border-emerald-300 bg-emerald-50/75'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
                {isAwaitingPayment ? (
                  <Clock className="w-4 h-4 text-amber-700" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                )}
                <span>
                  {isAwaitingPayment
                    ? `Selected Plan: ${recordedPlanInfo.name} (${recordedPlanInfo.price}${recordedPlanInfo.period})`
                    : `Active Plan: ${activePlanInfo.name} (${activePlanInfo.price}${activePlanInfo.period})`}
                </span>
              </p>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                  isAwaitingPayment
                    ? 'bg-amber-200/80 text-amber-950'
                    : 'bg-emerald-200/70 text-emerald-950'
                }`}
              >
                {isAwaitingPayment ? 'Awaiting Payment Verification' : 'Active'}
              </span>
            </div>

            {isAwaitingPayment ? (
              <p className="text-xs text-slate-700 leading-relaxed">
                Payment processing is not active yet. Your workspace uses the <strong>Free ($0/month)</strong> tier (5 daily pictures &amp; 1 device).
              </p>
            ) : (
              <p className="text-xs text-slate-700 leading-relaxed">
                {activePlanInfo.summary} Device limit:{' '}
                <strong className="tabular-nums">{parent?.deviceLimit ?? 1}</strong>.
              </p>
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

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleCloseAndFinish}
              className="px-6 py-3 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
            >
              Open {childName.trim() || 'Child'}&apos;s Activity →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface CreateAccountModalProps {
  onSuccessToDashboard: () => void;
  onSwitchToSignIn: () => void;
}

export const CreateAccountModal: React.FC<CreateAccountModalProps> = ({
  onSuccessToDashboard,
  onSwitchToSignIn,
}) => {
  const { createAccountModalOpen, closeCreateAccountModal } = useAuth();

  if (!createAccountModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-sky-900/25 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-account-title"
    >
      <CreateAccountPanel
        mode="modal"
        onClose={closeCreateAccountModal}
        onSuccessToDashboard={onSuccessToDashboard}
        onSwitchToSignIn={onSwitchToSignIn}
      />
    </div>
  );
};
