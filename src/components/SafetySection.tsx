import React from 'react';
import {
  Ban,
  Eye,
  Lock,
  Mail,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PikkoPage } from '../data/phase1Data';
import { PaintSplashDoodle, SparkleStarDoodle } from './PaintbookDecorations';
import { PikkoOfficialMascot } from './PikkoBrandAssets';

interface SafetySectionProps {
  onNavigate: (page: PikkoPage) => void;
}

const SAFETY_COMMITMENTS = [
  {
    title: 'Ad-free experience',
    description: 'No banner ads, pop-up offers, or sponsored links inside the website or workspace.',
    icon: <Ban className="w-5 h-5 text-amber-800" />,
    iconBg: 'bg-white border-[#1E1B4B]/15',
    cardBg: 'bg-amber-100/80 border-[#1E1B4B]/15',
  },
  {
    title: 'Parent-supervised accounts',
    description: 'Parents register, verify ownership, and stay in charge of their child’s space.',
    icon: <ShieldCheck className="w-5 h-5 text-emerald-800" />,
    iconBg: 'bg-white border-[#1E1B4B]/15',
    cardBg: 'bg-emerald-100/80 border-[#1E1B4B]/15',
  },
  {
    title: 'Six-digit Parent PIN',
    description: 'Account settings, child profile edits, and external sharing stay locked behind your PIN.',
    icon: <Lock className="w-5 h-5 text-purple-800" />,
    iconBg: 'bg-white border-[#1E1B4B]/15',
    cardBg: 'bg-purple-100/80 border-[#1E1B4B]/15',
  },
  {
    title: 'No public chat',
    description: 'Zero social feeds, zero direct messaging, and zero contact with strangers.',
    icon: <Ban className="w-5 h-5 text-rose-800" />,
    iconBg: 'bg-white border-[#1E1B4B]/15',
    cardBg: 'bg-rose-100/80 border-[#1E1B4B]/15',
  },
  {
    title: 'No targeted advertising to children',
    description: 'Child profiles and saved artwork are never profiled for behavioural ads.',
    icon: <Eye className="w-5 h-5 text-sky-800" />,
    iconBg: 'bg-white border-[#1E1B4B]/15',
    cardBg: 'bg-sky-100/85 border-[#1E1B4B]/15',
  },
  {
    title: 'Parent-controlled account settings and sharing',
    description: 'Optional profile pictures and shared artwork links remain strictly parent-approved.',
    icon: <SlidersHorizontal className="w-5 h-5 text-teal-800" />,
    iconBg: 'bg-white border-[#1E1B4B]/15',
    cardBg: 'bg-teal-100/80 border-[#1E1B4B]/15',
  },
];

export const SafetySection: React.FC<SafetySectionProps> = ({ onNavigate }) => {
  const { parent } = useAuth();

  return (
    <section
      id="safety-page"
      className="relative overflow-hidden py-10 sm:py-14 bg-gradient-to-b from-emerald-100/60 via-[#FFFDF7] to-sky-100/60 pikko-paper-dots min-h-[calc(100vh-180px)]"
    >
      <PaintSplashDoodle
        color="#2EC4B6"
        className="hidden lg:block w-16 h-16 absolute top-10 right-10 opacity-80"
      />
      <div className="relative max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-10 space-y-8 sm:space-y-10">
        {/* Page Header */}
        <div className="bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-6 sm:p-8 pikko-paintbook-card grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-emerald-900 bg-emerald-100 border-2 border-[#1E1B4B]/15 px-3.5 py-1.5 rounded-full">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Child Privacy &amp; Safety</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 text-balance leading-tight">
              Transparent Parent Controls, Zero Clutter
            </h1>
            <p className="text-base sm:text-lg text-slate-700 leading-relaxed max-w-3xl font-medium">
              A joyful, ad-free online colouring playground built for curious young artists and designed with transparent parent controls.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {parent ? (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-bold text-white bg-purple-700 hover:bg-purple-800 border-2 border-[#1E1B4B]/20 shadow-[0_4px_0_rgba(30,27,75,0.16)] cursor-pointer"
                >
                  <span>Open Child Activity</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-bold text-white bg-[#FF5A5F] hover:bg-[#E0484D] border-2 border-[#1E1B4B]/20 shadow-[0_4px_0_rgba(30,27,75,0.16)] cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Create Free Account</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-3xl bg-amber-100 border-2 border-[#1E1B4B]/20 p-3 flex items-center justify-center pikko-paintbook-card overflow-hidden">
              <SparkleStarDoodle color="#FFD166" className="w-8 h-8 absolute top-2 right-2" />
              <PikkoOfficialMascot className="w-full h-full" />
            </div>
          </div>
        </div>

        {/* Core 6 Safety Commitments */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {SAFETY_COMMITMENTS.map((item) => (
            <div
              key={item.title}
              className={`rounded-3xl border-2 ${item.cardBg} p-6 flex items-start gap-4 pikko-paintbook-card`}
            >
              <div
                className={`w-11 h-11 rounded-2xl border-2 flex items-center justify-center shrink-0 ${item.iconBg}`}
              >
                {item.icon}
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 leading-snug">
                  {item.title}
                </h2>
                <p className="text-sm text-slate-800 mt-1.5 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Transparent Platform Implementation Details (Verified Against Runtime Behaviour) */}
        <div className="bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 pikko-paintbook-card">
          <div className="space-y-2 max-w-3xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              How PIKKO Protects Your Child&apos;s Workspace
            </h2>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              Child profile pictures are stored privately and served only to authenticated family sessions with no public URLs. Once signed in, the child workspace never loads public page-visit analytics, contains zero third-party ad scripts, and keeps external sharing, device management, and profile edits behind the parent&apos;s 6-digit PIN.
            </p>
          </div>
          <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Parent Privacy &amp; Safety Questions
            </p>
            <a
              href="mailto:coloring.pikko@gmail.com"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 border-2 border-[#1E1B4B]/20 shadow-[0_4px_0_rgba(30,27,75,0.16)]"
            >
              <Mail className="w-4 h-4" />
              <span>coloring.pikko@gmail.com</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
