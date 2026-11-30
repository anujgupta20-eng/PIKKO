import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  CATEGORY_LIST,
  getIllustrationsForCategory,
  IllustrationMetadata,
  PlaygroundCategoryId,
} from '../data/illustrationLibrary';
import { PikkoPage } from '../data/phase1Data';
import {
  ArtworkSvgRenderer,
  CanvasAction,
  CanvasPoint,
  svgElementToPngBlob,
} from './ArtworkSvgRenderer';
import { PaintSplashDoodle, PlayfulCrayonDoodle } from './PaintbookDecorations';
import { PikkoOfficialMascot } from './PikkoBrandAssets';
import { PikkoIcon, PikkoIconName } from './icons/PikkoIcon';
import { BASIC_12_COLORS } from './PlaygroundSection';

type ActiveTool = 'crayon' | 'paintbrush' | 'paintBucket' | 'eraser';

const CANVAS_ASPECT = 640 / 400;

const BRUSH_SIZES = [
  { label: 'Small', size: 10, dotClass: 'w-2 h-2' },
  { label: 'Medium', size: 20, dotClass: 'w-3 h-3' },
  { label: 'Large', size: 34, dotClass: 'w-4 h-4' },
];

const TOOL_CURSORS: Record<ActiveTool, string> = {
  crayon: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg transform='rotate(-35 16 16)'%3E%3Crect x='11' y='9' width='10' height='19' rx='2' fill='%23FF5A5F' stroke='%231E1B4B' stroke-width='2'/%3E%3Cpolygon points='11,9 16,2 21,9' fill='%23FF5A5F' stroke='%231E1B4B' stroke-width='2'/%3E%3Crect x='11' y='13' width='10' height='3' fill='%23FFFFFF'/%3E%3C/g%3E%3C/svg%3E") 3 27, crosshair`,
  paintbrush: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg transform='rotate(35 16 16)'%3E%3Crect x='13' y='13' width='6' height='16' rx='3' fill='%23F59E0B' stroke='%231E1B4B' stroke-width='2'/%3E%3Cpath d='M12 13 C12 7 16 3 18 4 C20 6 20 10 20 13 Z' fill='%233B82F6' stroke='%231E1B4B' stroke-width='2'/%3E%3C/g%3E%3C/svg%3E") 4 28, crosshair`,
  paintBucket: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M8 12 L22 12 L20 26 L10 26 Z' fill='%2338BDF8' stroke='%231E1B4B' stroke-width='2'/%3E%3Cpath d='M8 12 Q15 16 22 12' fill='none' stroke='%23F472B6' stroke-width='3'/%3E%3C/svg%3E") 6 24, pointer`,
  eraser: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg transform='rotate(-20 16 16)'%3E%3Crect x='7' y='9' width='18' height='14' rx='3' fill='%23F9A8D4' stroke='%231E1B4B' stroke-width='2'/%3E%3Crect x='7' y='17' width='18' height='6' rx='2' fill='%2393C5FD' stroke='%231E1B4B' stroke-width='2'/%3E%3C/g%3E%3C/svg%3E") 8 24, cell`,
};

interface PicoPlaySectionProps {
  onNavigate: (page: PikkoPage) => void;
}

export const PicoPlaySection: React.FC<PicoPlaySectionProps> = ({ onNavigate }) => {
  const { parent, activeChild } = useAuth();
  const childActivityLabel = activeChild?.childName
    ? `${activeChild.childName}'s Activity`
    : 'Child Activity';

  const [selectedCategoryId, setSelectedCategoryId] = useState<PlaygroundCategoryId>('dinosaurs');
  const [selectedSampleIndex, setSelectedSampleIndex] = useState<number>(0);

  const [activeColor, setActiveColor] = useState<string>('#EF4444');
  const [activeTool, setActiveTool] = useState<ActiveTool>('crayon');
  const [strokeSize, setStrokeSize] = useState<number>(20);
  const [stayInsideLines, setStayInsideLines] = useState<boolean>(true);
  const [notice, setNotice] = useState<string | null>(null);

  const [actions, setActions] = useState<CanvasAction[]>([]);
  const [actionCount, setActionCount] = useState<number>(0);
  const [activeStroke, setActiveStroke] = useState<Extract<
    CanvasAction,
    { type: 'stroke' }
  > | null>(null);

  // Keep per-sample demo colouring progress during the browser visit
  const sampleDraftsRef = useRef<Record<string, CanvasAction[]>>({});
  const svgRef = useRef<SVGSVGElement | null>(null);
  const hitCanvasRef = useRef<CanvasRenderingContext2D | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Predefined public sample images for the selected category (3–4 curated static samples)
  const categorySamples: IllustrationMetadata[] = useMemo(() => {
    return getIllustrationsForCategory(selectedCategoryId, 0, '5-6').slice(0, 4);
  }, [selectedCategoryId]);

  const activeIllustration: IllustrationMetadata = useMemo(() => {
    return categorySamples[selectedSampleIndex] || categorySamples[0];
  }, [categorySamples, selectedSampleIndex]);

  const visibleActions = useMemo(() => {
    const committed = actions.slice(0, actionCount);
    return activeStroke ? [...committed, activeStroke] : committed;
  }, [actions, actionCount, activeStroke]);

  const regionPaths = useMemo(() => {
    if (typeof Path2D === 'undefined' || !activeIllustration) return [];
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
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    const targetRegionId = hitTestRegion(pt.x, pt.y);
    setNotice(null);

    if (activeTool === 'paintBucket') {
      commitAction({
        id: `demo-fill-${Date.now()}-${Math.random()}`,
        type: 'fill',
        regionId: targetRegionId,
        color: activeColor,
      });
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveStroke({
      id: `demo-stroke-${Date.now()}-${Math.random()}`,
      type: 'stroke',
      tool: activeTool,
      regionId: stayInsideLines ? targetRegionId : '__all__',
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
      return { ...prev, points: [...prev.points, pt] };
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

  const saveDraftAndSwitch = (nextCategoryId: PlaygroundCategoryId, nextIndex: number) => {
    if (activeIllustration) {
      sampleDraftsRef.current[activeIllustration.imageId] = actions.slice(0, actionCount);
    }
    const targetList = getIllustrationsForCategory(nextCategoryId, 0, '5-6').slice(0, 4);
    const targetItem = targetList[nextIndex] || targetList[0];
    setSelectedCategoryId(nextCategoryId);
    setSelectedSampleIndex(nextIndex);
    const restored = targetItem ? sampleDraftsRef.current[targetItem.imageId] || [] : [];
    setActions(restored);
    setActionCount(restored.length);
    setActiveStroke(null);
  };

  const handleDownloadSamplePng = async () => {
    const svg = svgRef.current;
    if (!svg || !activeIllustration) return;
    const blob = await svgElementToPngBlob(svg);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pico-play-${activeIllustration.mainCategory}-${activeIllustration.imageId.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setNotice(`Downloaded "${activeIllustration.imageName}" sample PNG!`);
  };

  const toolButtons: { id: ActiveTool; label: string; icon: PikkoIconName }[] = [
    { id: 'crayon', label: 'Crayon', icon: 'crayon' },
    { id: 'paintbrush', label: 'Brush', icon: 'paintbrush' },
    { id: 'paintBucket', label: 'Bucket', icon: 'paintBucket' },
    { id: 'eraser', label: 'Eraser', icon: 'eraser' },
  ];

  return (
    <section
      id="pico-play"
      className="relative overflow-hidden py-8 sm:py-10 bg-gradient-to-br from-sky-100/75 via-[#FFFDF7] to-amber-100/60 pikko-paper-dots border-b-2 border-[#1E1B4B]/10"
    >
      <PaintSplashDoodle
        color="#38BDF8"
        className="hidden lg:block w-16 h-16 absolute top-8 right-10 opacity-80"
      />
      <div className="relative max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-10 space-y-6">
        {/* Public Sample Header Banner (No duplicate top auth buttons — Navbar already provides Sign In / Create Free Account) */}
        <div className="relative bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-5 sm:p-6 pikko-paintbook-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 border-2 border-[#1E1B4B]/20 p-1 shrink-0 overflow-hidden flex items-center justify-center">
              <PikkoOfficialMascot className="w-full h-full" />
            </div>
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-900 bg-purple-100 border border-[#1E1B4B]/15 px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Pico Play · Interactive Sample Playground</span>
              </p>
              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900">
                Try Colouring a Sample Picture Right Now
              </h1>
              <p className="text-xs sm:text-sm text-slate-700 max-w-2xl font-medium">
                Pick a theme, choose one of the sample sketches below, and test the Crayon, Brush, Magic Bucket, and Eraser tools right in your browser.
              </p>
            </div>
          </div>

          {parent ? (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="self-start lg:self-center inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold text-white bg-purple-700 hover:bg-purple-800 border-2 border-[#1E1B4B]/20 shadow-[0_3px_0_rgba(30,27,75,0.16)] shrink-0 cursor-pointer"
            >
              <span>Return to {childActivityLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <div className="hidden lg:flex items-center gap-2.5 bg-amber-100/90 border-2 border-[#1E1B4B]/15 rounded-2xl px-4 py-2.5 shrink-0">
              <PlayfulCrayonDoodle color="#FF5A5F" className="w-9 h-9" />
              <span className="text-xs font-bold text-slate-900 max-w-[160px] leading-snug">
                No sign-up needed to test any sample!
              </span>
            </div>
          )}
        </div>

        {/* Category Selector + Predefined Sample Images Strip */}
        <div className="bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-4 sm:p-5 space-y-4 pikko-paintbook-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              1. Pick a Sample Category
            </h2>
            <span className="text-xs font-bold text-slate-600">
              {CATEGORY_LIST.length} categories · {categorySamples.length} sample pictures shown
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {CATEGORY_LIST.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => saveDraftAndSwitch(cat.id, 0)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FF5A5F] text-white border-[#1E1B4B]/20 shadow-[0_2px_0_rgba(30,27,75,0.16)]'
                      : 'bg-sky-50 text-slate-800 border-[#1E1B4B]/12 hover:bg-amber-50 hover:border-[#1E1B4B]/25'
                  }`}
                >
                  <PikkoIcon name={cat.icon} className="w-4 h-4" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <p className="text-xs font-bold text-slate-700">
              2. Choose a Sample Picture in{' '}
              <span className="text-purple-800">
                {CATEGORY_LIST.find((c) => c.id === selectedCategoryId)?.label}
              </span>
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {categorySamples.map((sample, idx) => {
                const isSelected = idx === selectedSampleIndex;
                return (
                  <button
                    key={sample.imageId}
                    type="button"
                    onClick={() => saveDraftAndSwitch(selectedCategoryId, idx)}
                    className={`text-left rounded-2xl border-2 p-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-100/90 border-[#1E1B4B]/30 ring-2 ring-amber-300 shadow-[0_3px_0_rgba(30,27,75,0.12)]'
                        : 'bg-white border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    <div className="aspect-[16/10] w-full bg-white rounded-xl border border-slate-200 overflow-hidden mb-2">
                      <ArtworkSvgRenderer
                        illustration={sample}
                        actions={sampleDraftsRef.current[sample.imageId] || []}
                        instancePrefix={`pico-play-thumb-${sample.imageId}`}
                        className="w-full h-full pointer-events-none"
                      />
                    </div>
                    <p className="text-xs font-bold text-slate-900 truncate">{sample.imageName}</p>
                    <p className="text-[11px] text-slate-600 truncate">{sample.subcategory}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Interactive Sample Colouring Prototype Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Sample Toolbar */}
          <aside className="lg:col-span-4 xl:col-span-3 bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-4 space-y-4 pikko-paintbook-card">
            <div className="flex items-center justify-between border-b border-sky-100 pb-3">
              <div>
                <p className="text-xs font-bold text-purple-900">Sample Colouring Tools</p>
                <p className="text-[11px] font-semibold text-slate-600 truncate max-w-[180px]">
                  {activeIllustration?.imageName}
                </p>
              </div>
              <div
                className="w-7 h-7 rounded-full border-2 border-[#1E1B4B] ring-2 ring-amber-300 shrink-0"
                style={{ backgroundColor: activeColor }}
                title={`Active colour: ${activeColor}`}
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {toolButtons.map((tool) => {
                const isSelected = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setActiveTool(tool.id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border-2 text-[11px] font-bold cursor-pointer ${
                      isSelected
                        ? 'bg-amber-200 border-[#1E1B4B]/25 text-slate-950'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-sky-300'
                    }`}
                  >
                    <PikkoIcon name={tool.icon} className="w-5 h-5" />
                    <span>{tool.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTool !== 'paintBucket' && (
              <div className="bg-sky-50/85 rounded-2xl border-2 border-[#1E1B4B]/10 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Stroke Size</span>
                  <div className="flex items-center gap-1.5">
                    {BRUSH_SIZES.map((b) => (
                      <button
                        key={b.label}
                        type="button"
                        onClick={() => setStrokeSize(b.size)}
                        aria-label={`${b.label} size`}
                        className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center cursor-pointer ${
                          strokeSize === b.size
                            ? 'bg-white border-purple-700'
                            : 'bg-white/70 border-sky-200'
                        }`}
                      >
                        <span className={`${b.dotClass} rounded-full bg-purple-700 block`} />
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800 cursor-pointer pt-1.5 border-t border-sky-200/70">
                  <span>Stay inside shape lines</span>
                  <input
                    type="checkbox"
                    checked={stayInsideLines}
                    onChange={(e) => setStayInsideLines(e.target.checked)}
                    className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                  />
                </label>
              </div>
            )}

            <div className="space-y-2">
              <span className="block text-xs font-bold text-slate-800">Sample Palette</span>
              <div className="grid grid-cols-6 gap-2">
                {BASIC_12_COLORS.map((swatch) => {
                  const isSelected =
                    activeColor.toUpperCase() === swatch.hex.toUpperCase() &&
                    activeTool !== 'eraser';
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.name}
                      aria-label={`Select ${swatch.name}`}
                      onClick={() => {
                        setActiveColor(swatch.hex);
                        if (activeTool === 'eraser') setActiveTool('crayon');
                      }}
                      className={`w-8 h-8 mx-auto rounded-full border-2 cursor-pointer ${
                        isSelected
                          ? 'border-[#1E1B4B] scale-110 ring-2 ring-amber-300'
                          : swatch.hex === '#FFFFFF'
                          ? 'border-slate-300'
                          : 'border-white shadow-xs'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={actionCount === 0}
                onClick={() => actionCount > 0 && setActionCount((c) => c - 1)}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-sky-50 text-xs font-bold text-slate-800 disabled:opacity-40 cursor-pointer"
              >
                <PikkoIcon name="undo" className="w-4 h-4" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                disabled={actionCount >= actions.length}
                onClick={() => actionCount < actions.length && setActionCount((c) => c + 1)}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-sky-50 text-xs font-bold text-slate-800 disabled:opacity-40 cursor-pointer"
              >
                <PikkoIcon name="redo" className="w-4 h-4" />
                <span>Redo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActions([]);
                  setActionCount(0);
                  setActiveStroke(null);
                  setNotice('Cleared sample colours!');
                }}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border-2 border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-900 cursor-pointer"
              >
                <PikkoIcon name="clear" className="w-4 h-4" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSamplePng}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-sky-50 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <PikkoIcon name="download" className="w-4 h-4" />
                <span>PNG</span>
              </button>
            </div>
          </aside>

          {/* Interactive Sample Canvas */}
          <div className="lg:col-span-8 xl:col-span-9 bg-white rounded-3xl border-2 border-[#1E1B4B]/15 p-4 sm:p-5 space-y-3 pikko-paintbook-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs">
              <span className="font-bold text-slate-800">
                {activeTool === 'paintBucket'
                  ? 'Click any enclosed shape to fill it with colour'
                  : activeTool === 'eraser'
                  ? 'Drag to erase colour while keeping black outlines intact'
                  : 'Press and drag smoothly over the picture to colour'}
              </span>
              <span className="font-bold text-purple-800">
                Public Sample Mode · {activeIllustration?.categoryLabel}
              </span>
            </div>

            <div className="relative aspect-[16/10] w-full bg-white rounded-2xl border-2 border-slate-200 overflow-hidden">
              {notice && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 rounded-full bg-amber-100 border-2 border-[#1E1B4B]/20 px-3.5 py-1.5 flex items-center gap-2 text-xs font-bold text-slate-900 shadow-sm">
                  <span>{notice}</span>
                  <button
                    type="button"
                    onClick={() => setNotice(null)}
                    aria-label="Dismiss notice"
                    className="text-slate-600 hover:text-slate-950 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {activeIllustration && (
                <ArtworkSvgRenderer
                  svgRef={svgRef}
                  illustration={activeIllustration}
                  actions={visibleActions}
                  outlineWidth={5.5}
                  instancePrefix="pico-play-live"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishActiveStroke}
                  onPointerCancel={finishActiveStroke}
                  style={{ cursor: TOOL_CURSORS[activeTool], touchAction: 'none' }}
                  className="w-full h-full select-none block"
                  ariaLabel={`Pico Play sample canvas: ${activeIllustration.imageName}`}
                />
              )}
            </div>

            {/* Single Clean Bottom Conversion Callout */}
            <div className="rounded-2xl bg-gradient-to-r from-amber-100/80 via-sky-50 to-purple-100/75 border-2 border-[#1E1B4B]/15 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="font-display text-base sm:text-lg font-bold text-slate-900">
                  Save artwork &amp; unlock 5 fresh daily pictures?
                </p>
                <p className="text-xs sm:text-sm text-slate-700">
                  Create a Free family account to keep finished artwork in your child&apos;s private gallery.
                </p>
              </div>
              {parent ? (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold text-white bg-purple-700 hover:bg-purple-800 border-2 border-[#1E1B4B]/20 shadow-[0_3px_0_rgba(30,27,75,0.16)] shrink-0 cursor-pointer"
                >
                  Open {childActivityLabel} →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold text-white bg-[#FF5A5F] hover:bg-[#E0484D] border-2 border-[#1E1B4B]/20 shadow-[0_3px_0_rgba(30,27,75,0.16)] shrink-0 cursor-pointer"
                >
                  Create Free Account →
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
