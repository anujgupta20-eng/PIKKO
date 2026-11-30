import React from 'react';
import { Mail, ShieldCheck } from 'lucide-react';
import { isFeatureVisible } from '../config/features';
import { useAuth } from '../context/AuthContext';
import { PikkoOfficialLogo } from './PikkoBrandAssets';
import { PlayfulCrayonDoodle, SparkleStarDoodle } from './PaintbookDecorations';
import { PikkoIcon, PikkoIconName } from './icons/PikkoIcon';
import { PikkoPage } from '../data/phase1Data';

interface FooterProps {
  onNavigate: (page: PikkoPage) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { parent } = useAuth();

  const footerLinks: { label: string; page: PikkoPage; icon: PikkoIconName; show: boolean }[] = [
    { label: 'Home', page: 'home', icon: 'home', show: true },
    { label: 'Pico Play', page: 'pico-play', icon: 'playground', show: true },
    { label: 'How PIKKO Works', page: 'how-it-works', icon: 'myCreations', show: true },
    { label: 'Plans & Soft Launch', page: 'pricing', icon: 'approve', show: true },
    { label: 'Safety', page: 'safety', icon: 'safety', show: true },
    {
      label: 'Create Your Colouring Book',
      page: 'books',
      icon: 'bookCreator',
      show: isFeatureVisible('bookCreator', parent),
    },
    {
      label: 'Shop PIKKO',
      page: 'shop',
      icon: 'shop',
      show: isFeatureVisible('marketplace', parent),
    },
    { label: 'Parent Account', page: 'account', icon: 'account', show: true },
  ];

  return (
    <footer className="relative overflow-hidden bg-gradient-to-b from-sky-100 via-sky-50 to-amber-100/70 pikko-paper-dots text-slate-900 border-t-2 border-[#1E1B4B]/12">
      <div className="rainbow-divider w-full" />
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-10 py-10 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 pb-8 border-b-2 border-[#1E1B4B]/10">
          {/* Section 1: Explore PIKKO */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <SparkleStarDoodle color="#FFD166" className="w-6 h-6" />
              <span>Explore PIKKO</span>
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2 text-sm text-slate-800 font-semibold">
              {footerLinks
                .filter((link) => link.show)
                .map((link) => (
                  <li key={link.page}>
                    <button
                      type="button"
                      onClick={() => onNavigate(link.page)}
                      className="inline-flex items-center gap-2 hover:text-purple-800 transition-colors cursor-pointer py-0.5"
                    >
                      <PikkoIcon name={link.icon} className="w-5 h-5" />
                      <span>{link.label}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>

          {/* Section 2: Child Privacy & Parent Control */}
          <div className="md:col-span-4 bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-5 sm:p-6 space-y-2.5 pikko-paintbook-card self-start">
            <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>Child Privacy &amp; Parent Control</span>
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              Built for young hands with parent-supervised accounts, a six-digit Parent PIN, zero public chat and zero targeted advertising to children.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('safety')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:text-emerald-950 hover:underline cursor-pointer pt-1"
            >
              <span>Read Child Privacy &amp; Safety →</span>
            </button>
          </div>

          {/* Section 3: Connect With Us */}
          <div className="md:col-span-4 bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-5 sm:p-6 space-y-2.5 pikko-paintbook-card self-start relative">
            <PlayfulCrayonDoodle
              color="#FF5A5F"
              className="hidden sm:block w-11 h-11 absolute -top-4 -right-3 rotate-12"
            />
            <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <Mail className="w-5 h-5 text-purple-700 shrink-0" />
              <span>Connect With Us</span>
            </h3>
            <p className="text-sm text-slate-700">
              Questions, feedback or parent support?
            </p>
            <a
              href="mailto:coloring.pikko@gmail.com"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-purple-800 hover:underline break-all"
            >
              coloring.pikko@gmail.com
            </a>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold text-slate-700">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="bg-white inline-flex items-center px-4 py-2 rounded-2xl border-2 border-[#1E1B4B]/15 pikko-paintbook-card cursor-pointer"
            aria-label="Go to PIKKO Home"
          >
            <PikkoOfficialLogo className="h-10 w-auto" />
          </button>
          <p>© {new Date().getFullYear()} PIKKO. Free Soft Launch Edition. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};
