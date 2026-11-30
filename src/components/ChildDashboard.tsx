import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, LogOut, Send, Sparkles, Trash2 } from 'lucide-react';
import { SavedArtworkRecord, useAuth } from '../context/AuthContext';
import { resolveIllustrationMetadata } from '../data/illustrationLibrary';
import { PikkoPage } from '../data/phase1Data';
import { ArtworkSvgRenderer } from './ArtworkSvgRenderer';
import { ChildAvatar } from './ChildAvatar';
import { PikkoOfficialMascot } from './PikkoBrandAssets';
import { PikkoIcon } from './icons/PikkoIcon';

interface ChildDashboardProps {
  onNavigate: (page: PikkoPage) => void;
}

export const ChildDashboard: React.FC<ChildDashboardProps> = ({ onNavigate }) => {
  const {
    parent,
    childrenProfiles,
    activeChild,
    activeChildAvatarUrl,
    childAvatarUrls,
    needsChildSelection,
    selectChild,
    signOut,
    requestParentAccess,
    dailyAllocation,
    dailyAllowance,
    dailyUsedCount,
    dailyRemainingCount,
    savedArtworks,
    deleteSavedArtwork,
    shareArtworkToParent,
    launchPlaygroundTarget,
    isDeviceShortcutSession,
    deviceWelcomeMessage,
    registeredDeviceInfo,
  } = useAuth();

  const [activePanel, setActivePanel] = useState<'daily' | 'saved'>('daily');
  const [shareModalArtwork, setShareModalArtwork] = useState<SavedArtworkRecord | null>(null);
  const [shareTitleDraft, setShareTitleDraft] = useState('');
  const [shareBusy, setShareBusy] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<string | null>(null);

  const handleConfirmDeleteArtwork = async (artworkId: string) => {
    setGalleryError(null);
    setDeletingId(artworkId);
    try {
      await deleteSavedArtwork(artworkId);
      setConfirmDeleteId(null);
    } catch (err) {
      setGalleryError(
        err instanceof Error ? err.message : 'Unable to delete saved artwork right now.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const resolvedDailyPictures = useMemo(() => {
    if (!dailyAllocation?.items) return [];
    return dailyAllocation.items.map((item) => ({
      item,
      illustration: resolveIllustrationMetadata(
        item.categoryId,
        item.imageId,
        item.variantSeed
      ),
    }));
  }, [dailyAllocation]);

  const freeDailyLimit = dailyAllowance ?? parent?.dailyFreeLimit ?? 5;
  const totalDailyCount = resolvedDailyPictures.length || freeDailyLimit;
  const remainingDailyCount =
    dailyRemainingCount ?? Math.max(0, totalDailyCount - dailyUsedCount);

  if (!parent || !activeChild) {
    return (
      <section className="py-16 bg-gradient-to-br from-sky-50 via-[#FFFDF7] to-amber-50">
        <div className="max-w-xl mx-auto px-4 text-center space-y-5 bg-white rounded-3xl border-2 border-sky-200 p-8 shadow-sm">
          <div className="w-24 h-24 rounded-3xl bg-white border-2 border-amber-300 p-1 mx-auto overflow-hidden flex items-center justify-center">
            <PikkoOfficialMascot className="w-full h-full" />
          </div>
          <h2 className="font-display text-3xl font-bold text-slate-900">
            Sign in to open Child Activity
          </h2>
          <p className="text-sm text-slate-600">
            Parents can sign in or create a free family account to open their child&apos;s private colouring activity, or visitors can try sample pictures in Pico Play.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-6 py-3 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-6 py-3 rounded-full text-sm font-bold text-purple-900 bg-purple-50 hover:bg-purple-100 border-2 border-purple-300 cursor-pointer"
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pico-play')}
              className="px-5 py-3 rounded-full text-sm font-bold text-slate-800 bg-amber-100 hover:bg-amber-200 cursor-pointer"
            >
              Try Pico Play
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!isDeviceShortcutSession && needsChildSelection && childrenProfiles.length > 1) {
    return (
      <section className="py-16 bg-gradient-to-br from-sky-100 via-[#FFFDF7] to-amber-100/70">
        <div className="max-w-3xl mx-auto px-4 space-y-6 text-center">
          <div className="w-24 h-24 rounded-3xl bg-white border-2 border-amber-300 p-1 mx-auto overflow-hidden flex items-center justify-center">
            <PikkoOfficialMascot className="w-full h-full" />
          </div>
          <h2 className="font-display text-3xl font-bold text-slate-900">
            Who is colouring today?
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {childrenProfiles.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => selectChild(child.id)}
                className="bg-white hover:bg-amber-50 rounded-3xl border-2 border-amber-300 p-6 flex items-center gap-4 text-left shadow-sm cursor-pointer"
              >
                <ChildAvatar
                  avatarUrl={childAvatarUrls[child.id]}
                  childName={child.childName}
                  sizeClass="w-16 h-16"
                  roundedClass="rounded-2xl"
                  borderClass="border-2 border-sky-300"
                />
                <div>
                  <p className="font-display text-2xl font-bold text-slate-900">{child.childName}</p>
                  <p className="text-xs font-semibold text-purple-700">
                    Tap to open {child.childName}&apos;s Activity
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const openShareToParentModal = (artwork?: SavedArtworkRecord) => {
    const target = artwork || savedArtworks[0] || null;
    setShareError(null);
    setShareFeedback(null);
    if (!target) {
      setShareFeedback(
        'Colour and save a picture first, then tap Share My Artwork to send it to your parent!'
      );
      return;
    }
    setShareModalArtwork(target);
    setShareTitleDraft(target.title);
  };

  const handleConfirmShareToParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareModalArtwork) return;
    setShareError(null);
    setShareBusy(true);
    try {
      const msg = await shareArtworkToParent({
        childId: activeChild.id,
        title: shareTitleDraft.trim() || shareModalArtwork.title,
        imageId: shareModalArtwork.imageId,
        categoryId: shareModalArtwork.categoryId,
        variantSeed: shareModalArtwork.variantSeed,
        actions: shareModalArtwork.actions,
      });
      setShareModalArtwork(null);
      setShareFeedback(msg);
    } catch (err) {
      setShareError(err instanceof Error ? err.message : 'Unable to send artwork right now.');
    } finally {
      setShareBusy(false);
    }
  };

  return (
    <section
      id="child-dashboard"
      className="py-8 sm:py-12 bg-gradient-to-br from-sky-100/75 via-[#FFFDF7] to-amber-100/75 border-b border-amber-200/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        {/* Welcome Banner with Child Picture + PIKKO Mascot */}
        <div className="bg-white rounded-3xl border-2 border-amber-200 p-6 sm:p-7 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-wrap items-center gap-5">
            <ChildAvatar
              avatarUrl={activeChildAvatarUrl}
              childName={activeChild.childName}
              sizeClass="w-20 h-20 sm:w-24 sm:h-24"
              roundedClass="rounded-3xl"
              borderClass="border-4 border-sky-300 shadow-xs"
            />

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-lg text-xs font-bold bg-sky-100 text-sky-900">
                  <ChildAvatar
                    avatarUrl={activeChildAvatarUrl}
                    childName={activeChild.childName}
                    sizeClass="w-5 h-5"
                    roundedClass="rounded-full"
                    borderClass="border border-sky-300"
                  />
                  <span>{activeChild.childName}&apos;s Activity</span>
                </span>
                {isDeviceShortcutSession ? (
                  registeredDeviceInfo && (
                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-900">
                      My PIKKO · {registeredDeviceInfo.deviceName}
                    </span>
                  )
                ) : parent.subscriptionPlan === 'creative-plus' ? (
                  <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold bg-purple-100 text-purple-900 tabular-nums">
                    Creative Plus · {parent.creditsRemaining} / {parent.creditsAllowance} AI Credits
                  </span>
                ) : parent.subscriptionPlan === 'free' ? (
                  <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-900 tabular-nums">
                    Free ($0) · {freeDailyLimit} Daily Pictures ({remainingDailyCount} left today)
                  </span>
                ) : (
                  <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-900">
                    Standard Family · Full Library
                  </span>
                )}
                {!isDeviceShortcutSession && (
                  <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 tabular-nums">
                    Devices: {parent.activeDeviceCount ?? 0} / {parent.deviceLimit ?? 1}
                  </span>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 text-balance">
                {isDeviceShortcutSession
                  ? `Hi ${activeChild.childName}! ${
                      deviceWelcomeMessage || "Welcome back! Let's colour something wonderful today!"
                    }`
                  : `Hello, ${activeChild.childName}! What shall we colour today?`}
              </h1>

              {!isDeviceShortcutSession &&
                parent.subscriptionStatus === 'awaiting-payment' &&
                parent.selectedPlan &&
                parent.selectedPlan !== 'free' && (
                  <p className="text-xs font-semibold text-amber-950 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
                    Selected future plan (Pricing coming soon) — Active features right now: Free ($0/mo).
                  </p>
                )}
            </div>
          </div>

          {/* Parent-Gated Access Strip (Child shortcut requires full Parent Sign-In; PIN/Sign-Out never leaked) */}
          <div className="flex flex-wrap items-center gap-2.5 bg-purple-50/80 border border-purple-200 rounded-2xl p-3 shrink-0">
            <div className="w-12 h-12 rounded-xl bg-white border border-amber-300 p-0.5 shrink-0 hidden sm:flex items-center justify-center overflow-hidden">
              <PikkoOfficialMascot className="w-full h-full" />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-purple-900 inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {isDeviceShortcutSession
                    ? 'Parents Only (Sign In Required)'
                    : 'Parent Area (PIN Protected)'}
                </span>
              </span>
              <div className="flex items-center gap-2">
                {isDeviceShortcutSession ? (
                  <button
                    type="button"
                    onClick={() => requestParentAccess('account')}
                    className="inline-flex items-center gap-1 px-4 py-1.5 text-xs font-bold text-purple-900 bg-white border border-purple-300 hover:bg-purple-100 rounded-full cursor-pointer"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Parent Sign In</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => requestParentAccess('account')}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold text-purple-900 bg-white border border-purple-300 hover:bg-purple-100 rounded-full cursor-pointer"
                    >
                      <Lock className="w-3 h-3" />
                      <span>Parent Dashboard</span>
                    </button>
                    <button
                      type="button"
                      onClick={signOut}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold text-rose-800 bg-white border border-rose-200 hover:bg-rose-50 rounded-full cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {shareFeedback && (
          <div className="bg-emerald-50 border-2 border-emerald-300 text-emerald-950 rounded-2xl px-5 py-3.5 flex items-center justify-between gap-3 text-sm font-bold">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{shareFeedback}</span>
            </span>
            <button
              type="button"
              onClick={() => setShareFeedback(null)}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Simplified 4 Child-Safe Colouring Tiles (Parent tools removed!) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <button
            type="button"
            onClick={() => {
              const firstDaily = resolvedDailyPictures[0];
              if (parent.subscriptionPlan === 'free' && firstDaily) {
                launchPlaygroundTarget({
                  categoryId: firstDaily.item.categoryId,
                  imageId: firstDaily.item.imageId,
                  variantSeed: firstDaily.item.variantSeed,
                  title: firstDaily.illustration.imageName,
                });
              } else {
                onNavigate('playground');
              }
            }}
            className="group rounded-3xl border-2 p-6 flex flex-col items-center justify-center text-center space-y-3 shadow-xs transition-transform hover:-translate-y-1 cursor-pointer bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-950"
          >
            <div className="w-20 h-20 rounded-3xl bg-white/90 border border-white shadow-xs flex items-center justify-center group-hover:scale-105 transition-transform">
              <PikkoIcon name="crayon" className="w-14 h-14" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">Start Colouring</h2>
              <p className="text-xs font-semibold text-rose-800/80 mt-0.5">
                {parent.subscriptionPlan === 'free'
                  ? `Colour today’s ${freeDailyLimit} daily pictures`
                  : 'Open the big colouring canvas'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel('daily')}
            className={`group rounded-3xl border-2 p-6 flex flex-col items-center justify-center text-center space-y-3 shadow-xs transition-transform hover:-translate-y-1 cursor-pointer ${
              activePanel === 'daily'
                ? 'bg-sky-100 border-sky-500 text-sky-950 ring-2 ring-sky-200'
                : 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-950'
            }`}
          >
            <div className="w-20 h-20 rounded-3xl bg-white/90 border border-white shadow-xs flex items-center justify-center group-hover:scale-105 transition-transform">
              <PikkoIcon name="playground" className="w-14 h-14" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">Available Daily Pictures</h2>
              <p className="text-xs font-semibold text-sky-800/80 mt-0.5 tabular-nums">
                {totalDailyCount} fresh today · {remainingDailyCount} left
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel('saved')}
            className={`group rounded-3xl border-2 p-6 flex flex-col items-center justify-center text-center space-y-3 shadow-xs transition-transform hover:-translate-y-1 cursor-pointer ${
              activePanel === 'saved'
                ? 'bg-amber-100 border-amber-500 text-amber-950 ring-2 ring-amber-200'
                : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-950'
            }`}
          >
            <div className="w-20 h-20 rounded-3xl bg-white/90 border border-white shadow-xs flex items-center justify-center group-hover:scale-105 transition-transform">
              <PikkoIcon name="myCreations" className="w-14 h-14" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">Saved Artwork</h2>
              <p className="text-xs font-semibold text-amber-900/80 mt-0.5 tabular-nums">
                {savedArtworks.length} saved picture{savedArtworks.length === 1 ? '' : 's'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openShareToParentModal()}
            className="group rounded-3xl border-2 p-6 flex flex-col items-center justify-center text-center space-y-3 shadow-xs transition-transform hover:-translate-y-1 cursor-pointer bg-pink-50 hover:bg-pink-100 border-pink-300 text-pink-950"
          >
            <div className="w-20 h-20 rounded-3xl bg-white/90 border border-white shadow-xs flex items-center justify-center group-hover:scale-105 transition-transform">
              <PikkoIcon name="approve" className="w-14 h-14" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">Share My Artwork</h2>
              <p className="text-xs font-semibold text-pink-900/80 mt-0.5">
                Send straight to {parent.parentName}
              </p>
            </div>
          </button>
        </div>

        {/* Active Panel: Daily Pictures OR Saved Artwork Gallery */}
        {activePanel === 'daily' ? (
          <div className="bg-white rounded-3xl border-2 border-sky-200 p-6 sm:p-7 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-sky-700 inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>
                    Today&apos;s Daily Pictures ({dailyAllocation?.dateKey || 'Today'}) ·{' '}
                    {dailyUsedCount} of {totalDailyCount} opened
                  </span>
                </p>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  Pick one of today&apos;s {totalDailyCount} surprise pictures to colour!
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('saved')}
                className="text-xs font-bold text-purple-800 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-4 py-2 rounded-full cursor-pointer"
              >
                View Saved Artwork ({savedArtworks.length})
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {resolvedDailyPictures.map(({ item, illustration }, idx) => {
                const isStarted = Boolean(
                  dailyAllocation?.accessedImageIds?.includes(item.imageId)
                );
                return (
                  <div
                    key={`${item.imageId}-${idx}`}
                    className="rounded-3xl border-2 border-sky-200 bg-sky-50/40 p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-purple-400 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white border border-sky-200 text-sky-950">
                        <PikkoIcon name={illustration.thumbnailIcon} className="w-4 h-4" />
                        <span>
                          Pick #{idx + 1} · {illustration.categoryLabel}
                        </span>
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          isStarted
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'text-slate-500'
                        }`}
                      >
                        {isStarted ? 'Started' : illustration.subcategory}
                      </span>
                    </div>

                    <div className="aspect-[16/10] w-full bg-white rounded-2xl border border-slate-200 overflow-hidden p-2">
                      <ArtworkSvgRenderer
                        illustration={illustration}
                        instancePrefix={`daily-${idx}`}
                        className="w-full h-full"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-bold text-slate-900 truncate">
                          {illustration.imageName}
                        </h3>
                        <p className="text-xs text-slate-600 line-clamp-2">
                          {illustration.actionDescription}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          launchPlaygroundTarget({
                            categoryId: item.categoryId,
                            imageId: item.imageId,
                            variantSeed: item.variantSeed,
                            title: illustration.imageName,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 shrink-0 cursor-pointer"
                      >
                        <span>Colour Now</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border-2 border-amber-200 p-6 sm:p-7 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-amber-700">
                  {activeChild.childName}&apos;s Saved Gallery
                </p>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  My Saved Artwork ({savedArtworks.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('daily')}
                className="text-xs font-bold text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-4 py-2 rounded-full cursor-pointer"
              >
                ← Back to Today&apos;s {totalDailyCount} Daily Pictures
              </button>
            </div>

            {galleryError && (
              <div
                role="alert"
                className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5"
              >
                {galleryError}
              </div>
            )}

            {savedArtworks.length === 0 ? (
              <div className="py-10 text-center space-y-4">
                <div className="w-20 h-20 rounded-3xl bg-white border-2 border-amber-300 p-1 mx-auto overflow-hidden flex items-center justify-center">
                  <PikkoOfficialMascot className="w-full h-full" />
                </div>
                <p className="font-display text-xl font-bold text-slate-900">
                  No saved pictures yet!
                </p>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Start colouring any picture and press <strong>Save</strong> to keep your artwork safely in your gallery.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const firstDaily = resolvedDailyPictures[0];
                    if (firstDaily) {
                      launchPlaygroundTarget({
                        categoryId: firstDaily.item.categoryId,
                        imageId: firstDaily.item.imageId,
                        variantSeed: firstDaily.item.variantSeed,
                        title: firstDaily.illustration.imageName,
                      });
                    } else {
                      onNavigate('playground');
                    }
                  }}
                  className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
                >
                  Start Colouring
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {savedArtworks.map((art) => {
                  const illustration = resolveIllustrationMetadata(
                    art.categoryId,
                    art.imageId,
                    art.variantSeed
                  );
                  return (
                    <div
                      key={art.id}
                      className="rounded-3xl border-2 border-amber-200 bg-amber-50/30 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="aspect-[16/10] w-full bg-white rounded-2xl border border-slate-200 overflow-hidden">
                        <ArtworkSvgRenderer
                          illustration={illustration}
                          actions={art.actions}
                          instancePrefix={`saved-${art.id}`}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-slate-900 truncate">
                            {art.title}
                          </h3>
                          <span className="inline-flex items-center gap-1 shrink-0 text-[10px] font-bold text-sky-900 bg-sky-50 border border-sky-200 rounded-full pl-0.5 pr-2 py-0.5">
                            <ChildAvatar
                              avatarUrl={activeChildAvatarUrl}
                              childName={activeChild.childName}
                              sizeClass="w-4 h-4"
                              roundedClass="rounded-full"
                              borderClass="border border-sky-300"
                            />
                            <span>{activeChild.childName}</span>
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-500">
                          {illustration.categoryLabel} · Saved{' '}
                          {new Date(art.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            launchPlaygroundTarget({
                              categoryId: art.categoryId,
                              imageId: art.imageId,
                              variantSeed: art.variantSeed,
                              actions: art.actions,
                              savedArtworkId: art.id,
                              title: art.title,
                            })
                          }
                          className="flex-1 py-2 px-3 rounded-full text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
                        >
                          Keep Colouring
                        </button>
                        <button
                          type="button"
                          onClick={() => openShareToParentModal(art)}
                          className="inline-flex items-center gap-1 py-2 px-3 rounded-full text-xs font-bold text-pink-900 bg-pink-100 hover:bg-pink-200 cursor-pointer"
                          title={`Send to ${parent.parentName}`}
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send to Parent</span>
                        </button>
                        {confirmDeleteId === art.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === art.id}
                              onClick={() => handleConfirmDeleteArtwork(art.id)}
                              className="px-2.5 py-1.5 rounded-full text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                            >
                              {deletingId === art.id ? 'Removing...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === art.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1.5 rounded-full text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setGalleryError(null);
                              setConfirmDeleteId(art.id);
                            }}
                            className="p-2 rounded-full text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            aria-label={`Delete ${art.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tier 1 Share Modal: Child-to-Parent Submission ONLY */}
      {shareModalArtwork && (
        <div
          className="fixed inset-0 z-50 bg-sky-900/25 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="child-share-title"
        >
          <form
            onSubmit={handleConfirmShareToParent}
            className="bg-white rounded-3xl border-2 border-pink-300 max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white border-2 border-amber-300 p-0.5 shrink-0 overflow-hidden flex items-center justify-center">
                <PikkoOfficialMascot className="w-full h-full" />
              </div>
              <div>
                <p className="text-xs font-bold text-pink-700">Share with Your Parent</p>
                <h3 id="child-share-title" className="font-display text-xl font-bold text-slate-900">
                  Send to {parent.parentName}!
                </h3>
              </div>
            </div>

            <div className="aspect-[16/10] w-full bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <ArtworkSvgRenderer
                illustration={resolveIllustrationMetadata(
                  shareModalArtwork.categoryId,
                  shareModalArtwork.imageId,
                  shareModalArtwork.variantSeed
                )}
                actions={shareModalArtwork.actions}
                instancePrefix={`share-preview-${shareModalArtwork.id}`}
                className="w-full h-full"
              />
            </div>

            {savedArtworks.length > 1 && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Pick Which Picture to Send
                </label>
                <select
                  value={shareModalArtwork.id}
                  onChange={(e) => {
                    const found = savedArtworks.find((a) => a.id === e.target.value);
                    if (found) {
                      setShareModalArtwork(found);
                      setShareTitleDraft(found.title);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-300 bg-white"
                >
                  {savedArtworks.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="share-art-title" className="block text-xs font-bold text-slate-700 mb-1">
                Give Your Picture a Name
              </label>
              <input
                id="share-art-title"
                type="text"
                maxLength={80}
                value={shareTitleDraft}
                onChange={(e) => setShareTitleDraft(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
              />
            </div>

            <p className="text-[11px] text-slate-600 bg-pink-50 border border-pink-200 rounded-xl p-3">
              Only <strong>{parent.parentName}</strong> will receive this picture in their PIN-protected Parent Dashboard.
            </p>

            {shareError && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {shareError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShareModalArtwork(null)}
                className="px-4 py-2 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={shareBusy}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{shareBusy ? 'Sending...' : `Send to ${parent.parentName}`}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
