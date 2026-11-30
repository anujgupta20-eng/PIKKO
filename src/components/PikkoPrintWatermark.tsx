import React from 'react';
import { PikkoOfficialLogo } from './PikkoBrandAssets';

interface PikkoPrintWatermarkProps {
  pageNumber?: number;
  totalPages?: number;
  compact?: boolean;
  className?: string;
}

/**
 * Discreet bottom-footer watermark printed on every page created by Free accounts
 * (both inside on-screen Print Preview and inside actual browser print output).
 * Rendered outside the drawing SVG/canvas bounds so it never obscures artwork.
 */
export const PikkoPrintWatermark: React.FC<PikkoPrintWatermarkProps> = ({
  pageNumber,
  totalPages,
  compact = false,
  className = '',
}) => {
  return (
    <div
      data-testid="pikko-print-watermark"
      className={`w-full border-t border-slate-200 bg-white flex items-center justify-between gap-3 select-none ${
        compact ? 'pt-2 mt-2 text-[10px]' : 'pt-2.5 mt-3 text-[11px]'
      } text-slate-600 ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <PikkoOfficialLogo
          className={compact ? 'h-5 w-auto opacity-85' : 'h-6 w-auto opacity-85'}
          alt="PIKKO"
        />
        <span className="font-semibold text-slate-700 tracking-wide truncate">
          Printed with PIKKO &middot; Free Edition
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0 font-semibold text-slate-500">
        {typeof pageNumber === 'number' && typeof totalPages === 'number' && (
          <span>
            Page {pageNumber} of {totalPages}
          </span>
        )}
        <span className="text-slate-400">coloring.pikko@gmail.com</span>
      </div>
    </div>
  );
};
