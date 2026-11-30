import React from 'react';
import { NAV_AND_TOOL_ICONS } from './NavAndToolIcons';
import { CATEGORY_AND_BOOK_ICONS } from './CategoryAndBookIcons';
import { MARKETPLACE_ICONS } from './MarketplaceIcons';

const ALL_ICONS = {
  ...NAV_AND_TOOL_ICONS,
  ...CATEGORY_AND_BOOK_ICONS,
  ...MARKETPLACE_ICONS,
} as const;

export type PikkoIconName = keyof typeof ALL_ICONS;

interface PikkoIconProps {
  name: PikkoIconName;
  className?: string;
  title?: string;
}

/**
 * Reusable PIKKO cartoon SVG icon component.
 * Belongs to the canonical PIKKO cartoon universe: thick indigo outlines, bright colours, and cheerful faces.
 */
export const PikkoIcon: React.FC<PikkoIconProps> = ({
  name,
  className = 'w-7 h-7',
  title,
}) => {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      {ALL_ICONS[name]}
    </svg>
  );
};
