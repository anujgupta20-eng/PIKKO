import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createMusicStateController,
  MusicControllerSnapshot,
  PIKKO_MUSIC_LIBRARY,
  PikkoMusicTrack,
  PikkoWebAudioEngine,
} from '../audio/pikkoMusicLibrary';
import { useAuth } from './AuthContext';

interface MusicPlayerContextValue {
  isAuthenticated: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  isMuted: boolean;
  currentTrack: PikkoMusicTrack;
  play: () => void;
  pause: () => void;
  toggleMute: () => void;
  nextTrack: () => void;
}

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

export const MusicPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { parent, activeChild, updateChildMusicPreferences } = useAuth();
  const isAuthenticated = Boolean(parent && activeChild);

  const controllerRef = useRef(createMusicStateController(PIKKO_MUSIC_LIBRARY.length));
  const engineRef = useRef<PikkoWebAudioEngine | null>(null);
  const activeSessionKeyRef = useRef<string | null>(null);

  const [snapshot, setSnapshot] = useState<MusicControllerSnapshot>(() =>
    controllerRef.current.getState()
  );

  // Lazily prepare single engine instance bound to state controller callbacks
  const getOrCreateEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new PikkoWebAudioEngine({
        onTrackChange: () => {
          const next = controllerRef.current.advanceTrack();
          setSnapshot(next);
        },
        onPositionUpdate: (stepIndex, repeatCount) => {
          controllerRef.current.setStepPosition(stepIndex, repeatCount);
        },
      });
    }
    return engineRef.current;
  }, []);

  // Sync session lifecycle: clean up completely on sign-out, NEVER auto-start on login
  useEffect(() => {
    if (!parent || !activeChild) {
      activeSessionKeyRef.current = null;
      engineRef.current?.stopAndCleanup();
      engineRef.current = null;
      setSnapshot(controllerRef.current.cleanupOnSignOut());
      return;
    }

    const sessionKey = `${parent.id}:${activeChild.id}`;
    if (activeSessionKeyRef.current !== sessionKey) {
      const previousKey = activeSessionKeyRef.current;
      activeSessionKeyRef.current = sessionKey;

      // If parent switched child profile mid-session, silence old playback cleanly and load new child's mute pref without auto-starting
      if (previousKey !== null) {
        engineRef.current?.pause();
      }

      const next = controllerRef.current.initForSession(activeChild.musicPreferences, false);
      setSnapshot(next);
    }
  }, [parent, activeChild]);

  // Complete teardown on unmount
  useEffect(() => {
    return () => {
      engineRef.current?.stopAndCleanup();
      engineRef.current = null;
    };
  }, []);

  const persistMusicPreferences = useCallback(
    (patch: { muted?: boolean; paused?: boolean }) => {
      if (!parent || !activeChild) return;
      updateChildMusicPreferences({ childId: activeChild.id, ...patch }).catch(() => {
        // Non-blocking preference sync
      });
    },
    [parent, activeChild, updateChildMusicPreferences]
  );

  const play = useCallback(() => {
    if (!parent || !activeChild) return;
    const next = controllerRef.current.play();
    setSnapshot(next);

    const engine = getOrCreateEngine();
    engine.startOrResume({
      trackIndex: next.currentTrackIndex,
      stepIndex: next.currentStepIndex,
      repeatCount: next.currentRepeatCount,
      recentHistory: next.recentHistory,
      muted: next.isMuted,
    });

    persistMusicPreferences({ paused: false, muted: next.isMuted });
  }, [parent, activeChild, getOrCreateEngine, persistMusicPreferences]);

  const pause = useCallback(() => {
    if (!parent || !activeChild) return;
    engineRef.current?.pause();
    const next = controllerRef.current.pause();
    setSnapshot(next);
    persistMusicPreferences({ paused: true });
  }, [parent, activeChild, persistMusicPreferences]);

  const toggleMute = useCallback(() => {
    if (!parent || !activeChild) return;
    const next = controllerRef.current.toggleMute();
    setSnapshot(next);
    engineRef.current?.setMuted(next.isMuted);
    persistMusicPreferences({ muted: next.isMuted });
  }, [parent, activeChild, persistMusicPreferences]);

  const nextTrack = useCallback(() => {
    if (!parent || !activeChild) return;
    const wasPlaying = controllerRef.current.getState().isPlaying;
    const next = controllerRef.current.advanceTrack();
    setSnapshot(next);
    if (wasPlaying) {
      const engine = getOrCreateEngine();
      engine.startOrResume({
        trackIndex: next.currentTrackIndex,
        stepIndex: 0,
        repeatCount: 0,
        recentHistory: next.recentHistory,
        muted: next.isMuted,
      });
    }
  }, [parent, activeChild, getOrCreateEngine]);

  const currentTrack = useMemo(
    () => PIKKO_MUSIC_LIBRARY[snapshot.currentTrackIndex] || PIKKO_MUSIC_LIBRARY[0],
    [snapshot.currentTrackIndex]
  );

  const value: MusicPlayerContextValue = {
    isAuthenticated,
    isPlaying: isAuthenticated && snapshot.isPlaying,
    isPaused: !isAuthenticated || snapshot.isPaused,
    isMuted: snapshot.isMuted,
    currentTrack,
    play,
    pause,
    toggleMute,
    nextTrack,
  };

  return <MusicPlayerContext.Provider value={value}>{children}</MusicPlayerContext.Provider>;
};

export function useMusicPlayer(): MusicPlayerContextValue {
  const ctx = useContext(MusicPlayerContext);
  if (!ctx) {
    throw new Error('useMusicPlayer must be used inside MusicPlayerProvider');
  }
  return ctx;
}
