import React, { useState } from 'react';
import { Check, Info, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PRICING_PLANS, PikkoPage, PricingPlan } from '../data/phase1Data';
import { PaintSplashDoodle, SparkleStarDoodle } from './PaintbookDecorations';
import { PikkoOfficialMascot } from './PikkoBrandAssets';
import { PikkoIcon } from './icons/PikkoIcon';

interface PricingSectionProps {
  onNavigate?: (page: PikkoPage) => void;
}

export const PricingSection: React.FC<PricingSectionProps> = ({ onNavigate }) => {
  const {
    parent,
    openCreateAccountModal,
    setPreselectedRegistrationPlan,
    requestParentAccess,
  } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);

  const handlePlanButtonClick = (plan: PricingPlan) => {
    if (plan.id !== 'free') return;
    if (!parent) {
      setPreselectedRegistrationPlan('free');
      if (onNavigate) {
        onNavigate('register');
      } else {
        openCreateAccountModal('free');
      }
      return;
    }
    setSelectedPlan(plan);
  };

  return (
    <section
      id="pricing"
      className="relative overflow-hidden py-10 sm:py-14 bg-gradient-to-b from-purple-100/60 via-[#FFFDF7] to-amber-50/60 pikko-paper-dots border-b-2 border-[#1E1B4B]/10 min-h-[calc(100vh-180px)]"
    >
      <PaintSplashDoodle
        color="#9B5DE5"
        className="hidden lg:block w-16 h-16 absolute top-10 right-10 opacity-75"
      />
      <div className="relative max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-10 space-y-8">
        <div className="bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-6 sm:p-8 pikko-paintbook-card flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-purple-900 bg-purple-100 border-2 border-[#1E1B4B]/15 px-3.5 py-1.5 rounded-full">
              <PikkoIcon name="approve" className="w-5 h-5" />
              <span>Soft Launch Membership</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 text-balance leading-tight">
              Plans &amp; Soft Launch
            </h1>
            <p className="text-base sm:text-lg text-slate-700 leading-relaxed font-medium">
              Start Free ($0) today — paid family upgrades arrive in a later launch phase.
            </p>
          </div>
          <div className="inline-flex items-center gap-2.5 bg-amber-100 border-2 border-[#1E1B4B]/15 rounded-2xl px-4 py-3 shrink-0">
            <Sparkles className="w-5 h-5 text-amber-700 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-slate-900">
              No card required during Soft Launch
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {(() => {
            const freePlan = PRICING_PLANS.find((p) => p.id === 'free') || PRICING_PLANS[0];
            const isUserCurrent = parent?.subscriptionPlan === 'free';
            return (
              <div
                className={`lg:col-span-7 rounded-3xl border-2 p-7 flex flex-col justify-between relative ${freePlan.accentBg} border-[#1E1B4B]/20 ring-4 ring-amber-200/80 pikko-paintbook-card`}
              >
                <SparkleStarDoodle
                  color="#FFD166"
                  className="w-10 h-10 absolute -top-4 -right-3"
                />
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-slate-900">
                        {freePlan.name}
                      </h2>
                      <p className="inline-block text-xs font-bold mt-1.5 px-2.5 py-0.5 rounded-full bg-emerald-200 text-emerald-950">
                        Available now · $0/month
                      </p>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <span className="font-display text-3xl font-bold text-slate-900">
                        {freePlan.price}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">{freePlan.period}</span>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-800">{freePlan.summary}</p>

                  <ul className="space-y-2.5 pt-3 border-t-2 border-slate-200/80">
                    {freePlan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2.5 text-sm text-slate-900 font-medium"
                      >
                        <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6 space-y-3">
                  {freePlan.restrictionNote && (
                    <p className="text-xs font-semibold border rounded-2xl px-3.5 py-2.5 flex items-start gap-2 text-slate-800 bg-white border-[#1E1B4B]/15">
                      <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                      <span>{freePlan.restrictionNote}</span>
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => handlePlanButtonClick(freePlan)}
                    className="w-full py-3.5 px-5 rounded-full text-sm font-bold transition-all text-white bg-[#FF5A5F] hover:bg-[#E0484D] border-2 border-[#1E1B4B]/20 shadow-[0_4px_0_rgba(30,27,75,0.16)] cursor-pointer"
                  >
                    {isUserCurrent
                      ? 'Your Active Free Plan'
                      : !parent
                      ? freePlan.ctaLabel
                      : 'View Free Plan'}
                  </button>
                </div>
              </div>
            );
          })()}

          <div className="lg:col-span-5 rounded-3xl border-2 border-[#1E1B4B]/15 bg-white p-7 flex flex-col justify-between pikko-paintbook-card">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-purple-900 bg-purple-100 border border-purple-200 px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Future Family Upgrades</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Pricing coming soon
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                During our initial Soft Launch, every family joins on the Free ($0) plan so we can listen to real parents and children first. Optional paid upgrades—including full 14-category browsing, watermark-free printing, extra family devices, and printed keepsakes—will launch in a later phase.
              </p>
              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 space-y-1.5 text-xs text-slate-700">
                <p className="font-bold text-slate-900">What&apos;s coming later?</p>
                <p>Full colouring library access, extra registered family devices, and optional creative studio packs.</p>
              </div>
            </div>

            <div className="pt-6">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-slate-800">
                <strong className="font-display text-slate-900 block mb-0.5">
                  Share Soft Launch Feedback
                </strong>
                <span>
                  Tell us what your family loves at{' '}
                  <a
                    href="mailto:coloring.pikko@gmail.com"
                    className="font-bold text-purple-800 hover:underline"
                  >
                    coloring.pikko@gmail.com
                  </a>
                  .
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Plan Details Modal for Signed-In Families */}
      {selectedPlan && (
        <div
          className="fixed inset-0 z-50 bg-sky-900/25 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="plan-modal-title"
        >
          <div className="bg-white rounded-3xl border-2 border-purple-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white border border-purple-200 p-0.5 shrink-0 overflow-hidden">
                  <PikkoOfficialMascot className="w-full h-full" />
                </div>
                <div>
                  <p className="text-xs font-bold text-purple-700">Active Free Plan</p>
                  <h3 id="plan-modal-title" className="font-display text-2xl font-bold text-slate-900">
                    {selectedPlan.name} ({selectedPlan.price}
                    {selectedPlan.period})
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                aria-label="Close plan details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{selectedPlan.summary}</p>
            <div className="flex items-center justify-end gap-2 pt-2">
              {parent && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlan(null);
                    requestParentAccess('account');
                  }}
                  className="px-4 py-2.5 text-xs font-bold text-purple-900 bg-purple-100 hover:bg-purple-200 rounded-full cursor-pointer"
                >
                  Open Account Settings
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="px-5 py-2.5 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-full cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
