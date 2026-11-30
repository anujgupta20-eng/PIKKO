import React from 'react';
import { ArrowRight, Lock, Palette, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  PaintSplashDoodle,
  PlayfulCrayonDoodle,
  RainbowArcDoodle,
  SparkleStarDoodle,
} from './PaintbookDecorations';
import { PikkoOfficialLogo, PikkoOfficialMascot } from './PikkoBrandAssets';
import { PikkoMascotSvg } from './PikkoMascotSvg';
import { PikkoIcon } from './icons/PikkoIcon';
import { PikkoPage } from '../data/phase1Data';

interface HeroSectionProps {
  onNavigate: (page: PikkoPage) => void;
}

const KEY_FEATURES: {
  title: string;
  accent: string;
  iconBg: string;
  icon: React.ReactNode;
}[] = [
  {
    title: 'Colour sample pictures right away in Pico Play.',
    accent: 'border-[#1E1B4B]/15 bg-[#FF5A5F]/12',
    iconBg: 'bg-white border-[#1E1B4B]/15 text-[#D9383D]',
    icon: <Palette className="w-5 h-5" />,
  },
  {
    title: '5 fresh daily pages with a Free account.',
    accent: 'border-[#1E1B4B]/15 bg-amber-100/90',
    iconBg: 'bg-white border-[#1E1B4B]/15 text-amber-700',
    icon: <Sparkles className="w-5 h-5" />,
  },
  {
    title: '6-digit Parent PIN keeps controls safe.',
    accent: 'border-[#1E1B4B]/15 bg-purple-100/85',
    iconBg: 'bg-white border-[#1E1B4B]/15 text-purple-800',
    icon: <Lock className="w-5 h-5" />,
  },
  {
    title: 'Zero ads, zero pop-ups, zero public chat.',
    accent: 'border-[#1E1B4B]/15 bg-teal-100/85',
    iconBg: 'bg-white border-[#1E1B4B]/15 text-teal-800',
    icon: <ShieldCheck className="w-5 h-5" />,
  },
];

const PLAYGROUND_WORLD_PREVIEWS = [
  { label: 'Dinosaurs', icon: 'dinosaurs' as const, tint: 'bg-emerald-100/85 border-[#1E1B4B]/15' },
  { label: 'Space', icon: 'space' as const, tint: 'bg-sky-100/85 border-[#1E1B4B]/15' },
  { label: 'Animals', icon: 'animals' as const, tint: 'bg-amber-100/90 border-[#1E1B4B]/15' },
  { label: 'Fantasy', icon: 'fantasy' as const, tint: 'bg-purple-100/85 border-[#1E1B4B]/15' },
  { label: 'Fish & Sea', icon: 'fish' as const, tint: 'bg-cyan-100/85 border-[#1E1B4B]/15' },
  { label: 'Vehicles', icon: 'vehicles' as const, tint: 'bg-rose-100/85 border-[#1E1B4B]/15' },
];

const MINI_HOW_IT_WORKS = [
  {
    num: '1',
    title: 'Pick & Colour',
    desc: 'Start on Pico Play or sign in to a child profile.',
    bg: 'bg-sky-100/80 border-[#1E1B4B]/15',
    badge: 'bg-sky-600 text-white',
  },
  {
    num: '2',
    title: 'Save & Print',
    desc: 'Keep finished masterpieces and print crisp outlines.',
    bg: 'bg-amber-100/85 border-[#1E1B4B]/15',
    badge: 'bg-amber-500 text-slate-950',
  },
  {
    num: '3',
    title: 'Share Safely',
    desc: 'Parents stay in charge with a 6-digit PIN.',
    bg: 'bg-emerald-100/80 border-[#1E1B4B]/15',
    badge: 'bg-emerald-600 text-white',
  },
];

export const HeroSection: React.FC<HeroSectionProps> = ({ onNavigate }) => {
  const { parent, activeChild } = useAuth();
  const childActivityLabel = activeChild?.childName
    ? `Open ${activeChild.childName}'s Activity`
    : 'Open Child Activity';

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-gradient-to-br from-sky-100/90 via-[#FFFDF7] to-amber-100/60 pikko-paper-dots pt-5 pb-12 sm:pt-7 sm:pb-16 border-b-2 border-[#1E1B4B]/10"
    >
      {/* Cheerful Background Paintbook Doodles */}
      <PaintSplashDoodle
        color="#FFD166"
        className="hidden md:block w-16 h-16 absolute top-14 left-6 opacity-85"
      />
      <SparkleStarDoodle
        color="#38BDF8"
        className="hidden md:block w-12 h-12 absolute top-24 right-10 opacity-85"
      />
      <RainbowArcDoodle className="hidden lg:block w-36 h-20 absolute bottom-24 left-8 opacity-75" />

      <div className="relative max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-10 space-y-8 sm:space-y-10">
        {/* Soft Launch Announcement Ribbon (Single clear message, no repeated bullets) */}
        <div
          role="region"
          aria-label="PIKKO Soft Launch Announcement"
          className="rounded-3xl bg-white border-2 border-[#1E1B4B]/15 px-5 py-3.5 sm:px-6 sm:py-4 pikko-paintbook-card flex flex-col md:flex-row md:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-300 border-2 border-[#1E1B4B]/15 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-slate-900" />
            </div>
            <div>
              <p className="font-display text-sm sm:text-base font-bold text-purple-900 tracking-wide">
                PIKKO SOFT LAUNCH – NOW OPEN!
              </p>
              <p className="text-xs sm:text-sm text-slate-700 font-medium">
                Try free browser colouring with your family and share feedback anytime at{' '}
                <a
                  href="mailto:coloring.pikko@gmail.com"
                  className="font-bold text-purple-800 hover:underline"
                >
                  coloring.pikko@gmail.com
                </a>
                .
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('pricing')}
            className="self-start md:self-center inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-purple-900 bg-purple-100 hover:bg-purple-200 border-2 border-[#1E1B4B]/15 px-4 py-2 rounded-full whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span>See Plans &amp; Soft Launch →</span>
          </button>
        </div>

        {/* Main Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3.5">
              <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold tracking-wider uppercase text-emerald-900 bg-emerald-100 border-2 border-[#1E1B4B]/15 px-3.5 py-1.5 rounded-full">
                <span>FREE TO COLOUR TODAY · AD-FREE &amp; PARENT-SAFE</span>
              </p>

              <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl font-bold text-slate-900 leading-[1.06] tracking-tight text-balance">
                A Bright, Safe Colouring World for Curious Kids!
              </h1>

              <p className="text-base sm:text-lg text-slate-800 max-w-xl leading-relaxed font-medium">
                Grab a crayon, brush, or magic paint bucket right in your browser. Save favourites, print crisp outlines at home, and enjoy fresh daily pictures made for little hands and BIG imagination.
              </p>
            </div>

            {/* Strictly Two Hero CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('pico-play')}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 text-base font-bold text-white bg-[#FF5A5F] hover:bg-[#E0484D] border-2 border-[#1E1B4B]/20 rounded-full shadow-[0_5px_0_rgba(30,27,75,0.18)] transition-transform hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PikkoIcon name="playground" className="w-7 h-7" />
                <span>Explore Pico Play</span>
              </button>

              {parent ? (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-base font-bold text-slate-950 bg-amber-300 hover:bg-amber-400 border-2 border-[#1E1B4B]/20 rounded-full shadow-[0_5px_0_rgba(30,27,75,0.14)] transition-transform hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PikkoIcon name="myCreations" className="w-7 h-7" />
                  <span>{childActivityLabel}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-base font-bold text-slate-950 bg-amber-300 hover:bg-amber-400 border-2 border-[#1E1B4B]/20 rounded-full shadow-[0_5px_0_rgba(30,27,75,0.14)] transition-transform hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PikkoIcon name="account" className="w-7 h-7" />
                  <span>Create Free Family Account</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Children's Paintbook Desk Composition */}
          <div className="lg:col-span-6 relative">
            <PlayfulCrayonDoodle
              color="#FF5A5F"
              className="hidden sm:block w-14 h-14 absolute -top-5 -left-4 z-10 -rotate-12"
            />
            <PaintSplashDoodle
              color="#2EC4B6"
              className="hidden sm:block w-14 h-14 absolute -bottom-5 -right-3 z-10"
            />

            <div className="bg-amber-100/90 rounded-[2rem] border-3 border-[#1E1B4B]/20 p-4 sm:p-6 pikko-paintbook-card space-y-4">
              {/* Top Framed Official Logo Sheet */}
              <div className="w-full aspect-[16/9] rounded-2xl bg-white border-2 border-[#1E1B4B]/15 flex items-center justify-center overflow-hidden p-3 shadow-inner">
                <PikkoOfficialLogo className="w-full h-full" />
              </div>

              {/* Bottom Paintbox Palette & Mascot Artists Vignette */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-7 bg-white rounded-2xl border-2 border-[#1E1B4B]/15 px-4 py-3 flex items-center gap-3">
                  <PikkoMascotSvg pose="painting" className="w-14 h-16 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-display text-base font-bold text-slate-900">
                      Crayon, Brush &amp; Magic Bucket
                    </p>
                    <p className="text-xs font-medium text-slate-600">
                      Pick vibrant colours &amp; stay inside crisp black lines.
                    </p>
                  </div>
                </div>

                <div className="sm:col-span-5 bg-sky-100 rounded-2xl border-2 border-[#1E1B4B]/15 px-3.5 py-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="w-5 h-5 rounded-full bg-[#FF5A5F] border-2 border-[#1E1B4B]" />
                    <span className="w-5 h-5 rounded-full bg-[#FFD166] border-2 border-[#1E1B4B]" />
                    <span className="w-5 h-5 rounded-full bg-[#2EC4B6] border-2 border-[#1E1B4B]" />
                    <span className="w-5 h-5 rounded-full bg-[#9B5DE5] border-2 border-[#1E1B4B]" />
                  </div>
                  <PikkoMascotSvg pose="crayons" className="w-12 h-14 shrink-0" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Key Highlights Strip (4 Concise Paintbook Tiles) */}
        <div
          aria-label="Key PIKKO highlights"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {KEY_FEATURES.map((feat) => (
            <div
              key={feat.title}
              className={`rounded-3xl border-2 ${feat.accent} px-4 py-4 flex items-center gap-3.5 pikko-paintbook-card`}
            >
              <div
                className={`w-11 h-11 rounded-2xl border-2 flex items-center justify-center shrink-0 ${feat.iconBg}`}
              >
                {feat.icon}
              </div>
              <p className="text-sm font-bold text-slate-900 leading-snug">{feat.title}</p>
            </div>
          ))}
        </div>

        {/* Interactive PIKKO Mascot & Theme Shelf (Clicking a theme opens Pico Play directly) */}
        <div className="relative rounded-3xl bg-white border-2 border-[#1E1B4B]/15 p-6 sm:p-8 pikko-paintbook-card grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex items-end gap-2 shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-amber-100 border-2 border-[#1E1B4B]/20 p-1.5 overflow-hidden flex items-center justify-center">
                <PikkoOfficialMascot className="w-full h-full" />
              </div>
              <PikkoMascotSvg pose="painting" className="w-16 h-20 shrink-0" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Hi, I&apos;m PIKKO!
              </h2>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                Pick a favourite world to try in Pico Play right now.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            {PLAYGROUND_WORLD_PREVIEWS.map((world) => (
              <button
                key={world.label}
                type="button"
                onClick={() => onNavigate('pico-play')}
                className={`rounded-2xl border-2 ${world.tint} px-3 py-3.5 flex flex-col items-center text-center gap-1.5 transition-transform hover:-translate-y-0.5 cursor-pointer shadow-2xs`}
              >
                <PikkoIcon name={world.icon} className="w-9 h-9" />
                <span className="text-xs font-bold text-slate-900">{world.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Concise How It Works Mini-Strip + Dedicated Page Previews */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 rounded-3xl bg-white border-2 border-[#1E1B4B]/15 p-5 sm:p-6 pikko-paintbook-card flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-sky-800">
                  How It Works
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  Easy from First Crayon to Fridge Print
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('how-it-works')}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-purple-900 bg-sky-100 hover:bg-sky-200 border-2 border-[#1E1B4B]/15 px-3.5 py-2 rounded-full cursor-pointer"
              >
                <span>See All 5 Steps</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {MINI_HOW_IT_WORKS.map((step) => (
                <div
                  key={step.num}
                  className={`rounded-2xl border-2 ${step.bg} p-4 space-y-1.5`}
                >
                  <span
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-full font-display text-xs font-bold ${step.badge}`}
                  >
                    {step.num}
                  </span>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {step.title}
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('pricing')}
              className="text-left rounded-3xl bg-purple-100/75 hover:bg-purple-100 border-2 border-[#1E1B4B]/15 p-5 flex items-center justify-between gap-4 transition-transform hover:-translate-y-0.5 pikko-paintbook-card cursor-pointer"
            >
              <div className="space-y-1">
                <p className="text-xs font-bold text-purple-900 uppercase tracking-wide">
                  Free $0 Now Open
                </p>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Plans &amp; Soft Launch
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  Explore what&apos;s free today and future family plans.
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-purple-900 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('safety')}
              className="text-left rounded-3xl bg-emerald-100/75 hover:bg-emerald-100 border-2 border-[#1E1B4B]/15 p-5 flex items-center justify-between gap-4 transition-transform hover:-translate-y-0.5 pikko-paintbook-card cursor-pointer"
            >
              <div className="space-y-1">
                <p className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
                  Child Privacy &amp; Safety
                </p>
                <h3 className="font-display text-lg font-bold text-slate-900">Safety</h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  Read our 6 ad-free privacy commitments for families.
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-emerald-900 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
