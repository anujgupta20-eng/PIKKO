import React from 'react';
import { FolderHeart, Laptop, Lock, Share2, SlidersHorizontal } from 'lucide-react';
import { PikkoPage } from '../data/phase1Data';
import { PaintSplashDoodle, SparkleStarDoodle } from './PaintbookDecorations';
import { PikkoMascotSvg } from './PikkoMascotSvg';
import { PikkoIcon } from './icons/PikkoIcon';

interface HomeParentStudioSectionProps {
  onNavigate: (page: PikkoPage) => void;
}

const PARENT_STUDIO_CAPABILITIES = [
  {
    title: 'Child Profile & Daily Categories',
    description:
      'Update your child’s name, age complexity level, and up to two favourite themes for their daily allocation.',
    icon: <SlidersHorizontal className="w-5 h-5 text-purple-800" />,
    bg: 'bg-purple-100/80 border-[#1E1B4B]/15',
  },
  {
    title: 'Saved Artwork & Activity View',
    description:
      'Review saved colouring creations and daily progress cleanly from the parent dashboard.',
    icon: <FolderHeart className="w-5 h-5 text-rose-700" />,
    bg: 'bg-rose-100/80 border-[#1E1B4B]/15',
  },
  {
    title: 'Device Access & My PIKKO Shortcuts',
    description:
      'Manage registered computers and create one-click desktop shortcuts so kids jump straight to colouring.',
    icon: <Laptop className="w-5 h-5 text-sky-800" />,
    bg: 'bg-sky-100/85 border-[#1E1B4B]/15',
  },
  {
    title: 'Private Family Artwork Sharing',
    description:
      'Generate safe share links for relatives without exposing your child’s personal profile details.',
    icon: <Share2 className="w-5 h-5 text-emerald-800" />,
    bg: 'bg-emerald-100/80 border-[#1E1B4B]/15',
  },
];

export const HomeParentStudioSection: React.FC<HomeParentStudioSectionProps> = ({
  onNavigate,
}) => {
  return (
    <section
      id="parent-studio"
      className="relative overflow-hidden py-12 sm:py-16 bg-gradient-to-br from-sky-100/75 via-[#FFFDF7] to-amber-100/50 pikko-paper-dots border-b-2 border-[#1E1B4B]/10"
    >
      <PaintSplashDoodle
        color="#38BDF8"
        className="hidden lg:block w-16 h-16 absolute -top-3 right-12 opacity-80"
      />
      <div className="relative max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-3">
              <p className="text-sm font-bold text-sky-800 inline-flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-full border-2 border-[#1E1B4B]/15 shadow-2xs">
                <PikkoIcon name="account" className="w-5 h-5" />
                <span>For Parents &amp; Guardians</span>
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 leading-tight">
                Parent Studio
              </h2>
              <p className="text-base sm:text-lg font-bold text-purple-900">
                Daily categories, 6-digit PIN and family artwork sharing.
              </p>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                Manage your child&apos;s creative profile, view saved artwork and daily colouring activity, and control registered device access from one protected place.
              </p>
            </div>

            <div className="relative flex items-center gap-4 bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-5 pikko-paintbook-card max-w-md">
              <SparkleStarDoodle
                color="#FFD166"
                className="w-8 h-8 absolute -top-3 -right-3"
              />
              <PikkoMascotSvg pose="reading" className="w-16 h-20 shrink-0" />
              <div className="space-y-2.5">
                <p className="text-xs sm:text-sm font-medium text-slate-700 leading-snug">
                  Signed-in parents can unlock full studio controls anytime with their 6-digit PIN.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('account')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold text-purple-950 bg-amber-300 hover:bg-amber-400 border-2 border-[#1E1B4B]/15 shadow-[0_3px_0_rgba(30,27,75,0.12)] transition-transform hover:-translate-y-0.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Open Parent Studio</span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            {PARENT_STUDIO_CAPABILITIES.map((item) => (
              <div
                key={item.title}
                className={`rounded-3xl border-2 ${item.bg} p-5 sm:p-6 space-y-2.5 pikko-paintbook-card`}
              >
                <div className="w-11 h-11 rounded-2xl bg-white border-2 border-[#1E1B4B]/15 flex items-center justify-center shadow-2xs">
                  {item.icon}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
