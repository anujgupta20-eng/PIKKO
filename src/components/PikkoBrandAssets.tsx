import React, { useState } from 'react';

interface BrandAssetProps {
  className?: string;
  alt?: string;
}

/**
 * Official Uploaded PIKKO Logo 3 (/assets/aistudio/Pikko_Logo_3_e144d991.png)
 * Includes the embedded "Little hands. BIG imagination!" tagline.
 */
export const PikkoOfficialLogo: React.FC<BrandAssetProps> = ({
  className = 'h-16 w-auto',
  alt = 'PIKKO — Little hands. BIG imagination! official logo',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className="font-display font-bold text-2xl tracking-tight text-purple-700 inline-block">
        PIKKO
      </span>
    );
  }

  return (
    <img
      src="/assets/aistudio/Pikko_Logo_3_e144d991.png"
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-contain select-none ${className}`}
    />
  );
};

/**
 * Official Uploaded PIKKO Mascot Character (/assets/aistudio/Pikko_ed861a6a.jpg)
 * Used across playground, book creator, pricing, marketplace, success & empty states.
 */
export const PikkoOfficialMascot: React.FC<BrandAssetProps> = ({
  className = 'w-24 h-24',
  alt = 'PIKKO pencil mascot with pink eraser cap, lavender band, blue eyes, white gloves, and pink sneakers',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center font-display font-bold text-amber-900 text-xs p-2 ${className}`}
      >
        PIKKO
      </div>
    );
  }

  return (
    <img
      src="/assets/aistudio/Pikko_ed861a6a.jpg"
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-contain select-none ${className}`}
    />
  );
};
