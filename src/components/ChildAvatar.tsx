import React from 'react';
import { PikkoOfficialMascot } from './PikkoBrandAssets';

interface ChildAvatarProps {
  avatarUrl?: string | null;
  childName?: string;
  sizeClass?: string;
  roundedClass?: string;
  borderClass?: string;
  className?: string;
}

/**
 * Displays the authenticated child's saved profile picture (fetched privately via Bearer token)
 * with aspect-ratio-preserving `object-cover`, falling back cleanly to the official PIKKO mascot
 * whenever no custom photo has been uploaded.
 */
export const ChildAvatar: React.FC<ChildAvatarProps> = ({
  avatarUrl,
  childName = 'Child',
  sizeClass = 'w-10 h-10',
  roundedClass = 'rounded-full',
  borderClass = 'border-2 border-sky-300',
  className = '',
}) => {
  if (avatarUrl) {
    return (
      <div
        className={`aspect-square shrink-0 overflow-hidden bg-white ${sizeClass} ${roundedClass} ${borderClass} ${className}`}
      >
        <img
          src={avatarUrl}
          alt={`${childName}'s profile`}
          className="w-full h-full object-cover select-none"
        />
      </div>
    );
  }

  return (
    <div
      className={`aspect-square shrink-0 overflow-hidden bg-white border-2 border-amber-300 p-0.5 flex items-center justify-center ${sizeClass} ${roundedClass} ${className}`}
    >
      <PikkoOfficialMascot
        className="w-full h-full"
        alt={`${childName} — PIKKO mascot avatar`}
      />
    </div>
  );
};
