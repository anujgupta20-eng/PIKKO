import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Plus,
  Printer,
  Send,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  CATEGORY_LIST,
  getIllustrationsForCategory,
  IllustrationMetadata,
  LIBRARY_VALIDATION,
  PlaygroundCategoryId,
  resolveIllustrationMetadata,
  toIllustrationMetadata,
} from '../data/illustrationLibrary';
import { getOutlineWidthForAge } from '../data/rieEngine';
import { PikkoPage } from '../data/phase1Data';
import { isFeatureVisible } from '../config/features';
import { ArtworkSvgRenderer, CanvasAction, CanvasPoint, svgElementToPngBlob } from './ArtworkSvgRenderer';
import { BackgroundMusicPlayer } from './BackgroundMusicPlayer';
import { ChildAvatar } from './ChildAvatar';
import { PikkoOfficialMascot } from './PikkoBrandAssets';
import { PikkoPrintWatermark } from './PikkoPrintWatermark';
import { PikkoIcon, PikkoIconName } from './icons/PikkoIcon';

export const BASIC_12_COLORS: { name: string; hex: string }[] = [
  { name: 'Red', hex: '#EF4444' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Yellow', hex: '#FACC15' },
  { name: 'Green', hex: '#22C55E' },
  { name: 'Orange', hex: '#FB923C' },
  { name: 'Purple', hex: '#9333EA' },
  { name: 'Pink', hex: '#F472B6' },
  { name: 'Brown', hex: '#92400E' },
  { name: 'Black', hex: '#0F172A' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Grey', hex: '#94A3B8' },
  { name: 'Light Blue', hex: '#38BDF8' },
];

const MAX_CUSTOM_COLORS = 20;
const CANVAS_ASPECT = 640 / 400;

type Complexity = 'Easy' | 'Medium' | 'Detailed';
type ActiveTool = 'crayon' | 'paintbrush' | 'paintBucket' | 'eraser';

const BRUSH_SIZES = [
  { label: 'Small', short: 'S', size: 10, dotClass: 'w-2 h-2' },
  { label: 'Medium', short: 'M', size: 20, dotClass: 'w-3 h-3' },
  { label: 'Large', short: 'L', size: 34, dotClass: 'w-4 h-4' },
];

const TOOL_CURSORS: Record<ActiveTool, string> = {
  crayon: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg transform='rotate(-35 16 16)'%3E%3Crect x='11' y='9' width='10' height='19' rx='2' fill='%23FF5A5F' stroke='%231E1B4B' stroke-width='2'/%3E%3Cpolygon points='11,9 16,2 21,9' fill='%23FF5A5F' stroke='%231E1B4B' stroke-width='2'/%3E%3Crect x='11' y='13' width='10' height='3' fill='%23FFFFFF'/%3E%3C/g%3E%3C/svg%3E") 3 27, crosshair`,
  paintbrush: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg transform='rotate(35 16 16)'%3E%3Crect x='13' y='13' width='6' height='16' rx='3' fill='%23F59E0B' stroke='%231E1B4B' stroke-width='2'/%3E%3Cpath d='M12 13 C12 7 16 3 18 4 C20 6 20 10 20 13 Z' fill='%233B82F6' stroke='%231E1B4B' stroke-width='2'/%3E%3C/g%3E%3C/svg%3E") 4 28, crosshair`,
  paintBucket: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M8 12 L22 12 L20 26 L10 26 Z' fill='%2338BDF8' stroke='%231E1B4B' stroke-width='2'/%3E%3Cpath d='M8 12 Q15 16 22 12' fill='none' stroke='%23F472B6' stroke-width='3'/%3E%3C/svg%3E") 6 24, pointer`,
  eraser: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg transform='rotate(-20 16 16)'%3E%3Crect x='7' y='9' width='18' height='14' rx='3' fill='%23F9A8D4' stroke='%231E1B4B' stroke-width='2'/%3E%3Crect x='7' y='17' width='18' height='6' rx='2' fill='%2393C5FD' stroke='%231E1B4B' stroke-width='2'/%3E%3C/g%3E%3C/svg%3E") 8 24, cell`,
};

interface PlaygroundSectionProps {
  onNavigate?: (page: PikkoPage) => void;
}

export const PlaygroundSection: React.FC<PlaygroundSectionProps> = ({ onNavigate }) => {
  const {
    parent,
    activeChild,
    activeChildAvatarUrl,
    saveChildPalette,
    dailyAllocation,
    dailyAllowance,
    dailyRemainingCount,
    recordDailyImageUsage,
    savedArtworks,
    saveChildArtwork,
    shareArtworkToParent,
    playgroundLaunchTarget,
    fetchCategoryGallery,
    navigateCategoryGallery,
    generateAiIllustration,
  } = useAuth();

  const isAuthenticated = Boolean(parent);
  const subscriptionPlan = parent?.subscriptionPlan;
  const isSignedInFree = isAuthenticated && subscriptionPlan === 'free';
  const isSignedInPaid =
    isAuthenticated && (subscriptionPlan === 'basic' || subscriptionPlan === 'creative-plus');
  const isCreativePlus = isAuthenticated && subscriptionPlan === 'creative-plus';
  const freeDailyLimit = dailyAllowance ?? parent?.dailyFreeLimit ?? 5;
  const showFreeWatermark =
    parent?.entitlements?.watermarkOnPrint ?? (parent?.subscriptionPlan === 'free' || !parent);

  const [selectedCategoryId, setSelectedCategoryId] = useState<PlaygroundCategoryId>('dinosaurs');
  const [galleryIndex, setGalleryIndex] = useState<number>(0);
  const [sessionSeed] = useState<number>(() => Math.floor(Math.random() * 4));
  const [customIllustration, setCustomIllustration] = useState<IllustrationMetadata | null>(null);
  const [recentImageIds, setRecentImageIds] = useState<string[]>([]);
  const [navBusy, setNavBusy] = useState<boolean>(false);
  const [activeSavedArtworkId, setActiveSavedArtworkId] = useState<string | undefined>(undefined);

  const [activeColor, setActiveColor] = useState<string>('#EF4444');
  const [activeTool, setActiveTool] = useState<ActiveTool>('crayon');
  const [strokeSize, setStrokeSize] = useState<number>(20);
  const [stayInsideLines, setStayInsideLines] = useState<boolean>(true);
  const [complexity, setComplexity] = useState<Complexity>('Easy');
  const [toolMessage, setToolMessage] = useState<string | null>(null);
  const [eraseConfirmOpen, setEraseConfirmOpen] = useState<boolean>(false);
  const [savingBusy, setSavingBusy] = useState<boolean>(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState<boolean>(false);
  const [aiPromptOpen, setAiPromptOpen] = useState<boolean>(false);
  const [aiThemePrompt, setAiThemePrompt] = useState<string>('');

  // Compact responsive UI toggles (no scrolling needed on desktop, tablet, or mobile)
  const [customPaletteOpen, setCustomPaletteOpen] = useState<boolean>(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const recordedDailyRef = useRef<{ dateKey: string; ids: Set<string> }>({
    dateKey: '',
    ids: new Set(),
  });

  // Preserve unfinished colouring strokes per illustration when navigating back & forth
  const sessionDraftsRef = useRef<
    Record<string, { actions: CanvasAction[]; savedArtworkId?: string }>
  >({});
  const lastHandledLaunchNonceRef = useRef<number | null>(null);

  // Custom Colour Picker State (up to 20 additional colours, 32 total)
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [pickerHex, setPickerHex] = useState<string>('#FF6B9D');
  const [guestCustomColors, setGuestCustomColors] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('pikko_guest_custom_colors');
      return raw ? (JSON.parse(raw) as string[]).slice(0, MAX_CUSTOM_COLORS) : [];
    } catch {
      return [];
    }
  });

  const customColors = activeChild ? activeChild.customColors : guestCustomColors;

  useEffect(() => {
    if (!activeChild) {
      try {
        localStorage.setItem('pikko_guest_custom_colors', JSON.stringify(guestCustomColors));
      } catch {
        // ignore storage errors
      }
    }
  }, [activeChild, guestCustomColors]);

  // Unified chronological action stack (fills + individual strokes) for Undo/Redo
  const [actions, setActions] = useState<CanvasAction[]>([]);
  const [actionCount, setActionCount] = useState<number>(0);
  const [activeStroke, setActiveStroke] = useState<Extract<CanvasAction, { type: 'stroke' }> | null>(
    null
  );

  const svgRef = useRef<SVGSVGElement | null>(null);
  const hitCanvasRef = useRef<CanvasRenderingContext2D | null>(null);
  const canvasStageRef = useRef<HTMLDivElement | null>(null);
  const [canvasBoxSize, setCanvasBoxSize] = useState<{ width: number; height: number } | null>(null);

  // Measure available stage box and compute exact proportional 16:10 fit with zero cropping/scroll
  useEffect(() => {
    const el = canvasStageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(0, rect.width - 8);
      const availH = Math.max(0, rect.height - 8);
      if (availW <= 0 || availH <= 0) return;

      let fitW = availW;
      let fitH = fitW / CANVAS_ASPECT;
      if (fitH > availH) {
        fitH = availH;
        fitW = fitH * CANVAS_ASPECT;
      }

      setCanvasBoxSize({
        width: Math.max(120, Math.floor(fitW)),
        height: Math.max(75, Math.floor(fitH)),
      });
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Auto-dismiss transient feedback toast so canvas stage remains clean
  useEffect(() => {
    if (!toolMessage) return;
    const timer = window.setTimeout(() => {
      setToolMessage(null);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [toolMessage]);

  // Sync default complexity toggle cleanly with child's age complexity tier
  useEffect(() => {
    const age = activeChild?.ageGroup;
    if (!age) return;
    if (age === '3-4') {
      setComplexity('Easy');
    } else if (age === '5-6' || age === '7-8') {
      setComplexity('Medium');
    } else {
      setComplexity('Detailed');
    }
  }, [activeChild?.id, activeChild?.ageGroup]);

  // RIE-powered gallery of varied illustrations matched to active child's age complexity
  const categoryGallery = useMemo(
    () =>
      getIllustrationsForCategory(
        selectedCategoryId,
        sessionSeed,
        activeChild?.ageGroup || '5-6'
      ),
    [selectedCategoryId, sessionSeed, activeChild?.ageGroup]
  );

  // Free plan enforcement: clamp active illustration strictly to parent-selected daily pictures or child's saved artwork
  useEffect(() => {
    if (!isSignedInFree || !dailyAllocation?.items?.length) return;
    const currentId =
      customIllustration?.imageId ||
      categoryGallery[galleryIndex % categoryGallery.length]?.imageId;
    const isAllowedDaily = dailyAllocation.items.some((item) => item.imageId === currentId);
    const isAllowedSaved = Boolean(activeSavedArtworkId);
    if (!isAllowedDaily && !isAllowedSaved) {
      const firstSlot = dailyAllocation.items[0];
      const resolved = resolveIllustrationMetadata(
        firstSlot.categoryId,
        firstSlot.imageId,
        firstSlot.variantSeed
      );
      setSelectedCategoryId(firstSlot.categoryId);
      setCustomIllustration(resolved);
      setGalleryIndex(0);
      setActions([]);
      setActionCount(0);
      setActiveStroke(null);
      setActiveSavedArtworkId(undefined);
    }
  }, [
    isSignedInFree,
    dailyAllocation,
    customIllustration?.imageId,
    categoryGallery,
    galleryIndex,
    activeSavedArtworkId,
  ]);

  useEffect(() => {
    if (
      activeSavedArtworkId &&
      !savedArtworks.some((art) => art.id === activeSavedArtworkId)
    ) {
      setActiveSavedArtworkId(undefined);
    }
  }, [activeSavedArtworkId, savedArtworks]);

  // Handle launch from Child Activity (Daily Picture OR Resume Saved Artwork) once per nonce
  useEffect(() => {
    if (!playgroundLaunchTarget) return;
    if (lastHandledLaunchNonceRef.current === playgroundLaunchTarget.nonce) return;
    lastHandledLaunchNonceRef.current = playgroundLaunchTarget.nonce;

    if (isSignedInFree && !playgroundLaunchTarget.savedArtworkId && dailyAllocation?.items?.length) {
      const matchesDaily = dailyAllocation.items.some(
        (d) => d.imageId === playgroundLaunchTarget.imageId
      );
      if (!matchesDaily) {
        const firstSlot = dailyAllocation.items[0];
        const fallback = resolveIllustrationMetadata(
          firstSlot.categoryId,
          firstSlot.imageId,
          firstSlot.variantSeed
        );
        setSelectedCategoryId(firstSlot.categoryId);
        setCustomIllustration(fallback);
        setActions([]);
        setActionCount(0);
        setActiveStroke(null);
        setActiveSavedArtworkId(undefined);
        return;
      }
    }

    setSelectedCategoryId(playgroundLaunchTarget.categoryId);
    const gallery = getIllustrationsForCategory(
      playgroundLaunchTarget.categoryId,
      sessionSeed,
      activeChild?.ageGroup || '5-6'
    );
    const matchingIdx = playgroundLaunchTarget.imageId
      ? gallery.findIndex((item) => item.imageId === playgroundLaunchTarget.imageId)
      : -1;

    if (matchingIdx >= 0) {
      setGalleryIndex(matchingIdx);
      setCustomIllustration(null);
    } else if (playgroundLaunchTarget.imageId) {
      setGalleryIndex(0);
      setCustomIllustration(
        resolveIllustrationMetadata(
          playgroundLaunchTarget.categoryId,
          playgroundLaunchTarget.imageId,
          playgroundLaunchTarget.variantSeed ?? 0,
          activeChild?.ageGroup
        )
      );
    } else {
      setGalleryIndex(0);
      setCustomIllustration(null);
    }

    const restoredActions = playgroundLaunchTarget.actions || [];
    setActions(restoredActions);
    setActionCount(restoredActions.length);
    setActiveStroke(null);
    setActiveSavedArtworkId(playgroundLaunchTarget.savedArtworkId);
    setToolMessage(
      playgroundLaunchTarget.title
        ? `Ready to colour "${playgroundLaunchTarget.title}"!`
        : null
    );
  }, [playgroundLaunchTarget, sessionSeed, isSignedInFree, dailyAllocation, activeChild?.ageGroup]);

  const activeIllustration: IllustrationMetadata = useMemo(() => {
    if (customIllustration) return customIllustration;
    return categoryGallery[galleryIndex % categoryGallery.length] || categoryGallery[0];
  }, [customIllustration, categoryGallery, galleryIndex]);

  // Count a daily picture as used only once the child actually colours (fill or stroke), not on mere viewing
  useEffect(() => {
    if (!isSignedInFree || !dailyAllocation?.items?.length || !activeIllustration?.imageId) return;
    if (actionCount <= 0) return;
    if (recordedDailyRef.current.dateKey !== dailyAllocation.dateKey) {
      recordedDailyRef.current = {
        dateKey: dailyAllocation.dateKey,
        ids: new Set(dailyAllocation.accessedImageIds || []),
      };
    }
    const isTodayDaily = dailyAllocation.items.some(
      (item) => item.imageId === activeIllustration.imageId
    );
    if (!isTodayDaily) return;
    const alreadyKnown =
      dailyAllocation.accessedImageIds?.includes(activeIllustration.imageId) ||
      recordedDailyRef.current.ids.has(activeIllustration.imageId);
    if (alreadyKnown) return;
    recordedDailyRef.current.ids.add(activeIllustration.imageId);
    void recordDailyImageUsage(activeIllustration.imageId);
  }, [
    isSignedInFree,
    dailyAllocation,
    activeIllustration.imageId,
    actionCount,
    recordDailyImageUsage,
  ]);

  const visibleActions = useMemo(() => {
    const committed = actions.slice(0, actionCount);
    return activeStroke ? [...committed, activeStroke] : committed;
  }, [actions, actionCount, activeStroke]);

  // Pre-build Path2D objects for accurate hit-testing across mouse & touch
  const regionPaths = useMemo(() => {
    if (typeof Path2D === 'undefined') return [];
    return activeIllustration.regions.map((r) => ({
      id: r.id,
      path: new Path2D(r.d),
    }));
  }, [activeIllustration]);

  const hitTestRegion = (x: number, y: number): string => {
    if (!hitCanvasRef.current && typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      hitCanvasRef.current = c.getContext('2d');
    }
    const ctx = hitCanvasRef.current;
    if (!ctx) return activeIllustration.regions[0]?.id || 'sky';

    for (let i = regionPaths.length - 1; i >= 0; i--) {
      if (ctx.isPointInPath(regionPaths[i].path, x, y)) {
        return regionPaths[i].id;
      }
    }
    return activeIllustration.regions[0]?.id || 'sky';
  };

  const getSvgCoords = (clientX: number, clientY: number): CanvasPoint | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    const svgAspect = CANVAS_ASPECT;
    const boxAspect = rect.width / rect.height;
    let renderW = rect.width;
    let renderH = rect.height;
    let offsetX = 0;
    let offsetY = 0;
    if (boxAspect > svgAspect) {
      renderW = rect.height * svgAspect;
      offsetX = (rect.width - renderW) / 2;
    } else {
      renderH = rect.width / svgAspect;
      offsetY = (rect.height - renderH) / 2;
    }
    const x = Math.max(0, Math.min(640, ((clientX - rect.left - offsetX) / renderW) * 640));
    const y = Math.max(0, Math.min(400, ((clientY - rect.top - offsetY) / renderH) * 400));
    return { x, y };
  };

  const commitAction = (newAction: CanvasAction) => {
    setActions((prev) => {
      const next = [...prev.slice(0, actionCount), newAction];
      setActionCount(next.length);
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (mobileDrawerOpen) setMobileDrawerOpen(false);
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;

    const targetRegionId = hitTestRegion(pt.x, pt.y);
    setToolMessage(null);

    if (activeTool === 'paintBucket') {
      commitAction({
        id: `fill-${Date.now()}-${Math.random()}`,
        type: 'fill',
        regionId: targetRegionId,
        color: activeColor,
      });
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const clipRegion = stayInsideLines ? targetRegionId : '__all__';

    setActiveStroke({
      id: `stroke-${Date.now()}-${Math.random()}`,
      type: 'stroke',
      tool: activeTool,
      regionId: clipRegion,
      color: activeTool === 'eraser' ? '#FFFFFF' : activeColor,
      size: strokeSize,
      points: [pt],
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeStroke) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;

    setActiveStroke((prev) => {
      if (!prev) return null;
      const last = prev.points[prev.points.length - 1];
      const dx = pt.x - last.x;
      const dy = pt.y - last.y;
      if (dx * dx + dy * dy < 4) return prev;
      return {
        ...prev,
        points: [...prev.points, pt],
      };
    });
  };

  const finishActiveStroke = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeStroke) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    commitAction(activeStroke);
    setActiveStroke(null);
  };

  const handleUndo = () => {
    if (actionCount > 0) setActionCount((prev) => prev - 1);
  };

  const handleRedo = () => {
    if (actionCount < actions.length) setActionCount((prev) => prev + 1);
  };

  const handleConfirmEraseAll = () => {
    setActions([]);
    setActionCount(0);
    setActiveStroke(null);
    setEraseConfirmOpen(false);
    setMobileDrawerOpen(false);
    setToolMessage('All colours cleared! Your blank picture is ready to start again.');
  };

  const getDraftKey = (imageId: string, variantSeed = 0) => `${imageId}:${variantSeed}`;

  const saveCurrentCanvasDraft = () => {
    const key = getDraftKey(activeIllustration.imageId, activeIllustration.variantSeed ?? 0);
    sessionDraftsRef.current[key] = {
      actions: actions.slice(0, actionCount),
      savedArtworkId: activeSavedArtworkId,
    };
    setRecentImageIds((prev) =>
      [...prev.filter((id) => id !== activeIllustration.imageId), activeIllustration.imageId].slice(-12)
    );
  };

  const loadCanvasForIllustration = (nextItem: IllustrationMetadata, message: string | null = null) => {
    const key = getDraftKey(nextItem.imageId, nextItem.variantSeed ?? 0);
    const existingDraft = sessionDraftsRef.current[key];
    const matchingSaved = savedArtworks.find(
      (a) => a.imageId === nextItem.imageId && (a.variantSeed ?? 0) === (nextItem.variantSeed ?? 0)
    );

    if (existingDraft && existingDraft.actions.length > 0) {
      setActions(existingDraft.actions);
      setActionCount(existingDraft.actions.length);
      setActiveSavedArtworkId(existingDraft.savedArtworkId ?? matchingSaved?.id);
    } else if (matchingSaved) {
      setActions(matchingSaved.actions);
      setActionCount(matchingSaved.actions.length);
      setActiveSavedArtworkId(matchingSaved.id);
    } else {
      setActions([]);
      setActionCount(0);
      setActiveSavedArtworkId(undefined);
    }
    setActiveStroke(null);
    setToolMessage(message);
  };

  const handleCategoryChange = async (categoryId: PlaygroundCategoryId) => {
    if (isSignedInFree) return;
    saveCurrentCanvasDraft();
    setSelectedCategoryId(categoryId);

    if (isSignedInPaid) {
      setNavBusy(true);
      try {
        const items = await fetchCategoryGallery(categoryId, sessionSeed, recentImageIds);
        const first = items[0];
        if (first) {
          const resolved = toIllustrationMetadata(first);
          setCustomIllustration(resolved);
          setGalleryIndex(0);
          loadCanvasForIllustration(resolved, `Switched to ${resolved.categoryLabel}: "${resolved.imageName}"!`);
          return;
        }
      } catch (err) {
        setToolMessage(err instanceof Error ? err.message : 'Unable to load category.');
      } finally {
        setNavBusy(false);
      }
    }

    const fallbackGallery = getIllustrationsForCategory(
      categoryId,
      sessionSeed,
      activeChild?.ageGroup || '5-6'
    );
    setGalleryIndex(0);
    setCustomIllustration(null);
    if (fallbackGallery[0]) {
      loadCanvasForIllustration(fallbackGallery[0]);
    }
  };

  const handleStepImage = async (direction: 'next' | 'prev') => {
    if (isSignedInFree) return;
    saveCurrentCanvasDraft();

    if (isSignedInPaid) {
      setNavBusy(true);
      try {
        const res = await navigateCategoryGallery({
          categoryId: selectedCategoryId,
          currentImageId: activeIllustration.imageId,
          direction,
          seed: sessionSeed,
          recentIds: [...recentImageIds, activeIllustration.imageId].slice(-12),
        });
        const resolved = toIllustrationMetadata(res.illustration);
        setCustomIllustration(resolved);
        setGalleryIndex(res.index);
        loadCanvasForIllustration(resolved);
        return;
      } catch (err) {
        setToolMessage(err instanceof Error ? err.message : 'Unable to switch picture.');
      } finally {
        setNavBusy(false);
      }
    }

    const nextIdx =
      direction === 'next'
        ? (galleryIndex + 1) % categoryGallery.length
        : (galleryIndex - 1 + categoryGallery.length) % categoryGallery.length;
    setCustomIllustration(null);
    setGalleryIndex(nextIdx);
    const nextItem = categoryGallery[nextIdx];
    if (nextItem) {
      loadCanvasForIllustration(nextItem);
    }
  };

  const handleAiSurpriseScene = async (customPrompt?: string) => {
    if (!isCreativePlus) return;
    saveCurrentCanvasDraft();
    setNavBusy(true);
    try {
      const cleanedPrompt = customPrompt?.trim() || undefined;
      const res = await generateAiIllustration({
        categoryId: selectedCategoryId,
        customThemePrompt: cleanedPrompt,
        recentIds: [...recentImageIds, activeIllustration.imageId].slice(-12),
      });
      const resolved = toIllustrationMetadata(res.illustration);
      setCustomIllustration(resolved);
      setAiPromptOpen(false);
      loadCanvasForIllustration(resolved, res.message);
    } catch (err) {
      setToolMessage(err instanceof Error ? err.message : 'Unable to generate AI scene.');
    } finally {
      setNavBusy(false);
    }
  };

  const handleLoadDailyPicture = (idx: number) => {
    const slot = dailyAllocation?.items?.[idx];
    if (!slot) return;
    saveCurrentCanvasDraft();
    setSelectedCategoryId(slot.categoryId);
    const resolved = resolveIllustrationMetadata(slot.categoryId, slot.imageId, slot.variantSeed);
    setCustomIllustration(resolved);
    loadCanvasForIllustration(resolved, `Loaded Daily Picture #${idx + 1}: "${resolved.imageName}"!`);
  };

  const persistCustomColors = async (nextColors: string[]) => {
    if (activeChild) {
      await saveChildPalette(activeChild.id, nextColors);
    } else {
      setGuestCustomColors(nextColors);
    }
  };

  const handleAddCustomColor = async () => {
    const normalized = pickerHex.toUpperCase();
    if (BASIC_12_COLORS.some((c) => c.hex.toUpperCase() === normalized)) {
      setActiveColor(normalized);
      setPickerOpen(false);
      setToolMessage('That colour is already in your 12 basic colours!');
      return;
    }
    if (customColors.includes(normalized)) {
      setActiveColor(normalized);
      setPickerOpen(false);
      return;
    }
    if (customColors.length >= MAX_CUSTOM_COLORS) {
      setToolMessage(`Maximum ${MAX_CUSTOM_COLORS} custom colours reached. Remove one to add another.`);
      return;
    }
    const next = [...customColors, normalized];
    await persistCustomColors(next);
    setActiveColor(normalized);
    setCustomPaletteOpen(true);
    if (activeTool === 'eraser') setActiveTool('crayon');
    setPickerOpen(false);
    setToolMessage(`Added custom colour ${normalized}!`);
  };

  const handleRemoveCustomColor = async (hexToRemove: string) => {
    const next = customColors.filter((c) => c !== hexToRemove);
    await persistCustomColors(next);
    if (activeColor.toUpperCase() === hexToRemove.toUpperCase()) {
      setActiveColor(BASIC_12_COLORS[0].hex);
    }
  };

  const handleSaveArtwork = async () => {
    const committedActions = actions.slice(0, actionCount);
    setMobileDrawerOpen(false);
    if (activeChild) {
      setSavingBusy(true);
      try {
        const saved = await saveChildArtwork({
          childId: activeChild.id,
          title: activeIllustration.imageName,
          imageId: activeIllustration.imageId,
          categoryId: activeIllustration.mainCategory,
          variantSeed: activeIllustration.variantSeed ?? 0,
          actions: committedActions,
          artworkId: activeSavedArtworkId,
        });
        setActiveSavedArtworkId(saved.id);
        setToolMessage(`Saved "${activeIllustration.imageName}" to ${activeChild.childName}'s gallery!`);
      } catch (err) {
        setToolMessage(err instanceof Error ? err.message : 'Unable to save artwork.');
      } finally {
        setSavingBusy(false);
      }
      return;
    }

    // Guest localStorage fallback
    const svg = svgRef.current;
    if (!svg) return;
    try {
      const serializer = new XMLSerializer();
      const svgMarkup = serializer.serializeToString(svg);
      const existingRaw = localStorage.getItem('pikko_saved_artworks');
      const existing = existingRaw ? (JSON.parse(existingRaw) as Array<Record<string, string>>) : [];
      const next = [
        {
          id: `art-${Date.now()}`,
          imageId: activeIllustration.imageId,
          title: activeIllustration.imageName,
          category: activeIllustration.categoryLabel,
          savedAt: new Date().toISOString(),
          svgMarkup,
        },
        ...existing,
      ].slice(0, 100);
      localStorage.setItem('pikko_saved_artworks', JSON.stringify(next));
      setToolMessage(`Saved "${activeIllustration.imageName}"! (${next.length} in guest gallery)`);
    } catch {
      setToolMessage('Artwork saved for this session!');
    }
  };

  const handleShareToParent = async () => {
    if (!activeChild || !parent) return;
    setSavingBusy(true);
    try {
      const committedActions = actions.slice(0, actionCount);
      const msg = await shareArtworkToParent({
        childId: activeChild.id,
        title: activeIllustration.imageName,
        imageId: activeIllustration.imageId,
        categoryId: activeIllustration.mainCategory,
        variantSeed: activeIllustration.variantSeed ?? 0,
        actions: committedActions,
      });
      setToolMessage(msg);
    } catch (err) {
      setToolMessage(err instanceof Error ? err.message : 'Unable to send to parent.');
    } finally {
      setSavingBusy(false);
    }
  };

  const handleDownloadPng = async () => {
    setMobileDrawerOpen(false);
    const svg = svgRef.current;
    if (!svg) return;
    const pngBlob = await svgElementToPngBlob(svg);
    if (!pngBlob) return;
    const pngUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `pikko-${activeIllustration.mainCategory}-${activeIllustration.imageId.toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(pngUrl);
    setToolMessage(`Downloaded "${activeIllustration.imageName}" as PNG!`);
  };

  const handlePrintArtwork = () => {
    setMobileDrawerOpen(false);
    setPrintPreviewOpen(true);
  };

  const handlePrintToProducts = async () => {
    setMobileDrawerOpen(false);
    if (activeChild && actions.slice(0, actionCount).length > 0) {
      try {
        await saveChildArtwork({
          childId: activeChild.id,
          title: activeIllustration.imageName,
          imageId: activeIllustration.imageId,
          categoryId: activeIllustration.mainCategory,
          variantSeed: activeIllustration.variantSeed ?? 0,
          actions: actions.slice(0, actionCount),
          artworkId: activeSavedArtworkId,
        });
      } catch {
        // Proceed to shop/PIN prompt even if auto-save fails
      }
    }
    onNavigate?.('shop');
  };

  const toolButtons: { id: ActiveTool; label: string; tip: string; icon: PikkoIconName }[] = [
    { id: 'crayon', label: 'Crayon', tip: 'Press, hold & drag to colour with crayon', icon: 'crayon' },
    { id: 'paintbrush', label: 'Brush', tip: 'Press & drag smooth brush strokes', icon: 'paintbrush' },
    { id: 'paintBucket', label: 'Bucket', tip: 'Click inside a shape to fill', icon: 'paintBucket' },
    { id: 'eraser', label: 'Eraser', tip: 'Wipe away colour (outlines stay safe)', icon: 'eraser' },
  ];

  const editingControls: {
    label: string;
    tip: string;
    icon: PikkoIconName;
    onClick: () => void;
    disabled?: boolean;
  }[] = [
    { label: 'Undo', tip: 'Undo last step', icon: 'undo', onClick: handleUndo, disabled: actionCount === 0 },
    {
      label: 'Redo',
      tip: 'Redo step',
      icon: 'redo',
      onClick: handleRedo,
      disabled: actionCount >= actions.length,
    },
    {
      label: 'Erase All',
      tip: 'Clear all colours (keeps picture outline)',
      icon: 'clear',
      onClick: () => setEraseConfirmOpen(true),
    },
  ];

  const artworkActions: {
    label: string;
    shortLabel: string;
    tip: string;
    icon: PikkoIconName;
    onClick: () => void;
    disabled?: boolean;
  }[] = [
    {
      label: 'Save',
      shortLabel: 'Save',
      tip: 'Save artwork to gallery',
      icon: 'save',
      onClick: handleSaveArtwork,
      disabled: savingBusy,
    },
    {
      label: 'Download',
      shortLabel: 'Download',
      tip: 'Download artwork as PNG',
      icon: 'download',
      onClick: handleDownloadPng,
    },
    {
      label: 'Print',
      shortLabel: 'Print',
      tip: 'Print colouring picture',
      icon: 'print',
      onClick: handlePrintArtwork,
    },
    ...(isFeatureVisible('marketplace', parent)
      ? [
          {
            label: 'Print to Products',
            shortLabel: 'Products',
            tip: 'Order official PIKKO merchandise & prints',
            icon: 'shop' as PikkoIconName,
            onClick: handlePrintToProducts,
          },
        ]
      : []),
  ];

  const baseOutline =
    activeIllustration.recommendedOutlineWidth ??
    (activeChild?.ageGroup ? getOutlineWidthForAge(activeChild.ageGroup) : 5);
  const outlineWidth =
    complexity === 'Easy'
      ? Math.min(7.5, baseOutline + 0.6)
      : complexity === 'Medium'
      ? baseOutline
      : Math.max(3.0, baseOutline - 0.6);
  const activePosNumber = customIllustration
    ? 1
    : (galleryIndex % categoryGallery.length) + 1;
  const activeColorName =
    BASIC_12_COLORS.find((c) => c.hex.toUpperCase() === activeColor.toUpperCase())?.name ||
    activeColor.toUpperCase();

  if (!parent || !activeChild) {
    return (
      <section className="flex-1 flex items-center justify-center bg-gradient-to-br from-sky-50 via-[#FFFDF7] to-amber-50 p-6">
        <div className="max-w-lg w-full bg-white rounded-3xl border-2 border-purple-200 p-8 text-center space-y-5 shadow-sm">
          <div className="w-20 h-20 rounded-3xl bg-white border-2 border-amber-300 p-1 mx-auto overflow-hidden flex items-center justify-center">
            <PikkoOfficialMascot className="w-full h-full" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Child Colouring Canvas
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Sign in or create a free family account to open your child&apos;s private colouring canvas and save artwork, or try sample pictures right now in Pico Play.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate?.('login')}
              className="px-6 py-2.5 rounded-full text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('register')}
              className="px-6 py-2.5 rounded-full text-sm font-bold text-purple-900 bg-purple-50 hover:bg-purple-100 border-2 border-purple-300 cursor-pointer"
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('pico-play')}
              className="px-5 py-2.5 rounded-full text-sm font-bold text-slate-900 bg-amber-200 hover:bg-amber-300 cursor-pointer"
            >
              Try Pico Play
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="playground"
      className="flex-1 min-h-0 w-full h-full overflow-hidden print:h-auto print:overflow-visible bg-sky-50/75 px-2 sm:px-3 py-1.5 sm:py-2 flex flex-col gap-1.5 sm:gap-2"
    >
      {/* Slim Workspace Control Bar (No Top Website Header Menu) */}
      <div className="shrink-0 w-full bg-white rounded-xl sm:rounded-2xl border-2 border-sky-200 px-2 sm:px-3 py-1.5 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 shadow-2xs print:hidden">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate(parent ? 'dashboard' : 'home')}
              className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 text-xs font-bold text-purple-900 bg-purple-100 hover:bg-purple-200 rounded-full shrink-0 cursor-pointer"
              title={
                parent && activeChild
                  ? `Return to ${activeChild.childName}'s Activity`
                  : 'Return to PIKKO Home'
              }
            >
              {parent && activeChild && (
                <ChildAvatar
                  avatarUrl={activeChildAvatarUrl}
                  childName={activeChild.childName}
                  sizeClass="w-5 h-5"
                  roundedClass="rounded-full"
                  borderClass="border border-sky-300"
                />
              )}
              <span aria-hidden="true">←</span>
              <span>{parent && activeChild ? `${activeChild.childName}'s Activity` : 'Home'}</span>
            </button>
          )}

          {!isSignedInFree ? (
            <>
              <div className="inline-flex items-center gap-1 bg-sky-50 border border-sky-200 rounded-full px-2 py-0.5 shrink-0">
                <PikkoIcon name={activeIllustration.thumbnailIcon} className="w-4 h-4 sm:w-5 sm:h-5" />
                <select
                  aria-label="Choose colouring category"
                  value={selectedCategoryId}
                  disabled={navBusy}
                  onChange={(e) => handleCategoryChange(e.target.value as PlaygroundCategoryId)}
                  className="text-xs font-bold text-slate-900 bg-transparent focus:outline-none cursor-pointer pr-0.5 max-w-[115px] sm:max-w-none"
                >
                  {CATEGORY_LIST.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex items-center gap-0.5 bg-amber-50 border border-amber-200 rounded-full p-0.5 shrink-0">
                <button
                  type="button"
                  disabled={navBusy}
                  onClick={() => handleStepImage('prev')}
                  className="inline-flex items-center gap-0.5 px-2 py-1 text-xs font-bold text-slate-900 bg-white hover:bg-amber-100 rounded-full shadow-2xs cursor-pointer"
                  title="Previous illustration in this category"
                  aria-label="Previous Image"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Previous Image</span>
                </button>
                <span className="px-1.5 text-[11px] font-bold text-amber-950 tabular-nums whitespace-nowrap">
                  <span className="sm:hidden">
                    {activePosNumber}/{categoryGallery.length}
                  </span>
                  <span className="hidden sm:inline">
                    {activeIllustration.categoryLabel} {activePosNumber} of {categoryGallery.length}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={navBusy}
                  onClick={() => handleStepImage('next')}
                  className="inline-flex items-center gap-0.5 px-2 py-1 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-full shadow-2xs cursor-pointer"
                  title="Next illustration in this category"
                  aria-label="Next Image"
                >
                  <span className="hidden md:inline">Next Image</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-950 border border-amber-300 shrink-0 tabular-nums">
              <Sparkles className="w-3.5 h-3.5 text-amber-700" />
              <span>
                {freeDailyLimit} Daily Pictures
                {dailyRemainingCount !== null ? ` · ${dailyRemainingCount} left` : ''}
              </span>
            </span>
          )}

          {isCreativePlus && parent && isFeatureVisible('aiGeneration', parent) && (
            <div className="relative inline-flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={navBusy || parent.creditsRemaining <= 0}
                onClick={() => handleAiSurpriseScene(aiThemePrompt)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-purple-950 bg-purple-100 hover:bg-purple-200 border border-purple-300 disabled:opacity-50 shrink-0 cursor-pointer"
                title="Generate a fresh variation in this category using 1 Creative Plus AI credit"
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-700" />
                <span className="hidden sm:inline">AI Scene</span>
                <span className="px-1.5 py-0.5 rounded-lg bg-white text-[10px] tabular-nums">
                  {parent.creditsRemaining}/{parent.creditsAllowance}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAiPromptOpen((prev) => !prev)}
                className="px-2 py-1 rounded-full text-[11px] font-bold text-purple-900 bg-white hover:bg-purple-50 border border-purple-300 cursor-pointer"
                title="Add optional custom theme idea for AI Scene"
              >
                {aiPromptOpen ? 'Close Prompt' : '+ Theme'}
              </button>
              {aiPromptOpen && (
                <div className="absolute left-0 top-full mt-2 z-40 w-72 bg-white rounded-2xl border-2 border-purple-300 p-3 shadow-xl space-y-2">
                  <label htmlFor="ai-theme-input" className="block text-[11px] font-bold text-slate-800">
                    Custom AI Scene Idea (1 credit)
                  </label>
                  <input
                    id="ai-theme-input"
                    type="text"
                    maxLength={80}
                    value={aiThemePrompt}
                    onChange={(e) => setAiThemePrompt(e.target.value)}
                    placeholder="e.g. Dinosaur playing soccer"
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-purple-600"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAiPromptOpen(false)}
                      className="px-2.5 py-1 text-[11px] font-bold text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={navBusy || parent.creditsRemaining <= 0}
                      onClick={() => handleAiSurpriseScene(aiThemePrompt)}
                      className="px-3 py-1 text-[11px] font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      Generate Scene
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {Boolean(dailyAllocation?.items?.length) && (
            <div className="inline-flex items-center flex-wrap gap-1 shrink-0">
              {dailyAllocation!.items.map((slot, idx) => {
                const isActive = activeIllustration.imageId === slot.imageId;
                const isAccessed = dailyAllocation?.accessedImageIds?.includes(slot.imageId);
                return (
                  <button
                    key={`${slot.imageId}-${idx}`}
                    type="button"
                    onClick={() => handleLoadDailyPicture(idx)}
                    className={`px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-full border cursor-pointer ${
                      isActive
                        ? 'bg-sky-600 text-white border-sky-600'
                        : isAccessed
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                        : 'bg-white text-sky-900 border-sky-200 hover:bg-sky-50'
                    }`}
                  >
                    <span className="sm:hidden">#{idx + 1}</span>
                    <span className="hidden sm:inline">Daily #{idx + 1}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto shrink-0">
          {parent && <BackgroundMusicPlayer compact />}
          <span className="hidden xl:inline text-xs font-bold text-slate-700 truncate max-w-[180px]">
            {activeIllustration.imageName}
          </span>
          {activeChild && parent && (
            <button
              type="button"
              disabled={savingBusy}
              onClick={handleShareToParent}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 text-xs font-bold text-pink-950 bg-pink-100 hover:bg-pink-200 border border-pink-300 rounded-full cursor-pointer"
              title={`Send artwork to ${parent.parentName}`}
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share to {parent.parentName}</span>
              <span className="sm:hidden">Share</span>
            </button>
          )}
          {!LIBRARY_VALIDATION.valid && (
            <span className="text-[11px] font-bold text-rose-600">
              {LIBRARY_VALIDATION.errors[0]}
            </span>
          )}
        </div>
      </div>

      {/* Main Full-Viewport Workspace: Compact Left Toolbar (Desktop) / Compact Horizontal Bar (Tablet & Mobile) + Maximised Canvas */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-1.5 sm:gap-2.5 items-stretch overflow-hidden print:block print:overflow-visible">
        {/* Tablet & Mobile Compact Horizontal + Collapsible Toolbar (< lg) */}
        <div className="lg:hidden shrink-0 relative z-30 bg-white rounded-xl border-2 border-sky-200 px-2 py-1.5 space-y-1.5 shadow-2xs print:hidden">
          {/* Row 1: Drawing Tools + Quick Editing/Save + More Controls Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              <div
                className="w-8 h-8 rounded-lg bg-white border border-amber-300 p-0.5 shrink-0 overflow-hidden hidden sm:flex items-center justify-center"
                title="PIKKO"
              >
                <PikkoOfficialMascot className="w-full h-full" />
              </div>
              {toolButtons.map((tool) => {
                const isSelected = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    title={tool.tip}
                    aria-label={tool.label}
                    onClick={() => setActiveTool(tool.id)}
                    className={`inline-flex items-center justify-center gap-1 min-w-[38px] min-h-[36px] px-2 py-1 rounded-lg border-2 text-[11px] font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-100 border-purple-600 text-purple-950'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <PikkoIcon name={tool.icon} className="w-5 h-5" />
                    <span className="hidden sm:inline">{tool.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="Undo last step"
                aria-label="Undo"
                onClick={handleUndo}
                disabled={actionCount === 0}
                className="min-w-[36px] min-h-[36px] px-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <PikkoIcon name="undo" className="w-5 h-5" />
              </button>
              <button
                type="button"
                title="Redo step"
                aria-label="Redo"
                onClick={handleRedo}
                disabled={actionCount >= actions.length}
                className="min-w-[36px] min-h-[36px] px-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <PikkoIcon name="redo" className="w-5 h-5" />
              </button>
              <button
                type="button"
                title="Save Image"
                aria-label="Save"
                onClick={handleSaveArtwork}
                disabled={savingBusy}
                className="hidden md:inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-sky-50 text-[11px] font-bold text-slate-800 cursor-pointer"
              >
                <PikkoIcon name="save" className="w-4 h-4" />
                <span>Save</span>
              </button>
              <button
                type="button"
                title="Open brush size, outline & artwork actions"
                onClick={() => setMobileDrawerOpen((prev) => !prev)}
                aria-expanded={mobileDrawerOpen}
                className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  mobileDrawerOpen
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-purple-50 text-purple-900 border-purple-200'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Tools</span>
                {mobileDrawerOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Row 2: Active Colour Indicator + Scrollable Compact Swatch Strip (Zero Page Overflow) */}
          <div className="flex items-center gap-1.5 w-full min-w-0">
            <div
              className="w-6 h-6 rounded-full border-2 border-purple-700 ring-1 ring-amber-300 shrink-0"
              style={{ backgroundColor: activeColor }}
              title={`Selected colour: ${activeColorName}`}
              aria-label={`Selected colour: ${activeColorName}`}
            />
            <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto py-0.5">
              {BASIC_12_COLORS.map((swatch) => {
                const isSelected =
                  activeColor.toUpperCase() === swatch.hex.toUpperCase() &&
                  activeTool !== 'eraser';
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.name}
                    onClick={() => {
                      setActiveColor(swatch.hex);
                      if (activeTool === 'eraser') setActiveTool('crayon');
                    }}
                    aria-label={`Select ${swatch.name}`}
                    className={`w-7 h-7 shrink-0 rounded-full border-2 cursor-pointer ${
                      isSelected
                        ? 'border-purple-700 ring-2 ring-amber-300 scale-105'
                        : swatch.hex === '#FFFFFF'
                        ? 'border-slate-300'
                        : 'border-white shadow-xs'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
              {customColors.map((hex) => {
                const isSelected =
                  activeColor.toUpperCase() === hex.toUpperCase() && activeTool !== 'eraser';
                return (
                  <button
                    key={hex}
                    type="button"
                    title={`Custom ${hex}`}
                    onClick={() => {
                      setActiveColor(hex);
                      if (activeTool === 'eraser') setActiveTool('crayon');
                    }}
                    aria-label={`Select custom colour ${hex}`}
                    className={`w-7 h-7 shrink-0 rounded-lg border-2 cursor-pointer ${
                      isSelected
                        ? 'border-purple-700 ring-2 ring-amber-300 scale-105'
                        : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                if (mobileDrawerOpen && pickerOpen) {
                  setPickerOpen(false);
                } else {
                  setPickerOpen(true);
                  setMobileDrawerOpen(true);
                }
              }}
              className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-bold text-purple-900 bg-purple-100 hover:bg-purple-200 rounded-full shrink-0 cursor-pointer"
              title="Add custom colour"
            >
              <Plus className="w-3 h-3" />
              <span>Add</span>
            </button>
          </div>

          {/* Collapsible Floating Drawer for Mobile & Tablet (Never pushes canvas off-screen) */}
          {mobileDrawerOpen && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white rounded-2xl border-2 border-purple-300 p-3 shadow-xl max-h-[65dvh] overflow-y-auto space-y-3">
              {activeTool !== 'paintBucket' && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-50/75 rounded-xl border border-sky-200 p-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-800">Size:</span>
                    {BRUSH_SIZES.map((b) => (
                      <button
                        key={b.label}
                        type="button"
                        title={`${b.label} size`}
                        onClick={() => setStrokeSize(b.size)}
                        className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center cursor-pointer ${
                          strokeSize === b.size
                            ? 'bg-white border-purple-600'
                            : 'bg-white/60 border-sky-200'
                        }`}
                      >
                        <span className={`${b.dotClass} rounded-full bg-purple-700 block`} />
                      </button>
                    ))}
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stayInsideLines}
                      onChange={(e) => setStayInsideLines(e.target.checked)}
                      className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                    />
                    <span>Stay inside lines</span>
                  </label>
                </div>
              )}

              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                {(['Easy', 'Medium', 'Detailed'] as Complexity[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setComplexity(level)}
                    className={`py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                      complexity === level ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>

              {pickerOpen && (
                <div className="rounded-xl bg-purple-50 border border-purple-200 p-2.5 flex items-center gap-2">
                  <input
                    type="color"
                    value={pickerHex}
                    onChange={(e) => setPickerHex(e.target.value)}
                    aria-label="Choose custom colour"
                    className="w-9 h-8 rounded-lg border border-purple-300 bg-white cursor-pointer"
                  />
                  <span className="text-xs font-mono font-bold text-slate-700">
                    {pickerHex.toUpperCase()}
                  </span>
                  <button
                    type="button"
                    onClick={handleAddCustomColor}
                    className="ml-auto px-3 py-1.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-full cursor-pointer"
                  >
                    Add Colour
                  </button>
                </div>
              )}

              {customColors.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-600">
                    Custom Colours ({customColors.length}/{MAX_CUSTOM_COLORS})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {customColors.map((hex) => (
                      <div key={hex} className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveColor(hex);
                            if (activeTool === 'eraser') setActiveTool('crayon');
                          }}
                          aria-label={`Select custom colour ${hex}`}
                          className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                            activeColor.toUpperCase() === hex.toUpperCase()
                              ? 'border-purple-700 ring-2 ring-amber-300'
                              : 'border-slate-300'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomColor(hex)}
                          aria-label={`Remove custom colour ${hex}`}
                          className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    setEraseConfirmOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-bold text-rose-900 cursor-pointer"
                >
                  <PikkoIcon name="clear" className="w-4 h-4" />
                  <span>Erase All</span>
                </button>
                {artworkActions.map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={btn.onClick}
                    disabled={btn.disabled}
                    className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border border-slate-200 bg-white hover:bg-sky-50 text-xs font-bold text-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    <PikkoIcon name={btn.icon} className="w-4 h-4" />
                    <span>{btn.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Desktop Compact Organised Left Tool Panel (lg+) */}
        <aside
          aria-label="PIKKO DOODLE TOOLS"
          className="hidden lg:flex w-[252px] xl:w-[268px] shrink-0 bg-white rounded-2xl border-2 border-sky-200 p-2.5 flex-col justify-between gap-2 shadow-2xs min-h-0 overflow-y-auto print:hidden"
        >
          <div className="space-y-2">
            {/* Compact Toolbar Mascot Header + Selected Colour Badge */}
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-sky-100">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white border-2 border-amber-300 p-0.5 shrink-0 overflow-hidden flex items-center justify-center">
                  <PikkoOfficialMascot className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-xs font-bold text-purple-800 tracking-wide leading-tight">
                    PIKKO TOOLS
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-500 truncate">
                    {activeIllustration.imageName}
                  </p>
                </div>
              </div>
              <div
                className="w-6 h-6 rounded-full border-2 border-purple-700 ring-1 ring-amber-300 shrink-0"
                style={{ backgroundColor: activeColor }}
                title={`Active colour: ${activeColorName}`}
              />
            </div>

            {/* 1. Drawing Tools */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-700">Drawing Tools</span>
                <span className="text-purple-700 capitalize">
                  {activeTool === 'paintBucket' ? 'Bucket' : activeTool}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {toolButtons.map((tool) => {
                  const isSelected = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      title={tool.tip}
                      onClick={() => setActiveTool(tool.id)}
                      className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl border-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-amber-100 border-purple-600 text-purple-950'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-sky-300'
                      }`}
                    >
                      <PikkoIcon name={tool.icon} className="w-5 h-5" />
                      <span className="text-[10px] font-bold leading-none">{tool.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Size + Stay Inside Lines + Outline Thickness */}
              <div className="bg-sky-50/75 rounded-xl border border-sky-200 p-1.5 space-y-1.5">
                {activeTool !== 'paintBucket' && (
                  <>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-slate-800">Size</span>
                      <div className="flex items-center gap-1">
                        {BRUSH_SIZES.map((b) => (
                          <button
                            key={b.label}
                            type="button"
                            title={`${b.label} stroke size`}
                            onClick={() => setStrokeSize(b.size)}
                            aria-label={`${b.label} stroke size`}
                            className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center cursor-pointer ${
                              strokeSize === b.size
                                ? 'bg-white border-purple-600'
                                : 'bg-white/60 border-sky-200 hover:border-sky-400'
                            }`}
                          >
                            <span className={`${b.dotClass} rounded-full bg-purple-700 block`} />
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-800 cursor-pointer pt-1 border-t border-sky-200/70">
                      <span>Stay inside shape lines</span>
                      <input
                        type="checkbox"
                        checked={stayInsideLines}
                        onChange={(e) => setStayInsideLines(e.target.checked)}
                        className="w-3.5 h-3.5 accent-purple-600 rounded cursor-pointer"
                      />
                    </label>
                  </>
                )}

                <div className="grid grid-cols-3 gap-1 bg-white/80 p-0.5 rounded-lg border border-sky-200/70">
                  {(['Easy', 'Medium', 'Detailed'] as Complexity[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      title={`${level} outline thickness`}
                      onClick={() => setComplexity(level)}
                      className={`py-0.5 text-[10px] font-bold rounded-md cursor-pointer ${
                        complexity === level
                          ? 'bg-purple-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. Colour Palette (12 Basic + Custom Colours + Add Colour) */}
            <div className="space-y-1.5 pt-1 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700">
                  Colours ({BASIC_12_COLORS.length + customColors.length}/32)
                </span>
                <button
                  type="button"
                  onClick={() => setPickerOpen((prev) => !prev)}
                  title="Add custom colour"
                  className="inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px] font-bold text-purple-900 bg-purple-100 hover:bg-purple-200 rounded-full cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Colour</span>
                </button>
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {BASIC_12_COLORS.map((swatch) => {
                  const isSelected =
                    activeColor.toUpperCase() === swatch.hex.toUpperCase() &&
                    activeTool !== 'eraser';
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.name}
                      onClick={() => {
                        setActiveColor(swatch.hex);
                        if (activeTool === 'eraser') setActiveTool('crayon');
                      }}
                      aria-label={`Select ${swatch.name}`}
                      className={`w-7 h-7 mx-auto rounded-full border-2 transition-transform cursor-pointer ${
                        isSelected
                          ? 'border-purple-700 scale-110 ring-2 ring-amber-300 shadow-xs'
                          : swatch.hex === '#FFFFFF'
                          ? 'border-slate-300 hover:scale-105'
                          : 'border-white shadow-xs hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
              </div>

              {customColors.length > 0 && (
                <div className="pt-1 border-t border-slate-100 space-y-1">
                  <button
                    type="button"
                    onClick={() => setCustomPaletteOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between text-[11px] font-bold text-slate-600 hover:text-purple-800 cursor-pointer"
                  >
                    <span>
                      Custom Colours ({customColors.length}/{MAX_CUSTOM_COLORS})
                    </span>
                    {customPaletteOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {customPaletteOpen && (
                    <div className="grid grid-cols-6 gap-1.5">
                      {customColors.map((hex) => {
                        const isSelected =
                          activeColor.toUpperCase() === hex.toUpperCase() &&
                          activeTool !== 'eraser';
                        return (
                          <div key={hex} className="relative mx-auto">
                            <button
                              type="button"
                              title={`Custom ${hex}`}
                              onClick={() => {
                                setActiveColor(hex);
                                if (activeTool === 'eraser') setActiveTool('crayon');
                              }}
                              aria-label={`Select custom colour ${hex}`}
                              className={`w-6 h-6 rounded-lg border-2 cursor-pointer ${
                                isSelected
                                  ? 'border-purple-700 scale-110 ring-2 ring-amber-300'
                                  : 'border-slate-300'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomColor(hex)}
                              aria-label={`Remove custom colour ${hex}`}
                              className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {pickerOpen && (
                <div className="rounded-xl bg-purple-50 border border-purple-200 p-2 flex items-center gap-2">
                  <input
                    type="color"
                    value={pickerHex}
                    onChange={(e) => setPickerHex(e.target.value)}
                    aria-label="Choose custom colour"
                    className="w-8 h-7 rounded-md border border-purple-300 bg-white cursor-pointer"
                  />
                  <span className="text-[11px] font-mono font-bold text-slate-700">
                    {pickerHex.toUpperCase()}
                  </span>
                  <button
                    type="button"
                    onClick={handleAddCustomColor}
                    className="ml-auto px-2.5 py-1 text-[11px] font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-full cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 3. Editing Controls + 4. Artwork Actions */}
          <div className="space-y-2 pt-1.5 border-t border-slate-100">
            <div className="space-y-1">
              <span className="block text-[11px] font-bold text-slate-700">Editing Controls</span>
              <div className="grid grid-cols-3 gap-1">
                {editingControls.map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    title={btn.tip}
                    onClick={btn.onClick}
                    disabled={btn.disabled}
                    className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl border text-[10px] font-bold transition-colors cursor-pointer ${
                      btn.disabled
                        ? 'opacity-40 bg-slate-50 border-slate-200 cursor-not-allowed'
                        : 'bg-white border-slate-200 hover:bg-sky-50 hover:border-sky-300 text-slate-800'
                    }`}
                  >
                    <PikkoIcon name={btn.icon} className="w-4 h-4" />
                    <span className="leading-none">{btn.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-[11px] font-bold text-slate-700">Artwork Actions</span>
              <div className="grid grid-cols-2 gap-1">
                {artworkActions.map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    title={btn.tip}
                    onClick={btn.onClick}
                    disabled={btn.disabled}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
                      btn.disabled
                        ? 'opacity-40 bg-slate-50 border-slate-200 cursor-not-allowed'
                        : btn.label === 'Print to Products'
                        ? 'bg-amber-50 border-amber-300 hover:bg-amber-100 text-amber-950'
                        : 'bg-white border-slate-200 hover:bg-sky-50 hover:border-sky-300 text-slate-800'
                    }`}
                  >
                    <PikkoIcon name={btn.icon} className="w-4 h-4" />
                    <span className="truncate">{btn.shortLabel}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Maximised Proportional Colouring Canvas Stage */}
        <div className="flex-1 min-w-0 min-h-0 bg-white rounded-xl sm:rounded-2xl border-2 border-sky-200 p-1.5 sm:p-2.5 flex flex-col gap-1 shadow-2xs print:border-0 print:p-0 print:shadow-none">
          <div className="shrink-0 flex items-center justify-between gap-2 pb-1 border-b border-slate-100 text-[11px] print:hidden">
            <span className="font-bold text-slate-800 truncate">
              {activeTool === 'paintBucket'
                ? 'Click any shape to fill it with colour'
                : activeTool === 'eraser'
                ? 'Press & drag to erase colour (black outlines stay safe)'
                : 'Press & drag smoothly to colour!'}
            </span>
            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap truncate max-w-[45%]">
              {activeIllustration.imageName} · {activeIllustration.subcategory}
            </span>
          </div>

          <div
            ref={canvasStageRef}
            className="flex-1 min-h-0 w-full flex items-center justify-center bg-slate-50/40 rounded-xl overflow-hidden relative print:flex-col print:items-stretch print:justify-start print:bg-white print:overflow-visible"
          >
            {toolMessage && (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 max-w-[92%] rounded-full bg-amber-50/95 border border-amber-300 px-3 py-1 flex items-center gap-2 text-xs font-bold text-slate-900 shadow-sm print:hidden">
                <div className="w-5 h-5 rounded-md bg-white border border-amber-200 p-0.5 shrink-0 overflow-hidden">
                  <PikkoOfficialMascot className="w-full h-full" />
                </div>
                <span className="truncate">{toolMessage}</span>
                <button
                  type="button"
                  onClick={() => setToolMessage(null)}
                  aria-label="Dismiss notice"
                  className="text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div
              style={
                canvasBoxSize
                  ? { width: `${canvasBoxSize.width}px`, height: `${canvasBoxSize.height}px` }
                  : undefined
              }
              className={
                canvasBoxSize
                  ? 'shrink-0 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print:!w-full print:!h-auto print:aspect-[16/10] print:border-0 print:shadow-none'
                  : 'w-full h-full max-w-full max-h-full aspect-[16/10] bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print:!w-full print:!h-auto print:border-0 print:shadow-none'
              }
            >
              <ArtworkSvgRenderer
                svgRef={svgRef}
                illustration={activeIllustration}
                actions={visibleActions}
                outlineWidth={outlineWidth}
                instancePrefix="live-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishActiveStroke}
                onPointerCancel={finishActiveStroke}
                style={{ cursor: TOOL_CURSORS[activeTool], touchAction: 'none' }}
                className="w-full h-full select-none block"
                ariaLabel={`Colouring canvas: ${activeIllustration.imageName}`}
              />
            </div>

            {showFreeWatermark && (
              <PikkoPrintWatermark compact className="hidden print:flex mt-4 px-2" />
            )}
          </div>

          <div className="shrink-0 hidden sm:flex items-center justify-between gap-2 text-[11px] text-slate-500 pt-0.5 print:hidden">
            <span className="truncate">{activeIllustration.actionDescription}</span>
            <span className="whitespace-nowrap">Mouse · Touch · Tablet ready</span>
          </div>
        </div>
      </div>

      {/* Print Preview Modal (Shows Free Account PIKKO Watermark & Prints Cleanly) */}
      {printPreviewOpen && (
        <div
          className="fixed inset-0 z-50 bg-indigo-950/35 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-preview-title"
        >
          <div className="bg-white rounded-3xl border-2 border-sky-300 max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-bold text-purple-700 inline-flex items-center gap-1.5">
                  <Printer className="w-4 h-4" />
                  <span>Print Preview</span>
                </p>
                <h3 id="print-preview-title" className="font-display text-2xl font-bold text-slate-900">
                  {activeIllustration.imageName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPrintPreviewOpen(false)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                aria-label="Close Print Preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white rounded-2xl border-2 border-slate-200 p-4 space-y-2 shadow-inner">
              <div className="aspect-[16/10] w-full bg-white overflow-hidden">
                <ArtworkSvgRenderer
                  illustration={activeIllustration}
                  actions={visibleActions}
                  outlineWidth={outlineWidth}
                  instancePrefix="print-preview-modal"
                  className="w-full h-full block"
                />
              </div>
              {showFreeWatermark && <PikkoPrintWatermark compact />}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-600">
                {showFreeWatermark
                  ? 'Free Edition prints include a discreet PIKKO footer watermark outside the colouring area.'
                  : 'Print-ready page prepared without watermarks.'}
              </p>
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={() => setPrintPreviewOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Page</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Erase All Confirmation Dialog */}
      {eraseConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-sky-900/25 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="erase-confirm-title"
        >
          <div className="bg-white rounded-3xl border-2 border-amber-300 max-w-sm w-full p-6 space-y-4 shadow-2xl text-center">
            <div className="w-18 h-18 rounded-2xl bg-white border-2 border-amber-300 p-1 mx-auto overflow-hidden flex items-center justify-center">
              <PikkoOfficialMascot className="w-full h-full" />
            </div>
            <h3 id="erase-confirm-title" className="font-display text-xl font-bold text-slate-900">
              Start again? Your colours will be cleared.
            </h3>
            <p className="text-xs text-slate-600">
              Your blank {activeIllustration.imageName} picture stays right here!
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setEraseConfirmOpen(false)}
                className="px-5 py-2.5 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-full cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmEraseAll}
                className="px-5 py-2.5 text-xs font-bold text-white bg-rose-500 hover:bg-rose-600 rounded-full cursor-pointer"
              >
                Start Again
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
