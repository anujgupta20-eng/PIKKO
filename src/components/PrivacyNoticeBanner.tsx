import React from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface PrivacyNoticeBannerProps {
  visible: boolean;
  onChoice: (acceptedAnalytics: boolean) => void;
}

export const PrivacyNoticeBanner: React.FC<PrivacyNoticeBannerProps> = ({
  visible,
  onChoice,
}) => {
  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie and Privacy Notice"
      className="fixed bottom-4 left-4 right-4 z-40 max-w-3xl mx-auto bg-white/95 backdrop-blur-md rounded-2xl border-2 border-sky-300 shadow-xl px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
          <ShieldCheck className="w-5 h-5 text-emerald-700" />
        </div>
        <div className="text-xs text-slate-700 leading-relaxed">
          <p className="font-bold text-slate-900">Kid-Safe Privacy &amp; Simple Analytics</p>
          <p>
            PIKKO never shows ads or tracks children. We only count anonymous page visits and approximate country to improve the playground.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <button
          type="button"
          onClick={() => onChoice(false)}
          className="px-3.5 py-2 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={() => onChoice(true)}
          className="px-4 py-2 rounded-full text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
        >
          Accept
        </button>
        <button
          type="button"
          onClick={() => onChoice(false)}
          aria-label="Dismiss privacy notice"
          className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
