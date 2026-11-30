import React from 'react';
import { ArrowRight, Sparkles, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PikkoPage } from '../data/phase1Data';
import { PaintSplashDoodle, RainbowArcDoodle } from './PaintbookDecorations';
import { PikkoMascotSvg } from './PikkoMascotSvg';
import { PikkoIcon, PikkoIconName } from './icons/PikkoIcon';

interface HowItWorksSectionProps {
  onNavigate?: (page: PikkoPage) => void;
}

const JOURNEY_STEPS: {
  num: string;
  title: string;
  description: string;
  accent: string;
  badgeColor: string;
  icon: PikkoIconName;
}[] = [
  {
    num: '01',
    title: 'Explore Pico Play or create a family account.',
    description:
      'Jump straight into sample illustrations with zero sign-up, or set up a Free family account in under a minute.',
    accent: 'bg-sky-100/85 border-[#1E1B4B]/15',
    badgeColor: 'bg-sky-600 text-white',
    icon: 'playground',
  },
  {
    num: '02',
    title: "Parents set up their child's profile and Parent PIN.",
    description:
      'Choose an age-appropriate complexity level, favourite themes, and a private 6-digit Parent PIN.',
    accent: 'bg-purple-100/85 border-[#1E1B4B]/15',
    badgeColor: 'bg-purple-700 text-white',
    icon: 'account',
  },
  {
    num: '03',
    title: 'Children choose pictures and enjoy colouring.',
    description:
      'Kids colour calmly in a full-screen workspace using crayon, paintbrush, bucket fill, and eraser tools.',
    accent: 'bg-amber-100/90 border-[#1E1B4B]/15',
    badgeColor: 'bg-amber-400 text-slate-950',
    icon: 'crayon',
  },
  {
    num: '04',
    title: 'Parents can view saved artwork and activity.',
    description:
      'Every saved masterpiece stays organised per child so parents can celebrate progress anytime.',
    accent: 'bg-emerald-100/85 border-[#1E1B4B]/15',
    badgeColor: 'bg-emerald-700 text-white',
    icon: 'myCreations',
  },
  {
    num: '05',
    title: 'Print and share artwork according to account permissions.',
    description:
      'Download PNGs, print on standard home paper, or generate private family share links without exposing child names.',
    accent: 'bg-rose-100/85 border-[#1E1B4B]/15',
    badgeColor: 'bg-[#FF5A5F] text-white',
    icon: 'approve',
  },
];

export const HowItWorksSection: React.FC<HowItWorksSectionProps> = ({ onNavigate }) => {
  const { parent } = useAuth();

  return (
    <section
      id="how-it-works"
      className="relative overflow-hidden py-10 sm:py-14 bg-gradient-to-b from-amber-50/70 via-[#FFFDF7] to-sky-100/50 pikko-paper-dots border-b-2 border-[#1E1B4B]/10 min-h-[calc(100vh-180px)]"
    >
      <PaintSplashDoodle
        color="#FFD166"
        className="hidden lg:block w-16 h-16 absolute top-10 right-8 opacity-85"
      />
      <div className="relative max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-10 space-y-9">
        <div className="bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-6 sm:p-8 pikko-paintbook-card flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-emerald-900 bg-emerald-100 border-2 border-[#1E1B4B]/15 px-3.5 py-1.5 rounded-full">
              <Sparkles className="w-4 h-4 text-emerald-700" />
              <span>Step-by-Step Guide</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 text-balance leading-tight">
              How PIKKO Works
            </h1>
            <p className="text-base sm:text-lg text-slate-700 leading-relaxed font-medium">
              Five simple steps from your child&apos;s first crayon stroke to fridge-ready printouts.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-sky-100/80 rounded-3xl border-2 border-[#1E1B4B]/15 px-5 py-4 shrink-0">
            <PikkoMascotSvg pose="backpack" className="w-16 h-20 shrink-0" />
            <PikkoMascotSvg pose="bicycle" className="w-20 h-20 shrink-0" />
            <div className="space-y-1 max-w-[190px]">
              <RainbowArcDoodle className="w-20 h-11" />
              <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
                Calm, screen-positive playtime at home or on the go.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
          {JOURNEY_STEPS.map((step) => (
            <div
              key={step.num}
              className={`rounded-3xl border-2 ${step.accent} p-5 sm:p-6 flex flex-col justify-between space-y-4 pikko-paintbook-card`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className={`font-display text-xs font-bold px-3 py-1 rounded-full border-2 border-[#1E1B4B]/15 tabular-nums ${step.badgeColor}`}
                  >
                    Step {step.num}
                  </span>
                  <PikkoIcon name={step.icon} className="w-9 h-9" />
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900 leading-snug">
                  {step.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {onNavigate && (
          <div className="rounded-3xl bg-white border-2 border-[#1E1B4B]/15 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pikko-paintbook-card">
            <div className="space-y-1">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                Ready to see PIKKO in action?
              </h2>
              <p className="text-sm text-slate-700">
                Try the colouring canvas right now in Pico Play or start a Free family account.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('pico-play')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-bold text-white bg-[#FF5A5F] hover:bg-[#E0484D] border-2 border-[#1E1B4B]/20 shadow-[0_4px_0_rgba(30,27,75,0.16)] cursor-pointer"
              >
                <span>Explore Pico Play</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(parent ? 'dashboard' : 'register')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-bold text-slate-950 bg-amber-300 hover:bg-amber-400 border-2 border-[#1E1B4B]/20 shadow-[0_4px_0_rgba(30,27,75,0.14)] cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{parent ? 'Open Child Activity' : 'Create Free Account'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
