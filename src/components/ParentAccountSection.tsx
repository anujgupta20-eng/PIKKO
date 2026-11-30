import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  KeyRound,
  Lock,
  Mail,
  MailCheck,
  MessageCircle,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ChildActivityArtwork,
  ChildActivityResponse,
  ChildAgeGroup,
  SavedArtworkRecord,
  SharedArtworkInboxItem,
  useAuth,
} from '../context/AuthContext';
import {
  CATEGORY_LIST,
  resolveIllustrationMetadata,
} from '../data/illustrationLibrary';
import { PRICING_PLANS, PikkoPage } from '../data/phase1Data';
import { AGE_COMPLEXITY_LEVELS, RieCategoryId } from '../data/rieEngine';
import { ArtworkSvgRenderer, CanvasAction, svgElementToPngBlob } from './ArtworkSvgRenderer';
import { ChildAvatar } from './ChildAvatar';
import { PikkoOfficialMascot } from './PikkoBrandAssets';
import { PikkoMascotSvg } from './PikkoMascotSvg';
import { RegisteredDevicesPanel } from './RegisteredDevicesPanel';
import { PikkoIcon } from './icons/PikkoIcon';
import { isFeatureVisible } from '../config/features';

interface ParentAccountSectionProps {
  onNavigate?: (page: PikkoPage) => void;
}

type ParentTab = 'activity' | 'settings' | 'sharing' | 'profile-plan';

const TIMEZONE_OPTIONS = [
  { value: 'Asia/Kolkata', label: 'India Standard Time (Asia/Kolkata, IST)' },
  { value: 'UTC', label: 'Coordinated Universal Time (UTC)' },
  { value: 'America/New_York', label: 'US Eastern Time (America/New_York)' },
  { value: 'America/Los_Angeles', label: 'US Pacific Time (America/Los_Angeles)' },
  { value: 'Europe/London', label: 'UK Time (Europe/London)' },
  { value: 'Australia/Sydney', label: 'Australia Eastern (Australia/Sydney)' },
];

export const ParentAccountSection: React.FC<ParentAccountSectionProps> = ({ onNavigate }) => {
  const {
    parent,
    childrenProfiles,
    activeChild,
    activeChildAvatarUrl,
    childAvatarUrls,
    selectChild,
    parentUnlocked,
    isDeviceShortcutSession,
    pendingVerificationToken,
    dailyAllocation,
    dailyAllowance,
    dailyUsedCount,
    dailyRemainingCount,
    savedArtworks,
    openCreateAccountModal,
    openSignInModal,
    requestParentAccess,
    lockParentMode,
    verifyEmail,
    resendVerification,
    updateChildProfile,
    updateChildPreferences,
    changeParentPin,
    fetchParentSharedArtworks,
    fetchChildActivity,
    createExternalShareLink,
    signOut,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<ParentTab>('activity');
  const [activityData, setActivityData] = useState<ChildActivityResponse | null>(null);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activityFilter, setActivityFilter] = useState<'all' | 'recently-saved' | 'previously-saved'>('all');
  const [viewingArtwork, setViewingArtwork] = useState<ChildActivityArtwork | null>(null);
  const modalSvgRef = useRef<SVGSVGElement | null>(null);

  const [childNameDraft, setChildNameDraft] = useState(activeChild?.childName || '');
  const [ageGroupDraft, setAgeGroupDraft] = useState<ChildAgeGroup>(
    activeChild?.ageGroup || '5-6'
  );
  const [favDraft, setFavDraft] = useState<RieCategoryId[]>(
    activeChild?.favoriteCategories || []
  );
  const [timezoneDraft, setTimezoneDraft] = useState<string>(
    parent?.timezone || 'Asia/Kolkata'
  );

  // Change PIN form state
  const [currentPinOrPass, setCurrentPinOrPass] = useState('');
  const [pinAuthMethod, setPinAuthMethod] = useState<'pin' | 'password'>('pin');
  const [newPinDraft, setNewPinDraft] = useState('');

  // Shared artwork inbox state
  const [sharedInbox, setSharedInbox] = useState<SharedArtworkInboxItem[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Hidden SVG ref for exporting any shared/saved artwork to PNG cleanly
  const [exportTarget, setExportTarget] = useState<{
    id: string;
    title: string;
    categoryId: RieCategoryId;
    imageId: string;
    variantSeed: number;
    actions: CanvasAction[];
  } | null>(null);
  const exportSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (activeChild) {
      setChildNameDraft(activeChild.childName);
      setAgeGroupDraft(activeChild.ageGroup || '5-6');
      setFavDraft(activeChild.favoriteCategories || []);
    }
  }, [activeChild?.id, activeChild?.childName, activeChild?.ageGroup, activeChild?.favoriteCategories]);

  useEffect(() => {
    if (parent) {
      setTimezoneDraft(parent.timezone || 'Asia/Kolkata');
    }
  }, [parent?.timezone]);

  useEffect(() => {
    if (parentUnlocked && activeTab === 'sharing') {
      setLoadingInbox(true);
      fetchParentSharedArtworks()
        .then(setSharedInbox)
        .catch(() => {})
        .finally(() => setLoadingInbox(false));
    }
  }, [parentUnlocked, activeTab, fetchParentSharedArtworks]);

  useEffect(() => {
    if (parentUnlocked && activeTab === 'activity' && activeChild?.id) {
      setLoadingActivity(true);
      fetchChildActivity(activeChild.id)
        .then(setActivityData)
        .catch(() => {})
        .finally(() => setLoadingActivity(false));
    }
  }, [parentUnlocked, activeTab, activeChild?.id, savedArtworks.length, fetchChildActivity]);

  const resolvedDailyPreview = useMemo(() => {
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

  if (!parent || !activeChild) {
    return (
      <section id="parent-account" className="py-14 sm:py-18 bg-sky-50/80 border-b border-sky-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-3xl border-2 border-sky-200 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <p className="text-sm font-bold text-sky-700 inline-flex items-center gap-2">
                <PikkoIcon name="account" className="w-6 h-6" />
                <span>Parent Account &amp; Child Dashboard</span>
              </p>
              <h2 className="font-display text-3xl font-bold text-slate-900 text-balance">
                One safe family account for every child
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                {isFeatureVisible('bookCreator', parent)
                  ? 'Create a parent-verified account with a 6-digit Parent PIN to manage favourite categories, daily pictures, colouring books, and private artwork sharing.'
                  : 'Create a parent-verified account with a 6-digit Parent PIN to manage favourite categories, daily pictures, saved child artwork, and private family sharing.'}
              </p>
              <div className="space-y-2 text-xs text-slate-600">
                <p className="flex items-center gap-2 font-medium">
                  <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  Parent-controlled registration &amp; 6-digit PIN security
                </p>
                <p className="flex items-center gap-2 font-medium">
                  <Lock className="w-4 h-4 text-purple-600 shrink-0" />
                  Optional child profile picture stored strictly privately
                </p>
              </div>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => (onNavigate ? onNavigate('register') : openCreateAccountModal())}
                  className="px-6 py-3 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-sm cursor-pointer"
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => (onNavigate ? onNavigate('login') : openSignInModal())}
                  className="px-6 py-3 rounded-full text-sm font-bold text-purple-900 bg-purple-50 hover:bg-purple-100 border-2 border-purple-300 cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 bg-sky-50/70 rounded-3xl border-2 border-sky-200 p-6 flex flex-col items-center text-center space-y-3">
              <PikkoMascotSvg pose="reading" className="w-32 h-36" />
              <p className="font-display text-lg font-bold text-slate-900">
                Parent Studio &amp; Child Creative Space
              </p>
              <p className="text-xs text-slate-600 max-w-sm leading-relaxed">
                {isFeatureVisible('bookCreator', parent)
                  ? 'Parents control safety settings, books, and sharing behind a 6-digit PIN while children enjoy a distraction-free colouring studio.'
                  : 'Parents control safety settings, daily pictures, and sharing behind a 6-digit PIN while children enjoy a distraction-free colouring studio.'}
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Enforce Parent authentication + 6-digit Parent PIN gate before rendering Parent Dashboard
  if (!parentUnlocked) {
    return (
      <section className="py-16 bg-gradient-to-br from-indigo-50 via-[#FFFDF7] to-purple-50">
        <div className="max-w-lg mx-auto px-4 text-center space-y-5 bg-white rounded-3xl border-2 border-purple-300 p-8 shadow-sm">
          <div className="w-24 h-24 rounded-3xl bg-white border-2 border-amber-300 p-1 mx-auto overflow-hidden flex items-center justify-center">
            <PikkoOfficialMascot className="w-full h-full" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-900">
            <Lock className="w-3.5 h-3.5" />
            <span>{isDeviceShortcutSession ? 'Parent Sign-In Required' : 'PIN Protection Active'}</span>
          </div>
          <h2 className="font-display text-3xl font-bold text-slate-900">
            {isDeviceShortcutSession ? 'Parents Area Requires Sign In' : 'Parent Dashboard is Locked'}
          </h2>
          <p className="text-sm text-slate-600">
            {isDeviceShortcutSession
              ? 'This My PIKKO shortcut is strictly set up for your child. Sign in with your parent email and password to manage registered devices, subscriptions, or switch accounts.'
              : isFeatureVisible('bookCreator', parent)
              ? 'Enter your 6-digit Parent PIN to manage Settings, Registered Devices, Daily Categories, Colouring Books, Subscriptions, and External Artwork Sharing.'
              : 'Enter your 6-digit Parent PIN to manage Settings, Registered Devices, Daily Categories, Plan Details, and External Artwork Sharing.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="px-5 py-2.5 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                ← Back to {activeChild.childName}&apos;s Activity
              </button>
            )}
            <button
              type="button"
              onClick={() => (isDeviceShortcutSession ? openSignInModal() : requestParentAccess('account'))}
              className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
            >
              {isDeviceShortcutSession ? 'Parent Sign In' : 'Enter 6-Digit Parent PIN'}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const toggleFavoriteCategory = (catId: RieCategoryId) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setFavDraft((prev) => {
      if (prev.includes(catId)) {
        return prev.filter((id) => id !== catId);
      }
      if (prev.length >= 2) {
        setErrorMessage(
          'You can select up to 2 favourite categories. Deselect one first to pick another.'
        );
        return prev;
      }
      return [...prev, catId];
    });
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const msg = await updateChildPreferences({
        childId: activeChild.id,
        favoriteCategories: favDraft,
        timezone: timezoneDraft,
      });
      const limitCount = dailyAllowance ?? parent?.dailyFreeLimit ?? 5;
      setStatusMessage(
        `${msg} Today's ${limitCount} daily pictures reflect ${
          favDraft.length === 2
            ? 'your 2 favourite categories'
            : favDraft.length === 1
            ? 'your favourite category first with variety across categories'
            : `${limitCount} varied surprise pictures across categories`
        }.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!/^\d{6}$/.test(newPinDraft.trim())) {
      setErrorMessage('New Parent PIN must be exactly 6 numeric digits.');
      return;
    }
    setBusy(true);
    try {
      const msg = await changeParentPin({
        currentPin: pinAuthMethod === 'pin' ? currentPinOrPass.trim() : undefined,
        currentPassword: pinAuthMethod === 'password' ? currentPinOrPass : undefined,
        newPin: newPinDraft.trim(),
      });
      setCurrentPinOrPass('');
      setNewPinDraft('');
      setStatusMessage(msg);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to change Parent PIN.');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMessage('Please upload a PNG, JPEG, or WebP picture.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage('Picture size must be 2 MB or less.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setErrorMessage(null);
      setBusy(true);
      try {
        await updateChildProfile({
          childId: activeChild.id,
          childPictureDataUrl: reader.result,
        });
        setStatusMessage('Child profile picture updated privately.');
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to save picture.');
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = async () => {
    setErrorMessage(null);
    setBusy(true);
    try {
      await updateChildProfile({ childId: activeChild.id, removePicture: true });
      setStatusMessage('Child profile picture removed.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to remove picture.');
    } finally {
      setBusy(false);
    }
  };

  // External Sharing Helpers (ZERO child PII included!)
  const getSafeShareUrl = (shareToken: string) =>
    `${window.location.origin}/#shared=${encodeURIComponent(shareToken)}`;

  const ensureSafeShareInfo = async (item: {
    sharedId?: string;
    savedArtworkId?: string;
    title: string;
    categoryLabel: string;
  }) => {
    const res = await createExternalShareLink({
      sharedId: item.sharedId,
      savedArtworkId: item.savedArtworkId,
    });
    const safeUrl = getSafeShareUrl(res.shareToken);
    // Privacy-first message: NEVER includes child's name, email, age, or photo
    const safeText = `Check out this colourful PIKKO ${res.categoryLabel} artwork: "${res.safeTitle}"!`;
    return { safeUrl, safeText };
  };

  const handleExternalChannel = async (
    channel: 'whatsapp' | 'facebook' | 'email' | 'copy' | 'native' | 'download',
    item: {
      id: string;
      sharedId?: string;
      savedArtworkId?: string;
      title: string;
      categoryId: RieCategoryId;
      categoryLabel: string;
      imageId: string;
      variantSeed: number;
      actions: CanvasAction[];
    }
  ) => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (channel === 'download' || channel === 'native') {
      setExportTarget(item);
      setTimeout(async () => {
        const svgEl = exportSvgRef.current;
        if (!svgEl) return;
        const blob = await svgElementToPngBlob(svgEl);
        if (!blob) {
          setErrorMessage('Could not render PNG image.');
          return;
        }
        const safeFilename = `pikko-${item.categoryId}-artwork.png`;
        if (channel === 'download') {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = safeFilename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          setStatusMessage(`Downloaded "${item.title}" PNG safely (no personal info attached).`);
          return;
        }

        // Native Web Share API with PNG file support check
        try {
          const file = new File([blob], safeFilename, { type: 'image/png' });
          if (
            typeof navigator !== 'undefined' &&
            'share' in navigator &&
            navigator.canShare?.({ files: [file] })
          ) {
            await navigator.share({
              title: `PIKKO ${item.categoryLabel} Artwork`,
              text: `Look at this colourful PIKKO creation: "${item.title}"!`,
              files: [file],
            });
            setStatusMessage('Shared artwork via device share menu.');
          } else {
            const { safeUrl, safeText } = await ensureSafeShareInfo(item);
            if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
              await navigator.share({
                title: `PIKKO ${item.categoryLabel} Artwork`,
                text: safeText,
                url: safeUrl,
              });
            } else {
              await navigator.clipboard?.writeText(`${safeText} ${safeUrl}`);
              setStatusMessage(
                'Direct file sharing is not supported in this desktop browser — safe share link copied, or use Download PNG to attach the image!'
              );
            }
          }
        } catch {
          setStatusMessage('Share cancelled or unavailable — use Download PNG to attach the image directly.');
        }
      }, 60);
      return;
    }

    try {
      const { safeUrl, safeText } = await ensureSafeShareInfo(item);
      const updatedInbox = await fetchParentSharedArtworks();
      setSharedInbox(updatedInbox);

      if (channel === 'copy') {
        await navigator.clipboard?.writeText(`${safeText}\n${safeUrl}`);
        setStatusMessage(
          `Safe share link copied! Link contains only "${item.title}" and zero child personal details.`
        );
      } else if (channel === 'whatsapp') {
        const waUrl = `https://wa.me/?text=${encodeURIComponent(`${safeText} ${safeUrl}`)}`;
        window.open(waUrl, '_blank', 'noopener,noreferrer');
        setStatusMessage(
          'Opened WhatsApp web share with safe artwork link. Tip: Download PNG if you want to attach the image file directly.'
        );
      } else if (channel === 'facebook') {
        const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
          safeUrl
        )}&quote=${encodeURIComponent(safeText)}`;
        window.open(fbUrl, '_blank', 'noopener,noreferrer');
        setStatusMessage(
          'Opened Facebook share dialog with privacy-safe preview link (no child details shared).'
        );
      } else if (channel === 'email') {
        const mailtoUrl = `mailto:?subject=${encodeURIComponent(
          `PIKKO Artwork: ${item.title}`
        )}&body=${encodeURIComponent(
          `${safeText}\n\nView safe artwork page: ${safeUrl}\n\n(Tip: Attach the downloaded PNG image if you want a full-size copy inside your email.)`
        )}`;
        window.location.href = mailtoUrl;
        setStatusMessage('Opened your email app with a privacy-safe artwork message.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not prepare external share.');
    }
  };

  // Combine child-submitted artworks + any saved artworks for parent review
  const combinedShareCandidates: {
    key: string;
    id: string;
    sharedId?: string;
    savedArtworkId?: string;
    title: string;
    categoryId: RieCategoryId;
    categoryLabel: string;
    imageId: string;
    variantSeed: number;
    actions: CanvasAction[];
    fromChildInbox: boolean;
    createdAt: string;
  }[] = [
    ...sharedInbox.map((s) => ({
      key: `inbox-${s.id}`,
      id: s.id,
      sharedId: s.id,
      title: s.title,
      categoryId: s.categoryId,
      categoryLabel: s.categoryLabel,
      imageId: s.imageId,
      variantSeed: s.variantSeed,
      actions: s.actions,
      fromChildInbox: true,
      createdAt: s.createdAt,
    })),
    ...savedArtworks.map((a: SavedArtworkRecord) => ({
      key: `saved-${a.id}`,
      id: a.id,
      savedArtworkId: a.id,
      title: a.title,
      categoryId: a.categoryId,
      categoryLabel:
        CATEGORY_LIST.find((c) => c.id === a.categoryId)?.label || a.categoryId,
      imageId: a.imageId,
      variantSeed: a.variantSeed,
      actions: a.actions,
      fromChildInbox: false,
      createdAt: a.updatedAt,
    })),
  ];

  return (
    <section
      id="parent-account"
      className="py-10 sm:py-14 bg-gradient-to-br from-indigo-50/70 via-[#FFFDF7] to-purple-50/80 border-b border-purple-200"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Distinct Parent Studio Header */}
        <div className="bg-indigo-950 text-white rounded-3xl p-6 sm:p-7 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <ChildAvatar
              avatarUrl={activeChildAvatarUrl}
              childName={activeChild.childName}
              sizeClass="w-16 h-16"
              roundedClass="rounded-2xl"
              borderClass="border-2 border-amber-300"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-300 text-indigo-950">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Parent Studio (PIN Unlocked)</span>
                </span>
                {parent.emailVerified ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-200 bg-emerald-900/60 px-2.5 py-0.5 rounded-full">
                    <Check className="w-3 h-3" />
                    Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-200 bg-amber-900/50 px-2.5 py-0.5 rounded-full">
                    <MailCheck className="w-3 h-3" />
                    Email Pending
                    {pendingVerificationToken ? (
                      <button
                        type="button"
                        onClick={() => verifyEmail(pendingVerificationToken)}
                        className="underline text-white cursor-pointer"
                      >
                        Verify Now
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => resendVerification()}
                        className="underline text-white cursor-pointer"
                      >
                        Resend
                      </button>
                    )}
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                {parent.parentName} · Managing {activeChild.childName}
              </h1>
              <p className="text-xs text-indigo-200">{parent.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={lockParentMode}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-indigo-950 bg-amber-300 hover:bg-amber-200 rounded-full cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to {activeChild.childName}&apos;s Activity</span>
            </button>
            {onNavigate && (
              <>
                {isFeatureVisible('bookCreator', parent) && (
                  <button
                    type="button"
                    onClick={() => onNavigate('books')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 rounded-full cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Create Colouring Book</span>
                  </button>
                )}
                {isFeatureVisible('marketplace', parent) && (
                  <button
                    type="button"
                    onClick={() => onNavigate('shop')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-white/15 hover:bg-white/25 rounded-full cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Marketplace</span>
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              onClick={signOut}
              className="px-4 py-2.5 text-xs font-bold text-rose-200 bg-rose-900/50 hover:bg-rose-900 rounded-full cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Account Settings & Subscription Status Summary */}
        {(() => {
          const activePlanObj =
            PRICING_PLANS.find((p) => p.id === parent.subscriptionPlan) || PRICING_PLANS[0];
          const selectedPlanObj =
            PRICING_PLANS.find((p) => p.id === (parent.selectedPlan || parent.subscriptionPlan)) ||
            activePlanObj;
          const awaitingPayment = parent.subscriptionStatus === 'awaiting-payment';
          return (
            <div className="bg-white rounded-3xl border-2 border-purple-200 p-5 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-3 space-y-0.5">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Active Plan
                </p>
                <p className="font-display text-lg font-bold text-slate-900">
                  {activePlanObj.name}{' '}
                  <span className="text-purple-700 tabular-nums">
                    ({activePlanObj.price}
                    {activePlanObj.period})
                  </span>
                </p>
              </div>
              <div className="md:col-span-3 space-y-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Subscription Status
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-bold ${
                      awaitingPayment
                        ? 'bg-amber-100 text-amber-950'
                        : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {awaitingPayment
                      ? `${selectedPlanObj.name} (Pricing Coming Soon)`
                      : 'Active'}
                  </span>
                </div>
              </div>
              <div className="md:col-span-4 grid grid-cols-2 gap-3 text-xs">
                <div className="bg-sky-50/75 rounded-xl border border-sky-200 px-3 py-2">
                  <p className="text-[11px] font-semibold text-slate-600">Registered Devices</p>
                  <p className="font-bold text-slate-900 tabular-nums">
                    {parent.activeDeviceCount ?? 0} of {parent.deviceLimit ?? 1} allowed
                  </p>
                </div>
                <div className="bg-purple-50/75 rounded-xl border border-purple-200 px-3 py-2">
                  <p className="text-[11px] font-semibold text-slate-600">
                    {parent.subscriptionPlan === 'creative-plus' ? 'AI Credits' : 'Picture Access'}
                  </p>
                  <p className="font-bold text-slate-900 tabular-nums">
                    {parent.subscriptionPlan === 'creative-plus'
                      ? `${parent.creditsRemaining} / ${parent.creditsAllowance}`
                      : parent.subscriptionPlan === 'basic'
                      ? 'All 14 Categories'
                      : `${dailyAllowance ?? parent.dailyFreeLimit ?? 5} Daily (${dailyRemainingCount ?? 0} left)`}
                  </p>
                </div>
              </div>
              <div className="md:col-span-2 flex md:justify-end">
                <button
                  type="button"
                  onClick={() => setActiveTab('profile-plan')}
                  className="px-4 py-2 rounded-full text-xs font-bold text-purple-900 bg-purple-100 hover:bg-purple-200 border border-purple-300 cursor-pointer"
                >
                  Plan Details
                </button>
              </div>
            </div>
          );
        })()}

        {/* Parent Studio Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="parent-child-activity-tab"
            onClick={() => setActiveTab('activity')}
            className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold border-2 transition-colors cursor-pointer ${
              activeTab === 'activity'
                ? 'bg-purple-700 text-white border-purple-700'
                : 'bg-white text-slate-800 border-purple-200 hover:border-purple-400'
            }`}
          >
            {activeChild.childName}&apos;s Activity ({activityData?.savedArtworks.length ?? savedArtworks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold border-2 transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-purple-700 text-white border-purple-700'
                : 'bg-white text-slate-800 border-purple-200 hover:border-purple-400'
            }`}
          >
            Settings, Daily Pictures &amp; Devices
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sharing')}
            className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold border-2 transition-colors cursor-pointer ${
              activeTab === 'sharing'
                ? 'bg-purple-700 text-white border-purple-700'
                : 'bg-white text-slate-800 border-purple-200 hover:border-purple-400'
            }`}
          >
            Share My Artwork (Inbox &amp; External)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile-plan')}
            className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold border-2 transition-colors cursor-pointer ${
              activeTab === 'profile-plan'
                ? 'bg-purple-700 text-white border-purple-700'
                : 'bg-white text-slate-800 border-purple-200 hover:border-purple-400'
            }`}
          >
            Child Profile &amp; Subscription
          </button>
        </div>

        {statusMessage && (
          <p className="text-xs font-semibold text-emerald-950 bg-emerald-50 border-2 border-emerald-200 rounded-2xl px-4 py-3">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p className="text-xs font-semibold text-rose-800 bg-rose-50 border-2 border-rose-200 rounded-2xl px-4 py-3">
            {errorMessage}
          </p>
        )}

        {/* TAB 0: [Child Name]'s ACTIVITY (Saved Artwork Thumbnails, Timestamps, Filter, Viewer & Activity History) */}
        {activeTab === 'activity' && (() => {
          const allArt = activityData?.savedArtworks || [];
          const filteredArt =
            activityFilter === 'all'
              ? allArt
              : allArt.filter((a) => a.completionStatus === activityFilter);
          const recentCount = allArt.filter((a) => a.completionStatus === 'recently-saved').length;
          const prevCount = allArt.filter((a) => a.completionStatus === 'previously-saved').length;

          return (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border-2 border-sky-200 p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="flex items-start gap-3.5">
                    <ChildAvatar
                      avatarUrl={activeChildAvatarUrl}
                      childName={activeChild.childName}
                      sizeClass="w-12 h-12"
                      roundedClass="rounded-2xl"
                      borderClass="border-2 border-sky-300"
                    />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-purple-700 inline-flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4" />
                        <span>Parent Oversight · Scoped Strictly to Your Family</span>
                      </p>
                      <h2 className="font-display text-2xl font-bold text-slate-900">
                        {activeChild.childName}&apos;s Activity &amp; Saved Artwork
                      </h2>
                      <p className="text-xs text-slate-600 max-w-2xl">
                        Inspect every picture {activeChild.childName} has coloured, when it was created or last updated, and review recent creative activity.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {childrenProfiles.length > 1 &&
                      childrenProfiles.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => selectChild(c.id)}
                          className={`inline-flex items-center gap-1.5 pl-1 pr-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                            c.id === activeChild.id
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
                          }`}
                        >
                          <ChildAvatar
                            avatarUrl={childAvatarUrls[c.id]}
                            childName={c.childName}
                            sizeClass="w-5 h-5"
                            roundedClass="rounded-full"
                            borderClass="border border-sky-300"
                          />
                          <span>{c.childName}</span>
                        </button>
                      ))}
                    <button
                      type="button"
                      onClick={() => {
                        setLoadingActivity(true);
                        fetchChildActivity(activeChild.id)
                          .then(setActivityData)
                          .catch(() => {})
                          .finally(() => setLoadingActivity(false));
                      }}
                      disabled={loadingActivity}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingActivity ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActivityFilter('all')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                      activityFilter === 'all'
                        ? 'bg-purple-100 border-purple-500 text-purple-950'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-purple-300'
                    }`}
                  >
                    All Saved ({allArt.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivityFilter('recently-saved')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                      activityFilter === 'recently-saved'
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-950'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-300'
                    }`}
                  >
                    Recently Saved ({recentCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivityFilter('previously-saved')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                      activityFilter === 'previously-saved'
                        ? 'bg-amber-100 border-amber-500 text-amber-950'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-amber-300'
                    }`}
                  >
                    Previously Saved ({prevCount})
                  </button>
                </div>

                {loadingActivity && !activityData ? (
                  <p className="text-sm text-slate-600 py-8 text-center">
                    Loading {activeChild.childName}&apos;s artwork &amp; activity...
                  </p>
                ) : filteredArt.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center space-y-2">
                    <p className="font-display text-lg font-bold text-slate-900">
                      {allArt.length === 0
                        ? `No saved artwork for ${activeChild.childName} yet`
                        : 'No artwork matches this filter'}
                    </p>
                    <p className="text-xs text-slate-600 max-w-md mx-auto">
                      Whenever {activeChild.childName} colours a picture and taps <strong>Save</strong>, it appears here with thumbnail previews and timestamps.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredArt.map((art) => {
                      const illustration = resolveIllustrationMetadata(
                        art.categoryId,
                        art.imageId,
                        art.variantSeed
                      );
                      return (
                        <div
                          key={art.id}
                          className="rounded-3xl border-2 border-amber-200 bg-amber-50/25 p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  art.completionStatus === 'recently-saved'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {art.completionStatus === 'recently-saved'
                                  ? 'Recently Saved'
                                  : 'Previously Saved'}
                              </span>
                              <span className="text-[11px] font-semibold text-purple-800">
                                {art.categoryLabel}
                              </span>
                            </div>

                            <div className="aspect-[16/10] w-full bg-white rounded-2xl border border-slate-200 overflow-hidden">
                              <ArtworkSvgRenderer
                                illustration={illustration}
                                actions={art.actions}
                                instancePrefix={`parent-act-${art.id}`}
                                className="w-full h-full"
                              />
                            </div>

                            <div>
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
                              <div className="text-[11px] text-slate-600 space-y-0.5 mt-1">
                                <p className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-sky-700 shrink-0" />
                                  <span>Created: {new Date(art.createdAt).toLocaleString()}</span>
                                </p>
                                <p className="flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-purple-700 shrink-0" />
                                  <span>Updated: {new Date(art.updatedAt).toLocaleString()}</span>
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setViewingArtwork(art)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Artwork</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleExternalChannel('download', {
                                  id: art.id,
                                  savedArtworkId: art.id,
                                  title: art.title,
                                  categoryId: art.categoryId,
                                  categoryLabel: art.categoryLabel,
                                  imageId: art.imageId,
                                  variantSeed: art.variantSeed,
                                  actions: art.actions,
                                })
                              }
                              className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
                              title="Download PNG"
                              aria-label={`Download ${art.title}`}
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Chronological Child Activity History */}
              <div className="bg-white rounded-3xl border-2 border-purple-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-bold text-slate-900">
                      Recent Activity Timeline
                    </h3>
                    <p className="text-xs text-slate-600">
                      Chronological history of artwork saves, shares to parent, daily picks, and device shortcuts for {activeChild.childName}.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    {(activityData?.activityHistory || []).length} events
                  </span>
                </div>

                {(activityData?.activityHistory || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    No activity recorded yet for {activeChild.childName}.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {(activityData?.activityHistory || []).map((ev) => (
                      <li key={ev.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                ev.type === 'artwork-saved'
                                  ? 'bg-amber-100 text-amber-950'
                                  : ev.type === 'artwork-shared'
                                  ? 'bg-pink-100 text-pink-950'
                                  : ev.type === 'device-activity'
                                  ? 'bg-indigo-100 text-indigo-950'
                                  : 'bg-sky-100 text-sky-950'
                              }`}
                            >
                              {ev.type === 'artwork-saved'
                                ? 'Saved Artwork'
                                : ev.type === 'artwork-shared'
                                ? 'Shared to Parent'
                                : ev.type === 'device-activity'
                                ? 'Registered Device'
                                : 'Daily Picks'}
                            </span>
                            <span className="font-bold text-slate-900">{ev.title}</span>
                            {ev.categoryLabel && (
                              <span className="text-[11px] font-semibold text-purple-700">
                                · {ev.categoryLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-slate-600">{ev.detail}</p>
                        </div>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {new Date(ev.timestamp).toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })()}

        {/* TAB 1: SETTINGS, FAVOURITE CATEGORIES (MAX 2), DAILY ALLOCATION, PIN & REGISTERED DEVICES */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSavePreferences}
              className="lg:col-span-8 bg-white rounded-3xl border-2 border-purple-200 p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">
                    My Child&apos;s Favourite Categories
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Select 0, 1, or up to <strong>2 favourite categories</strong> for {activeChild.childName}&apos;s {dailyAllowance ?? parent.dailyFreeLimit ?? 5} daily surprise pictures.
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold tabular-nums ${
                    favDraft.length === 2
                      ? 'bg-purple-100 text-purple-900'
                      : 'bg-sky-100 text-sky-900'
                  }`}
                >
                  {favDraft.length} / 2 Selected
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
                {CATEGORY_LIST.map((cat) => {
                  const selected = favDraft.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleFavoriteCategory(cat.id)}
                      className={`p-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
                        selected
                          ? 'bg-purple-100 border-purple-600 text-purple-950 shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-purple-300'
                      }`}
                    >
                      <PikkoIcon name={cat.icon} className="w-8 h-8" />
                      <span className="text-[11px] font-bold">{cat.label}</span>
                      {selected && (
                        <span className="text-[10px] font-bold text-purple-700">✓ Fav</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 items-end">
                <div>
                  <label htmlFor="pref-timezone" className="block text-xs font-bold text-slate-800 mb-1">
                    Daily Refresh Timezone
                  </label>
                  <select
                    id="pref-timezone"
                    value={timezoneDraft}
                    onChange={(e) => setTimezoneDraft(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-end gap-3">
                  {favDraft.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFavDraft([])}
                      className="px-4 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full cursor-pointer"
                    >
                      Clear Favourites
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-6 py-2.5 text-xs sm:text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-full cursor-pointer"
                  >
                    {busy ? 'Saving...' : 'Save Preferences'}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 text-xs text-slate-700 space-y-1">
                <p className="font-bold text-sky-950">
                  How Daily {dailyAllowance ?? parent.dailyFreeLimit ?? 5}-Picture Allocation Works:
                </p>
                <p>
                  • <strong>2 favourites selected:</strong> {dailyAllowance ?? parent.dailyFreeLimit ?? 5} daily pictures featuring illustrations from both favourite categories plus variety.
                </p>
                <p>
                  • <strong>1 favourite selected:</strong> Daily pictures prioritise your chosen favourite category filled cleanly from our prepared library.
                </p>
                <p>
                  • <strong>0 favourites selected:</strong> {dailyAllowance ?? parent.dailyFreeLimit ?? 5} varied illustrations picked across categories. Refreshes once daily without AI usage.
                </p>
              </div>
            </form>

            {/* Right Column: Today's Daily Pictures Visibility + Change Parent PIN */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white rounded-3xl border-2 border-sky-200 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-sky-700 inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>Today&apos;s Assigned ({dailyAllocation?.dateKey || 'Today'})</span>
                  </p>
                  <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                    {dailyUsedCount}/{resolvedDailyPreview.length || (dailyAllowance ?? parent.dailyFreeLimit ?? 5)} opened
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
                  {resolvedDailyPreview.map(({ item, illustration }, idx) => (
                    <div
                      key={`${item.imageId}-${idx}`}
                      className="rounded-2xl border border-sky-200 bg-sky-50/40 p-2.5 space-y-1.5"
                    >
                      <div className="aspect-[16/10] bg-white rounded-xl border border-slate-200 overflow-hidden">
                        <ArtworkSvgRenderer
                          illustration={illustration}
                          instancePrefix={`parent-daily-${idx}`}
                          className="w-full h-full"
                        />
                      </div>
                      <p className="text-[11px] font-bold text-slate-900 truncate">
                        {illustration.imageName}
                      </p>
                      <p className="text-[10px] font-semibold text-purple-700">
                        {illustration.categoryLabel}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Change 6-Digit Parent PIN */}
              <form
                onSubmit={handleChangePinSubmit}
                className="bg-white rounded-3xl border-2 border-purple-200 p-5 space-y-3.5"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-purple-700" />
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Change 6-Digit Parent PIN
                  </h3>
                </div>
                <div className="flex gap-2 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setPinAuthMethod('pin')}
                    className={`flex-1 py-1.5 rounded-xl border cursor-pointer ${
                      pinAuthMethod === 'pin'
                        ? 'bg-purple-100 border-purple-500 text-purple-950'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Use Current PIN
                  </button>
                  <button
                    type="button"
                    onClick={() => setPinAuthMethod('password')}
                    className={`flex-1 py-1.5 rounded-xl border cursor-pointer ${
                      pinAuthMethod === 'password'
                        ? 'bg-purple-100 border-purple-500 text-purple-950'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Use Password
                  </button>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {pinAuthMethod === 'pin' ? 'Current 6-Digit PIN' : 'Account Password'}
                  </label>
                  <input
                    type="password"
                    value={currentPinOrPass}
                    onChange={(e) => setCurrentPinOrPass(e.target.value)}
                    placeholder={pinAuthMethod === 'pin' ? 'Current 6 digits' : 'Your account password'}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    New 6-Digit PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPinDraft}
                    onChange={(e) => setNewPinDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6 digits"
                    className="w-full px-3 py-2 text-xs font-mono tracking-widest rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-xs font-bold text-white bg-indigo-900 hover:bg-indigo-800 rounded-full cursor-pointer"
                >
                  Update Parent PIN
                </button>
              </form>
            </div>
          </div>

          <RegisteredDevicesPanel />
          </div>
        )}

        {/* TAB 2: SHARED ARTWORK INBOX & PRIVACY-SAFE EXTERNAL SHARING */}
        {activeTab === 'sharing' && (
          <div className="bg-white rounded-3xl border-2 border-purple-200 p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  Shared Artwork &amp; External Family Sharing
                </h2>
                <p className="text-xs text-slate-600 mt-1 max-w-2xl">
                  Review pictures your child sent via <strong>Share My Artwork</strong> or saved in their gallery. External links &amp; share messages share <strong>only the artwork and title</strong>—never your child&apos;s name, email, age, or photo.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-200">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Zero Child PII Shared</span>
              </span>
            </div>

            {loadingInbox ? (
              <p className="text-sm text-slate-600 py-8 text-center">Loading shared artwork...</p>
            ) : combinedShareCandidates.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <div className="w-20 h-20 rounded-3xl bg-white border-2 border-amber-300 p-1 mx-auto overflow-hidden flex items-center justify-center">
                  <PikkoOfficialMascot className="w-full h-full" />
                </div>
                <p className="font-display text-lg font-bold text-slate-900">
                  No artworks submitted or saved yet
                </p>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  When {activeChild.childName} saves a colouring page or clicks &ldquo;Share My Artwork&rdquo;, it appears right here for you to review, download, or share with family.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {combinedShareCandidates.map((item) => {
                  const illustration = resolveIllustrationMetadata(
                    item.categoryId,
                    item.imageId,
                    item.variantSeed
                  );
                  return (
                    <div
                      key={item.key}
                      className="rounded-3xl border-2 border-sky-200 bg-sky-50/30 p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-3 py-0.5 rounded-full text-[11px] font-bold ${
                            item.fromChildInbox
                              ? 'bg-pink-100 text-pink-900'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {item.fromChildInbox ? 'Sent by Child' : 'Saved Artwork'}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {item.categoryLabel} · {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <div className="aspect-[16/10] w-full bg-white rounded-2xl border border-slate-200 overflow-hidden">
                        <ArtworkSvgRenderer
                          illustration={illustration}
                          actions={item.actions}
                          instancePrefix={`parent-share-${item.key}`}
                          className="w-full h-full"
                        />
                      </div>

                      <div>
                        <h3 className="font-display text-lg font-bold text-slate-900">
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-slate-600">
                          Web share buttons send a safe message &amp; anonymous artwork link. Use <strong>Download PNG</strong> or <strong>Device Share</strong> to send an image file directly.
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleExternalChannel('whatsapp', item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExternalChannel('facebook', item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Facebook</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExternalChannel('email', item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Email</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExternalChannel('copy', item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-purple-100 hover:bg-purple-200 text-purple-950 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Safe Link</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExternalChannel('native', item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-sky-100 hover:bg-sky-200 text-sky-950 cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Device Share</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExternalChannel('download', item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download PNG</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MANAGE CHILD PROFILE & SUBSCRIPTION */}
        {activeTab === 'profile-plan' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-3xl border-2 border-sky-200 p-6 space-y-5">
              <h3 className="font-display text-xl font-bold text-slate-900">
                Manage Child Profile
              </h3>
              <div className="flex items-center gap-4">
                <ChildAvatar
                  avatarUrl={activeChildAvatarUrl}
                  childName={activeChild.childName}
                  sizeClass="w-16 h-16"
                  roundedClass="rounded-2xl"
                  borderClass="border-2 border-sky-300"
                />
                <div className="space-y-1.5">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-full cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{activeChild.hasPicture ? 'Replace Picture' : 'Upload Picture'}</span>
                    </button>
                    {activeChild.hasPicture && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleRemovePhoto}
                        className="px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-full cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">Optional &amp; stored strictly privately.</p>
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!childNameDraft.trim()) {
                    setErrorMessage('Child name cannot be empty.');
                    return;
                  }
                  setErrorMessage(null);
                  setStatusMessage(null);
                  setBusy(true);
                  try {
                    const ageChanged = ageGroupDraft !== activeChild.ageGroup;
                    await updateChildProfile({
                      childId: activeChild.id,
                      childName: childNameDraft.trim(),
                      ageGroup: ageGroupDraft,
                    });
                    setStatusMessage(
                      ageChanged
                        ? `Updated ${childNameDraft.trim()} to ${ageGroupDraft} complexity and refreshed today's sketches.`
                        : 'Child profile updated!'
                    );
                  } catch (err) {
                    setErrorMessage(
                      err instanceof Error ? err.message : 'Unable to save child profile.'
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
                className="space-y-4 pt-2 border-t border-slate-100"
              >
                <div>
                  <label htmlFor="edit-child-name" className="block text-xs font-bold text-slate-700 mb-1">
                    Child Name
                  </label>
                  <input
                    id="edit-child-name"
                    type="text"
                    value={childNameDraft}
                    onChange={(e) => setChildNameDraft(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
                  />
                </div>

                <div>
                  <label htmlFor="edit-child-age" className="block text-xs font-bold text-slate-700 mb-1">
                    Age &amp; Sketch Complexity Level
                  </label>
                  <select
                    id="edit-child-age"
                    value={ageGroupDraft}
                    onChange={(e) => setAgeGroupDraft(e.target.value as ChildAgeGroup)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
                  >
                    {AGE_COMPLEXITY_LEVELS.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.label} — {tier.shortDesc}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Adjusts outline boldness, background scenery, and detail density for {activeChild.childName}.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full px-4 py-2.5 text-xs font-bold text-white bg-sky-500 hover:bg-sky-600 rounded-xl cursor-pointer"
                >
                  {busy ? 'Saving Profile...' : 'Save Child Profile & Complexity'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white rounded-3xl border-2 border-purple-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Subscription &amp; Account Information
                </h3>
                <span className="text-xs font-bold text-purple-800 bg-purple-50 border border-purple-200 px-3 py-1 rounded-lg tabular-nums">
                  {parent.subscriptionPlan === 'creative-plus'
                    ? `${parent.creditsRemaining}/${parent.creditsAllowance} AI Credits (Resets ${parent.creditsResetDate})`
                    : parent.subscriptionPlan === 'free'
                    ? `Free ($0) · ${dailyAllowance ?? parent.dailyFreeLimit ?? 5} Daily Pictures · 1 Device`
                    : 'Full Library · 2 Devices'}
                </span>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-medium text-emerald-950">
                Your family account is active on <strong>Free ($0/month)</strong> with{' '}
                {dailyAllowance ?? parent.dailyFreeLimit ?? 5} daily colouring pictures, saved artwork history, and PIKKO-watermarked prints.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border-2 border-purple-500 bg-purple-50 p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <p className="font-display text-base font-bold text-slate-900">
                        Free Soft Launch
                      </p>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900">
                        {parent.subscriptionPlan === 'free' ? 'Active' : 'Included'}
                      </span>
                    </div>
                    <p className="text-lg font-bold tabular-nums mt-0.5 text-purple-700">
                      $0<span className="text-xs font-normal text-slate-600">/month</span>
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                      {dailyAllowance ?? parent.dailyFreeLimit ?? 5} daily pictures · Print footer mark · 1 registered device
                    </p>
                  </div>
                  <div className="w-full py-2 text-center text-xs font-bold rounded-full bg-emerald-100 text-emerald-800">
                    Active Free Plan
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <p className="font-display text-base font-bold text-slate-900">
                        Family Upgrades
                      </p>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">
                        Coming Soon
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-700 mt-1">
                      Pricing coming soon
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                      Paid family subscriptions, full 14-category library access, extra device slots, and watermark-free prints will launch later.
                    </p>
                  </div>
                  <div className="w-full py-2 text-center text-xs font-bold rounded-full bg-slate-200 text-slate-600">
                    Unavailable During Soft Launch
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Connect With Us / Parent Help & Support Card */}
        <div className="bg-white rounded-3xl border-2 border-sky-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-purple-800 uppercase tracking-wide">
                Connect With Us · Help &amp; Support
              </p>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Questions about your PIKKO family account?
              </h3>
              <p className="text-xs text-slate-600">
                Account notifications, PIN recovery, and parent support come from our official team email.
              </p>
            </div>
          </div>
          <a
            href="mailto:coloring.pikko@gmail.com"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 shrink-0"
          >
            <Mail className="w-4 h-4" />
            <span>coloring.pikko@gmail.com</span>
          </a>
        </div>
      </div>

      {/* Interactive Saved Artwork Viewer Modal inside [Child Name]'s Activity */}
      {viewingArtwork && (
        <div
          className="fixed inset-0 z-50 bg-indigo-950/35 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-artwork-title"
        >
          <div className="bg-white rounded-3xl border-2 border-purple-300 max-w-2xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-bold text-purple-700">
                  {activeChild.childName}&apos;s Activity · {viewingArtwork.categoryLabel}
                </p>
                <h3 id="view-artwork-title" className="font-display text-2xl font-bold text-slate-900">
                  {viewingArtwork.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingArtwork(null)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                aria-label="Close artwork viewer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-[16/10] w-full bg-white rounded-2xl border-2 border-sky-200 overflow-hidden">
              <ArtworkSvgRenderer
                svgRef={modalSvgRef}
                illustration={resolveIllustrationMetadata(
                  viewingArtwork.categoryId,
                  viewingArtwork.imageId,
                  viewingArtwork.variantSeed
                )}
                actions={viewingArtwork.actions}
                instancePrefix={`modal-view-${viewingArtwork.id}`}
                className="w-full h-full"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-sky-50/60 border border-sky-200 rounded-2xl p-3">
              <div>
                <p className="font-bold text-slate-700">Created</p>
                <p className="text-slate-600">{new Date(viewingArtwork.createdAt).toLocaleString()}</p>
              </div>
              <div>
                <p className="font-bold text-slate-700">Last Updated</p>
                <p className="text-slate-600">{new Date(viewingArtwork.updatedAt).toLocaleString()}</p>
              </div>
              <div>
                <p className="font-bold text-slate-700">Colouring Steps</p>
                <p className="text-slate-600 tabular-nums">{viewingArtwork.actionCount} strokes / fills</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  handleExternalChannel('copy', {
                    id: viewingArtwork.id,
                    savedArtworkId: viewingArtwork.id,
                    title: viewingArtwork.title,
                    categoryId: viewingArtwork.categoryId,
                    categoryLabel: viewingArtwork.categoryLabel,
                    imageId: viewingArtwork.imageId,
                    variantSeed: viewingArtwork.variantSeed,
                    actions: viewingArtwork.actions,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-purple-100 hover:bg-purple-200 text-purple-950 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Safe Family Link</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!modalSvgRef.current) return;
                  const blob = await svgElementToPngBlob(modalSvgRef.current);
                  if (!blob) return;
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `pikko-${viewingArtwork.categoryId}-${viewingArtwork.id}.png`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                  setStatusMessage(`Downloaded "${viewingArtwork.title}" PNG.`);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => setViewingArtwork(null)}
                className="px-4 py-2 rounded-full text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Off-screen SVG renderer for crisp 1280x800 PNG downloads & Web Share attachments */}
      {exportTarget && (
        <div className="sr-only" aria-hidden="true">
          <ArtworkSvgRenderer
            svgRef={exportSvgRef}
            illustration={resolveIllustrationMetadata(
              exportTarget.categoryId,
              exportTarget.imageId,
              exportTarget.variantSeed
            )}
            actions={exportTarget.actions}
            instancePrefix={`export-${exportTarget.id}`}
          />
        </div>
      )}
    </section>
  );
};
