import React, { useState } from 'react';
import { ArrowLeft, Lock, LogOut, Menu, UserPlus, X } from 'lucide-react';
import { isFeatureVisible } from '../config/features';
import { useAuth } from '../context/AuthContext';
import { PikkoOfficialLogo, PikkoOfficialMascot } from './PikkoBrandAssets';
import { ChildAvatar } from './ChildAvatar';
import { BackgroundMusicPlayer } from './BackgroundMusicPlayer';
import { PikkoIcon, PikkoIconName } from './icons/PikkoIcon';
import { PikkoPage } from '../data/phase1Data';

interface NavbarProps {
  activePage: PikkoPage;
  onNavigate: (page: PikkoPage) => void;
  cartCount: number;
  onOpenCart: () => void;
}

interface NavItem {
  label: string;
  page: PikkoPage;
  icon: PikkoIconName;
  feature?: 'bookCreator' | 'marketplace';
}

const PUBLIC_NAV_ITEMS: NavItem[] = [
  { label: 'Home', page: 'home', icon: 'home' },
  { label: 'Pico Play', page: 'pico-play', icon: 'playground' },
  { label: 'How It Works', page: 'how-it-works', icon: 'myCreations' },
  { label: 'Books', page: 'books', icon: 'bookCreator', feature: 'bookCreator' },
  { label: 'Plans & Soft Launch', page: 'pricing', icon: 'approve' },
  { label: 'Safety', page: 'safety', icon: 'safety' },
  { label: 'Shop', page: 'shop', icon: 'shop', feature: 'marketplace' },
];

const PARENT_NAV_ITEMS: NavItem[] = [
  { label: 'Account Settings', page: 'account', icon: 'account' },
  { label: 'Books', page: 'books', icon: 'bookCreator', feature: 'bookCreator' },
  { label: 'Plans & Soft Launch', page: 'pricing', icon: 'approve' },
  { label: 'Shop', page: 'shop', icon: 'shop', feature: 'marketplace' },
];

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  cartCount,
  onOpenCart,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const {
    parent,
    activeChild,
    activeChildAvatarUrl,
    parentUnlocked,
    isDeviceShortcutSession,
    requestParentAccess,
    lockParentMode,
    signOut,
  } = useAuth();

  const handleNavClick = (page: PikkoPage) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  const childActivityLabel = activeChild?.childName
    ? `${activeChild.childName}'s Activity`
    : 'Child Activity';

  const childNavItems: NavItem[] = [
    { label: childActivityLabel, page: 'dashboard', icon: 'myCreations' },
  ];

  const parentNavItems: NavItem[] = [
    PARENT_NAV_ITEMS[0],
    { label: childActivityLabel, page: 'dashboard', icon: 'myCreations' },
    ...PARENT_NAV_ITEMS.slice(1),
  ];

  const rawLinks = !parent
    ? PUBLIC_NAV_ITEMS
    : parentUnlocked
    ? parentNavItems
    : childNavItems;

  const navLinks = rawLinks.filter(
    (item) => !item.feature || isFeatureVisible(item.feature, parent)
  );

  const showMarketplaceBag =
    isFeatureVisible('marketplace', parent) && cartCount > 0 && (!parent || parentUnlocked);

  return (
    <header className="sticky top-0 z-40 bg-[#FFFDF7]/95 backdrop-blur-md border-b-2 border-[#1E1B4B]/12 shadow-[0_3px_0_rgba(30,27,75,0.05)]">
      <div className="rainbow-divider w-full" />
      <div
        className={`max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-10 flex items-center justify-between gap-3 lg:gap-5 ${
          parent ? 'min-h-16 md:min-h-20 py-1.5' : 'min-h-20 sm:min-h-24 md:min-h-26 py-1.5'
        }`}
      >
        {/* Zone 1: Enlarged Official Pikko Logo 3 on public site; Official Library Mascot after login */}
        <button
          type="button"
          onClick={() => handleNavClick(parent ? (parentUnlocked ? 'account' : 'dashboard') : 'home')}
          className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-purple-600 rounded-2xl cursor-pointer"
          aria-label="PIKKO Home"
        >
          {parent ? (
            <div className="flex items-center gap-2.5">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white border-2 border-amber-300 p-0.5 shadow-2xs overflow-hidden flex items-center justify-center shrink-0">
                <PikkoOfficialMascot className="w-full h-full" />
              </div>
              <div className="text-left leading-tight">
                <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-purple-800 block">
                  PIKKO
                </span>
                <span className="hidden sm:block text-[10px] font-bold text-slate-600">
                  Little hands. BIG imagination!
                </span>
              </div>
            </div>
          ) : (
            <PikkoOfficialLogo className="h-16 sm:h-20 md:h-24 w-auto" />
          )}
        </button>

        {/* Zone 2: Context-aware navigation (Public with Pico Play / Child Workspace / Parent Settings) */}
        <nav className="hidden lg:flex items-center gap-1.5 xl:gap-2.5 text-xs xl:text-sm font-bold text-slate-800">
          {navLinks.map((link) => {
            const isActive = activePage === link.page;
            return (
              <button
                key={link.page}
                type="button"
                onClick={() => handleNavClick(link.page)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-2 rounded-2xl border-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-amber-100 border-[#1E1B4B]/20 text-purple-900 shadow-[0_3px_0_rgba(30,27,75,0.1)]'
                    : 'border-transparent hover:bg-sky-50 hover:border-sky-200 hover:text-purple-800'
                }`}
              >
                <PikkoIcon name={link.icon} className="w-5 h-5" />
                <span>{link.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Sign In / Create Account OR Child Badge + PIN-Protected Account Settings Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          {showMarketplaceBag && (
            <button
              type="button"
              onClick={onOpenCart}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-purple-900 bg-purple-100 hover:bg-purple-200 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PikkoIcon name="cart" className="w-5 h-5" />
              <span>Bag ({cartCount})</span>
            </button>
          )}

          {parent && activeChild ? (
            <div className="hidden lg:flex items-center gap-2">
              <BackgroundMusicPlayer />
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 cursor-pointer"
                title={`Open ${childActivityLabel}`}
              >
                <ChildAvatar
                  avatarUrl={activeChildAvatarUrl}
                  childName={activeChild.childName}
                  sizeClass="w-8 h-8"
                  roundedClass="rounded-full"
                  borderClass="border border-sky-300"
                />
                <span className="text-xs font-bold text-slate-900">{activeChild.childName}</span>
                {!isDeviceShortcutSession &&
                  parent.subscriptionPlan === 'creative-plus' &&
                  isFeatureVisible('aiGeneration', parent) && (
                    <span className="text-[11px] font-bold text-purple-800 bg-purple-100 px-2 py-0.5 rounded-full tabular-nums">
                      {parent.creditsRemaining} credits
                    </span>
                  )}
              </button>

              {isDeviceShortcutSession ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    requestParentAccess('account');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-purple-950 bg-purple-100 hover:bg-purple-200 border border-purple-300 rounded-full transition-colors whitespace-nowrap cursor-pointer"
                  title="Parents Sign In"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Parent Sign In</span>
                </button>
              ) : (
                <>
                  {parentUnlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        lockParentMode();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-indigo-950 bg-amber-200 hover:bg-amber-300 rounded-full transition-colors whitespace-nowrap cursor-pointer"
                      title={`Lock Parent Area and return to ${childActivityLabel}`}
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{childActivityLabel}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        requestParentAccess('account');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-purple-950 bg-purple-100 hover:bg-purple-200 border border-purple-300 rounded-full transition-colors whitespace-nowrap cursor-pointer"
                      title="Enter 6-digit Parent PIN"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Account Settings</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={signOut}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-full cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleNavClick('login')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold text-purple-950 bg-purple-50 hover:bg-purple-100 border-2 border-[#1E1B4B]/20 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PikkoIcon name="account" className="w-5 h-5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('register')}
                className="inline-flex items-center gap-1.5 px-4.5 py-2 text-xs sm:text-sm font-bold text-white bg-[#FF5A5F] hover:bg-[#E0484D] border-2 border-[#1E1B4B]/20 rounded-full shadow-[0_3px_0_rgba(30,27,75,0.16)] transition-transform hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create Free Account</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl text-slate-700 hover:bg-amber-100 transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-white border-b border-amber-200 px-4 py-4 space-y-2">
          {parent && activeChild && (
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-1 border-b border-amber-100">
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className="inline-flex items-center gap-2 px-2 py-1 rounded-full bg-sky-50 border border-sky-200 cursor-pointer"
              >
                <ChildAvatar
                  avatarUrl={activeChildAvatarUrl}
                  childName={activeChild.childName}
                  sizeClass="w-8 h-8"
                  roundedClass="rounded-full"
                  borderClass="border border-sky-300"
                />
                <span className="text-xs font-bold text-slate-900">{activeChild.childName}</span>
              </button>
              <BackgroundMusicPlayer compact />
            </div>
          )}

          {navLinks.map((link) => {
            const isActive = activePage === link.page;
            return (
              <button
                key={link.page}
                type="button"
                onClick={() => handleNavClick(link.page)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-base font-bold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-purple-50 text-purple-700'
                    : 'text-slate-800 hover:bg-sky-50 hover:text-purple-700'
                }`}
              >
                <PikkoIcon name={link.icon} className="w-6 h-6" />
                <span>{link.label}</span>
              </button>
            );
          })}

          <div className="pt-2 flex flex-wrap items-center gap-2">
            {parent ? (
              isDeviceShortcutSession ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    requestParentAccess('account');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-full cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>Parent Sign In</span>
                </button>
              ) : (
                <>
                  {parentUnlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        lockParentMode();
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-indigo-950 bg-amber-200 hover:bg-amber-300 rounded-full cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>{childActivityLabel}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        requestParentAccess('account');
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-full cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                      <span>Account Settings</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      signOut();
                    }}
                    className="px-4 py-3 text-sm font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-full cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNavClick('login')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-bold text-purple-900 bg-purple-50 border-2 border-purple-300 rounded-full cursor-pointer"
                >
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('register')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-bold text-white bg-purple-600 rounded-full cursor-pointer"
                >
                  <span>Create Free Account</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
