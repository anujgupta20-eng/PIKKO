import React from 'react';
import { Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMusicPlayer } from '../context/MusicPlayerContext';

interface BackgroundMusicPlayerProps {
  compact?: boolean;
  className?: string;
}

/**
 * Compact, child-friendly background music player rendered strictly inside authenticated
 * PIKKO workspaces (Dashboard, Studio Workspace Header, Account Settings).
 * Never appears on public pages or Pico Play.
 */
export const BackgroundMusicPlayer: React.FC<BackgroundMusicPlayerProps> = ({
  compact = false,
  className = '',
}) => {
  const { parent } = useAuth();
  const { isPlaying, isPaused, isMuted, currentTrack, play, pause, toggleMute } = useMusicPlayer();

  if (!parent) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Background music player"
      data-testid="authenticated-music-player"
      className={`inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50/90 shadow-2xs ${
        compact ? 'px-1.5 py-0.5' : 'px-2 py-1'
      } ${className}`}
    >
      <span
        className="hidden xl:inline-flex items-center gap-1 px-1.5 text-[11px] font-bold text-purple-900 max-w-[140px] truncate"
        title={`Current instrumental: ${currentTrack.title}`}
      >
        <Music className={`w-3.5 h-3.5 shrink-0 ${isPlaying && !isMuted ? 'text-purple-600' : 'text-purple-400'}`} />
        <span className="truncate">{currentTrack.title}</span>
      </span>

      <button
        type="button"
        onClick={play}
        aria-label="Play background music"
        aria-pressed={isPlaying}
        title={isPlaying ? `Playing: ${currentTrack.title}` : `Play background music (${currentTrack.title})`}
        className={`inline-flex items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-purple-600 ${
          compact ? 'w-7 h-7' : 'w-8 h-8'
        } ${
          isPlaying
            ? 'bg-emerald-500 text-white shadow-2xs'
            : 'bg-white text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
        }`}
      >
        <Play className="w-3.5 h-3.5 fill-current" />
      </button>

      <button
        type="button"
        onClick={pause}
        aria-label="Pause background music"
        aria-pressed={!isPlaying && isPaused}
        title="Pause background music (keeps current track & spot)"
        className={`inline-flex items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-purple-600 ${
          compact ? 'w-7 h-7' : 'w-8 h-8'
        } ${
          !isPlaying && isPaused
            ? 'bg-amber-400 text-slate-950 shadow-2xs'
            : 'bg-white text-amber-800 hover:bg-amber-100 border border-amber-200'
        }`}
      >
        <Pause className="w-3.5 h-3.5 fill-current" />
      </button>

      <button
        type="button"
        onClick={toggleMute}
        aria-label={isMuted ? 'Unmute background music' : 'Mute background music'}
        aria-pressed={isMuted}
        title={isMuted ? 'Unmute background music' : 'Mute background music (without stopping)'}
        className={`inline-flex items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-purple-600 ${
          compact ? 'w-7 h-7' : 'w-8 h-8'
        } ${
          isMuted
            ? 'bg-rose-500 text-white shadow-2xs'
            : 'bg-white text-sky-800 hover:bg-sky-100 border border-sky-200'
        }`}
      >
        {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
};
