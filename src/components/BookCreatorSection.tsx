import React, { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  BOOK_CATEGORY_DEFINITIONS,
  BookCategoryId,
  buildBookPages,
  GeneratedBookPage,
  regenerateSinglePageInCategory,
} from '../data/bookLibrary';
import { PikkoOfficialMascot } from './PikkoBrandAssets';
import { PikkoMascotSvg } from './PikkoMascotSvg';
import { PikkoPrintWatermark } from './PikkoPrintWatermark';
import { BookPageIllustrationSvg } from './BookPageIllustrationSvg';
import { PikkoIcon } from './icons/PikkoIcon';

const MIXABLE_CATEGORIES = BOOK_CATEGORY_DEFINITIONS.filter(
  (c): c is typeof c & { id: Exclude<BookCategoryId, 'mixed'> } => c.id !== 'mixed'
);

export const BookCreatorSection: React.FC = () => {
  const { parent, consumeAiBookCredit } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<BookCategoryId>('alphabets');
  const [mixedCategories, setMixedCategories] = useState<Exclude<BookCategoryId, 'mixed'>[]>([
    'dinosaurs',
    'space',
  ]);
  const [pageCount, setPageCount] = useState<number>(12);
  const [complexity, setComplexity] = useState<'Easy' | 'Medium' | 'Detailed'>('Easy');
  const [pages, setPages] = useState<GeneratedBookPage[]>(() =>
    buildBookPages('alphabets', 12, ['dinosaurs', 'space'])
  );
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [previewMode, setPreviewMode] = useState<boolean>(false);
  const [aiBusy, setAiBusy] = useState<boolean>(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const isCreativePlus = parent?.subscriptionPlan === 'creative-plus';
  const showFreeWatermark =
    parent?.entitlements?.watermarkOnPrint ?? (parent?.subscriptionPlan === 'free' || !parent);

  const selectedCategoryDef = useMemo(
    () =>
      BOOK_CATEGORY_DEFINITIONS.find((c) => c.id === selectedCategory) ||
      BOOK_CATEGORY_DEFINITIONS[0],
    [selectedCategory]
  );

  const activePage = pages[activePageIndex] || pages[0];

  const handleSelectCategory = (categoryId: BookCategoryId) => {
    setSelectedCategory(categoryId);
    const nextPages = buildBookPages(categoryId, pageCount, mixedCategories);
    setPages(nextPages);
    setActivePageIndex(0);
    setPreviewMode(false);
    const label =
      BOOK_CATEGORY_DEFINITIONS.find((c) => c.id === categoryId)?.label || categoryId;
    setFeedbackMessage(`Switched to ${label} Book — showing ${label.toLowerCase()} illustrations.`);
  };

  const handleToggleMixedCategory = (catId: Exclude<BookCategoryId, 'mixed'>) => {
    setMixedCategories((prev) => {
      const exists = prev.includes(catId);
      if (exists && prev.length === 1) {
        return prev; // Always keep at least 1 selected category in mixed mode
      }
      const nextMixed = exists ? prev.filter((id) => id !== catId) : [...prev, catId];
      if (selectedCategory === 'mixed') {
        const nextPages = buildBookPages('mixed', pageCount, nextMixed);
        setPages(nextPages);
        setActivePageIndex(0);
      }
      return nextMixed;
    });
  };

  const handlePageCountChange = (count: number) => {
    setPageCount(count);
    const nextPages = buildBookPages(selectedCategory, count, mixedCategories);
    setPages(nextPages);
    setActivePageIndex(0);
    setFeedbackMessage(
      `Updated ${selectedCategoryDef.label} book length to ${count} pages.`
    );
  };

  const handleGenerateBook = () => {
    const nextPages = buildBookPages(selectedCategory, pageCount, mixedCategories);
    setPages(nextPages);
    setActivePageIndex(0);
    setPreviewMode(false);
    setFeedbackMessage(
      `Generated ${pageCount}-page ${selectedCategoryDef.label} Colouring Book (${complexity} outlines)!`
    );
  };

  const handleRegenerateCurrentPage = () => {
    if (!activePage) return;
    if (activePage.approved) {
      setFeedbackMessage(
        `Page ${activePage.pageNumber} is approved & locked. Unapprove it first if you want to regenerate.`
      );
      return;
    }
    const updatedPage = regenerateSinglePageInCategory(
      activePage,
      selectedCategory,
      mixedCategories
    );
    setPages((prev) => prev.map((p, idx) => (idx === activePageIndex ? updatedPage : p)));
    setFeedbackMessage(
      `Regenerated Page ${activePage.pageNumber} within ${selectedCategoryDef.label}: "${updatedPage.template.title}". All other pages stayed unchanged.`
    );
  };

  const handleRestorePreviousPage = () => {
    if (!activePage?.previousTemplate) return;
    const restored: GeneratedBookPage = {
      pageNumber: activePage.pageNumber,
      template: activePage.previousTemplate,
      variantIndex: activePage.previousVariantIndex ?? 0,
      approved: false,
    };
    setPages((prev) => prev.map((p, idx) => (idx === activePageIndex ? restored : p)));
    setFeedbackMessage(
      `Restored Page ${activePage.pageNumber} back to "${restored.template.title}".`
    );
  };

  const handleToggleApprove = () => {
    if (!activePage) return;
    const nextApproved = !activePage.approved;
    setPages((prev) =>
      prev.map((p, idx) => (idx === activePageIndex ? { ...p, approved: nextApproved } : p))
    );
    setFeedbackMessage(
      nextApproved
        ? `Page ${activePage.pageNumber} approved! Locked pages stay safe when you regenerate other pages.`
        : `Page ${activePage.pageNumber} unlocked for editing or regeneration.`
    );
  };

  const handleAiVariationCurrentPage = async () => {
    if (!activePage || !isCreativePlus) return;
    if (activePage.approved) {
      setFeedbackMessage(
        `Page ${activePage.pageNumber} is approved & locked. Unapprove it first to run AI variation.`
      );
      return;
    }
    setAiBusy(true);
    try {
      const res = await consumeAiBookCredit();
      const varied = regenerateSinglePageInCategory(
        { ...activePage, variantIndex: res.variantSeed },
        selectedCategory,
        mixedCategories
      );
      setPages((prev) =>
        prev.map((p, idx) =>
          idx === activePageIndex ? { ...varied, variantIndex: res.variantSeed } : p
        )
      );
      setFeedbackMessage(
        `${res.message} Updated Page ${activePage.pageNumber} ("${varied.template.title}").`
      );
    } catch (err) {
      setFeedbackMessage(
        err instanceof Error ? err.message : 'Unable to generate AI book variation.'
      );
    } finally {
      setAiBusy(false);
    }
  };

  const approvedCount = pages.filter((p) => p.approved).length;

  return (
    <section
      id="books"
      className="py-14 sm:py-16 print:py-0 bg-gradient-to-br from-[#FFF9E8] via-[#FFFDF7] to-sky-50/70 print:bg-white border-b border-amber-200/80 print:border-0"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 print:hidden">
        {/* Header + PIKKO Classroom Mascot */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-sm font-bold text-amber-700 inline-flex items-center gap-2">
              <PikkoIcon name="bookCreator" className="w-6 h-6" />
              <span>Create Your Colouring Book</span>
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 text-balance">
              Build personalised, print-ready colouring books in minutes
            </h2>
            <p className="text-base text-slate-700 leading-relaxed">
              Every category builds pages strictly matching your chosen theme—preview each page, regenerate individual pages safely, and print at home.
            </p>
          </div>

          <div className="bg-white rounded-3xl border-2 border-amber-200 px-5 py-3.5 flex items-center gap-4 max-w-md shadow-xs">
            {parent ? (
              <div className="w-20 h-20 rounded-2xl bg-white border-2 border-amber-300 p-1 shrink-0 overflow-hidden flex items-center justify-center">
                <PikkoOfficialMascot className="w-full h-full" />
              </div>
            ) : (
              <PikkoMascotSvg pose="classroom" className="w-24 h-24 shrink-0" />
            )}
            <div>
              <p className="font-display text-sm font-bold text-slate-900">
                PIKKO&apos;s Book Studio
              </p>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Pick Alphabets, Numbers, Birds, Dinosaurs, Space, or combine your own favourites in Mixed Theme!
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Panel: Category & Book Settings */}
          <div className="lg:col-span-5 bg-white rounded-3xl border-2 border-amber-200 p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-bold text-slate-900 mb-2">
                  01. Select Book Category ({BOOK_CATEGORY_DEFINITIONS.length} themes)
                </label>
                <div className="flex flex-wrap gap-2">
                  {BOOK_CATEGORY_DEFINITIONS.map((cat) => {
                    const isSelected = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectCategory(cat.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-amber-300 text-slate-950 border-amber-500 shadow-xs'
                            : 'bg-amber-50/40 text-slate-800 border-amber-200 hover:bg-amber-100/70'
                        }`}
                      >
                        <PikkoIcon name={cat.icon} className="w-5 h-5" />
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-600 mt-2">{selectedCategoryDef.tagline}</p>
              </div>

              {selectedCategory === 'mixed' && (
                <div className="rounded-2xl bg-purple-50/80 border border-purple-200 p-3.5 space-y-2">
                  <p className="text-xs font-bold text-purple-900">
                    Pick categories to include in this Mixed Theme book:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {MIXABLE_CATEGORIES.map((cat) => {
                      const checked = mixedCategories.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleToggleMixedCategory(cat.id)}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-full border transition-colors cursor-pointer ${
                            checked
                              ? 'bg-purple-600 text-white border-purple-600'
                              : 'bg-white text-slate-700 border-purple-200 hover:border-purple-400'
                          }`}
                        >
                          {checked ? '✓ ' : ''}
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-slate-900 mb-2">
                  02. Book Page Count
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[6, 12, 24, 26].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => handlePageCountChange(count)}
                      className={`py-2.5 text-xs sm:text-sm font-bold rounded-xl border-2 transition-colors tabular-nums cursor-pointer ${
                        pageCount === count
                          ? 'bg-sky-500 text-white border-sky-600 shadow-xs'
                          : 'bg-white text-slate-700 border-sky-200 hover:border-sky-400'
                      }`}
                    >
                      {count} {count === 26 ? 'A–Z' : 'pgs'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-900 mb-2">
                  03. Illustration Complexity
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Easy', 'Medium', 'Detailed'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setComplexity(level)}
                      className={`py-2.5 text-sm font-bold rounded-xl border-2 transition-colors cursor-pointer ${
                        complexity === level
                          ? 'bg-purple-600 text-white border-purple-700'
                          : 'bg-white text-slate-700 border-purple-200 hover:border-purple-400'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-amber-100 space-y-3">
              <div className="text-xs text-slate-600 space-y-1">
                <p className="font-bold text-slate-800">Plan Availability</p>
                {parent ? (
                  parent.subscriptionPlan === 'creative-plus' ? (
                    <p className="text-purple-800 font-semibold">
                      Creative Plus Active · {parent.creditsRemaining}/{parent.creditsAllowance} AI credits remaining this month.
                    </p>
                  ) : parent.subscriptionPlan === 'basic' ? (
                    <p className="text-emerald-800 font-semibold">
                      PIKKO Basic Mode — Approved Templates Only (AI generation disabled).
                    </p>
                  ) : (
                    <p className="text-amber-800 font-semibold">
                      Free Edition Active — Printed pages include a discreet PIKKO footer watermark. Paid plans are Coming Soon.
                    </p>
                  )
                ) : (
                  <>
                    <p>Free Edition prints include a discreet PIKKO watermark on every page.</p>
                    <p>Paid family plans &amp; watermark-free printing — Coming Soon.</p>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={handleGenerateBook}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-slate-950 bg-amber-300 hover:bg-amber-400 rounded-full transition-colors shadow-xs cursor-pointer"
              >
                <PikkoIcon name="generateBook" className="w-6 h-6" />
                <span>Generate {selectedCategoryDef.label} Book ({pageCount} Pages)</span>
              </button>
            </div>
          </div>

          {/* Right Panel: Live Book Spread + Thumbnail Strip */}
          <div className="lg:col-span-7 bg-white rounded-3xl border-2 border-amber-200 p-6 flex flex-col justify-between space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 pb-4">
              <div className="flex items-center gap-3">
                <PikkoIcon name={selectedCategoryDef.icon} className="w-9 h-9 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-amber-700">
                    {selectedCategoryDef.label} Book · Page {activePage?.pageNumber} of {pages.length} · {complexity}
                  </p>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    {activePage?.template.title}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full tabular-nums">
                  {approvedCount}/{pages.length} Approved
                </span>
                {parent ? (
                  <div className="w-12 h-12 rounded-xl bg-white border-2 border-amber-300 p-0.5 shrink-0 hidden sm:flex items-center justify-center overflow-hidden">
                    <PikkoOfficialMascot className="w-full h-full" />
                  </div>
                ) : (
                  <PikkoMascotSvg pose="book" className="w-12 h-12 shrink-0 hidden sm:block" />
                )}
              </div>
            </div>

            {/* Active Page Preview */}
            {activePage && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center bg-[#FFFDF8] rounded-2xl border border-amber-200/80 p-5">
                <div
                  className={`${
                    previewMode ? 'md:col-span-12' : 'md:col-span-7'
                  } bg-white rounded-2xl border-2 border-dashed border-slate-300 p-5 flex flex-col items-center justify-center text-center space-y-2`}
                >
                  <div className="w-full flex items-baseline justify-between border-b border-slate-200 pb-2">
                    <span className="font-display text-3xl sm:text-4xl font-bold text-slate-900">
                      {activePage.template.headerBadge}
                    </span>
                    <span className="font-display text-lg sm:text-xl font-bold text-slate-800">
                      {activePage.template.title}
                    </span>
                  </div>

                  <BookPageIllustrationSvg
                    subjectKey={activePage.template.subjectKey}
                    title={activePage.template.title}
                    countNumber={activePage.template.countNumber}
                    complexity={complexity}
                    variantIndex={activePage.variantIndex}
                    className={previewMode ? 'w-72 h-56' : 'w-56 h-44'}
                  />

                  <span className="text-[11px] font-semibold text-slate-500">
                    Page {activePage.pageNumber} · Black &amp; White Printable Line Art ·{' '}
                    {activePage.approved ? 'Approved & Locked' : 'Ready to Colour'}
                  </span>
                  {showFreeWatermark && (
                    <PikkoPrintWatermark
                      pageNumber={activePage.pageNumber}
                      totalPages={pages.length}
                      compact
                    />
                  )}
                </div>

                {!previewMode && (
                  <div className="md:col-span-5 space-y-3.5">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-slate-500">Natural Colour Guide</p>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {activePage.template.guideText}
                      </p>
                    </div>
                    <div className="space-y-2">
                      {activePage.template.references.map((ref) => (
                        <div
                          key={ref.label}
                          className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-3 py-2"
                        >
                          <span
                            className="w-6 h-6 rounded-full border border-slate-300 shrink-0"
                            style={{ backgroundColor: ref.hex }}
                          />
                          <span className="text-xs font-bold text-slate-800">{ref.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Page Thumbnails Strip */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">
                Book Pages ({pages.length}) — click any page to preview or edit:
              </p>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-36 overflow-y-auto pr-1">
                {pages.map((page, idx) => {
                  const isCurrent = idx === activePageIndex;
                  return (
                    <button
                      key={`${page.pageNumber}-${page.template.templateId}`}
                      type="button"
                      onClick={() => setActivePageIndex(idx)}
                      className={`rounded-xl border-2 p-1.5 flex flex-col items-center text-center transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-sky-50 border-sky-500 shadow-xs'
                          : page.approved
                          ? 'bg-emerald-50/60 border-emerald-300 hover:border-emerald-400'
                          : 'bg-white border-slate-200 hover:border-amber-300'
                      }`}
                    >
                      <BookPageIllustrationSvg
                        subjectKey={page.template.subjectKey}
                        title={page.template.title}
                        countNumber={page.template.countNumber}
                        complexity="Easy"
                        variantIndex={page.variantIndex}
                        className="w-12 h-9"
                      />
                      <span className="text-[10px] font-bold text-slate-800 truncate w-full mt-0.5">
                        {page.pageNumber}. {page.template.headerBadge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewMode((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border rounded-full cursor-pointer transition-colors ${
                    previewMode
                      ? 'bg-sky-500 text-white border-sky-600'
                      : 'text-slate-800 bg-sky-50 hover:bg-sky-100 border-sky-200'
                  }`}
                >
                  <PikkoIcon name="preview" className="w-5 h-5" />
                  <span>{previewMode ? 'Exit Preview' : 'Preview'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRegenerateCurrentPage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-full cursor-pointer"
                >
                  <PikkoIcon name="regeneratePage" className="w-5 h-5" />
                  <span>Regenerate Page</span>
                </button>
                {isCreativePlus && parent && (
                  <button
                    type="button"
                    disabled={aiBusy || parent.creditsRemaining <= 0}
                    onClick={handleAiVariationCurrentPage}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-full cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{aiBusy ? 'Creating...' : 'AI Page Variation (1 Credit)'}</span>
                  </button>
                )}
                {activePage?.previousTemplate && (
                  <button
                    type="button"
                    onClick={handleRestorePreviousPage}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-full cursor-pointer"
                  >
                    <PikkoIcon name="undo" className="w-5 h-5" />
                    <span>Restore Previous</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleToggleApprove}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border rounded-full cursor-pointer transition-colors ${
                    activePage?.approved
                      ? 'bg-emerald-500 text-white border-emerald-600'
                      : 'text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                  }`}
                >
                  <PikkoIcon name="approve" className="w-5 h-5" />
                  <span>{activePage?.approved ? 'Approved' : 'Approve'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-800 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-full cursor-pointer"
              >
                <PikkoIcon name="print" className="w-5 h-5" />
                <span>Print Book</span>
              </button>
            </div>

            {feedbackMessage && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 flex items-center gap-3 text-xs font-semibold text-slate-800">
                {parent ? (
                  <div className="w-10 h-10 rounded-xl bg-white border border-amber-300 p-0.5 shrink-0 overflow-hidden">
                    <PikkoOfficialMascot className="w-full h-full" />
                  </div>
                ) : (
                  <PikkoMascotSvg pose="smiling" className="w-10 h-10 shrink-0" />
                )}
                <span>{feedbackMessage}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Multi-page Print Output: Renders EVERY page with discreet Free Edition PIKKO Watermark */}
      <div className="hidden print:block bg-white" data-testid="book-print-pages">
        {pages.map((page) => (
          <div
            key={`print-${page.pageNumber}-${page.template.templateId}`}
            className="pikko-print-page p-6 min-h-[255mm] flex flex-col justify-between bg-white"
          >
            <div className="w-full flex items-baseline justify-between border-b-2 border-slate-200 pb-3">
              <span className="font-display text-3xl font-bold text-slate-900">
                {page.template.headerBadge}
              </span>
              <span className="font-display text-xl font-bold text-slate-800">
                {page.template.title}
              </span>
            </div>

            <div className="flex-1 flex items-center justify-center py-4">
              <BookPageIllustrationSvg
                subjectKey={page.template.subjectKey}
                title={page.template.title}
                countNumber={page.template.countNumber}
                complexity={complexity}
                variantIndex={page.variantIndex}
                className="w-full max-w-[165mm] h-auto"
              />
            </div>

            <div>
              <p className="text-center text-[11px] font-semibold text-slate-500 mb-1">
                {selectedCategoryDef.label} Colouring Book · {complexity} Outlines
              </p>
              {showFreeWatermark && (
                <PikkoPrintWatermark pageNumber={page.pageNumber} totalPages={pages.length} />
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
