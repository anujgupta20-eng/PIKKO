/**
 * PIKKO Original Background Music Library & Web Audio Synthesizer Engine.
 * Contains 14 vocal-free, child-friendly instrumental compositions with:
 *  - Original nursery-inspired & playful melodies (glockenspiel, xylophone, piano, ukulele, marimba, flute, music box)
 *  - Single-instance Web Audio API engine (prevents simultaneous overlapping audio)
 *  - Smooth fade-in / fade-out transitions
 *  - Exact pause/resume preserving track index & step position
 *  - Mute/unmute silencing audio cleanly without stopping playback progression
 *  - Auto-advance avoiding recently played tracks
 *  - Never auto-starts on login / session restore
 */

export type PikkoInstrumentVoice =
  | 'xylophone'
  | 'glockenspiel'
  | 'piano'
  | 'ukulele'
  | 'marimba'
  | 'flute'
  | 'musicbox';

export type PikkoMusicMood = 'playful' | 'gentle' | 'sunny' | 'dreamy';

export interface MusicStepNote {
  /** MIDI note number (e.g. 60 = C4) or null for musical rest */
  lead: number | null;
  /** Optional soft accompaniment MIDI note or null */
  harmony?: number | null;
  /** Relative step duration in sixteenth-note units (1–8) */
  steps?: number;
}

export interface PikkoMusicTrack {
  id: string;
  title: string;
  mood: PikkoMusicMood;
  leadVoice: PikkoInstrumentVoice;
  harmonyVoice: PikkoInstrumentVoice;
  bpm: number;
  /** Sequence of steps forming one full loopable chorus (~16-24 seconds each, repeated twice per track pass) */
  pattern: MusicStepNote[];
  repeatsPerPlay: number;
}

export interface ChildMusicPreferences {
  muted: boolean;
  paused: boolean;
}

export const PIKKO_MUSIC_LIBRARY: PikkoMusicTrack[] = [
  {
    id: 'sunny-xylophone-hop',
    title: 'Sunny Xylophone Hop',
    mood: 'sunny',
    leadVoice: 'xylophone',
    harmonyVoice: 'ukulele',
    bpm: 112,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 72, harmony: 48, steps: 2 },
      { lead: 76, harmony: null, steps: 2 },
      { lead: 79, harmony: 55, steps: 2 },
      { lead: 76, harmony: null, steps: 2 },
      { lead: 81, harmony: 53, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 76, harmony: 48, steps: 4 },
      { lead: 74, harmony: 50, steps: 2 },
      { lead: 77, harmony: null, steps: 2 },
      { lead: 76, harmony: 55, steps: 2 },
      { lead: 74, harmony: null, steps: 2 },
      { lead: 72, harmony: 48, steps: 4 },
      { lead: null, harmony: 55, steps: 4 },
    ],
  },
  {
    id: 'starlight-glockenspiel',
    title: 'Starlight Glockenspiel',
    mood: 'gentle',
    leadVoice: 'glockenspiel',
    harmonyVoice: 'piano',
    bpm: 96,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 77, harmony: 53, steps: 2 },
      { lead: 81, harmony: null, steps: 2 },
      { lead: 84, harmony: 57, steps: 4 },
      { lead: 82, harmony: 58, steps: 2 },
      { lead: 81, harmony: null, steps: 2 },
      { lead: 79, harmony: 55, steps: 4 },
      { lead: 77, harmony: 53, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 81, harmony: 57, steps: 2 },
      { lead: 76, harmony: null, steps: 2 },
      { lead: 77, harmony: 53, steps: 4 },
      { lead: null, harmony: 48, steps: 4 },
    ],
  },
  {
    id: 'ukulele-meadow-walk',
    title: 'Ukulele Meadow Walk',
    mood: 'sunny',
    leadVoice: 'ukulele',
    harmonyVoice: 'flute',
    bpm: 108,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 67, harmony: 55, steps: 2 },
      { lead: 71, harmony: null, steps: 2 },
      { lead: 74, harmony: 59, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 76, harmony: 60, steps: 2 },
      { lead: 74, harmony: null, steps: 2 },
      { lead: 71, harmony: 55, steps: 4 },
      { lead: 72, harmony: 57, steps: 2 },
      { lead: 74, harmony: null, steps: 2 },
      { lead: 71, harmony: 59, steps: 2 },
      { lead: 69, harmony: null, steps: 2 },
      { lead: 67, harmony: 55, steps: 4 },
      { lead: null, harmony: 50, steps: 4 },
    ],
  },
  {
    id: 'soft-piano-lullaby',
    title: 'Soft Piano Lullaby',
    mood: 'dreamy',
    leadVoice: 'piano',
    harmonyVoice: 'piano',
    bpm: 82,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 65, harmony: 48, steps: 4 },
      { lead: 69, harmony: 53, steps: 2 },
      { lead: 72, harmony: null, steps: 2 },
      { lead: 70, harmony: 50, steps: 4 },
      { lead: 69, harmony: 53, steps: 4 },
      { lead: 67, harmony: 48, steps: 2 },
      { lead: 69, harmony: null, steps: 2 },
      { lead: 70, harmony: 55, steps: 2 },
      { lead: 67, harmony: null, steps: 2 },
      { lead: 65, harmony: 53, steps: 6 },
      { lead: null, harmony: 48, steps: 2 },
    ],
  },
  {
    id: 'marimba-jungle-bounce',
    title: 'Marimba Jungle Bounce',
    mood: 'playful',
    leadVoice: 'marimba',
    harmonyVoice: 'xylophone',
    bpm: 118,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 72, harmony: 48, steps: 2 },
      { lead: 74, harmony: null, steps: 2 },
      { lead: 76, harmony: 52, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 76, harmony: 55, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 84, harmony: 48, steps: 4 },
      { lead: 81, harmony: 53, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 76, harmony: 55, steps: 2 },
      { lead: 74, harmony: null, steps: 2 },
      { lead: 72, harmony: 48, steps: 4 },
      { lead: null, harmony: 55, steps: 4 },
    ],
  },
  {
    id: 'rainbow-flute-waltz',
    title: 'Rainbow Flute Waltz',
    mood: 'gentle',
    leadVoice: 'flute',
    harmonyVoice: 'ukulele',
    bpm: 94,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 74, harmony: 50, steps: 2 },
      { lead: 78, harmony: null, steps: 2 },
      { lead: 81, harmony: 57, steps: 4 },
      { lead: 79, harmony: 55, steps: 2 },
      { lead: 78, harmony: null, steps: 2 },
      { lead: 76, harmony: 52, steps: 4 },
      { lead: 78, harmony: 57, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 81, harmony: 50, steps: 2 },
      { lead: 76, harmony: null, steps: 2 },
      { lead: 74, harmony: 50, steps: 4 },
      { lead: null, harmony: 57, steps: 4 },
    ],
  },
  {
    id: 'sleepy-cloud-music-box',
    title: 'Sleepy Cloud Music Box',
    mood: 'dreamy',
    leadVoice: 'musicbox',
    harmonyVoice: 'piano',
    bpm: 86,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 76, harmony: 57, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 84, harmony: 60, steps: 4 },
      { lead: 81, harmony: 57, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 76, harmony: 52, steps: 4 },
      { lead: 74, harmony: 50, steps: 2 },
      { lead: 76, harmony: null, steps: 2 },
      { lead: 79, harmony: 55, steps: 2 },
      { lead: 74, harmony: null, steps: 2 },
      { lead: 72, harmony: 48, steps: 6 },
      { lead: null, harmony: null, steps: 2 },
    ],
  },
  {
    id: 'happy-paintbox-march',
    title: 'Happy Paintbox March',
    mood: 'playful',
    leadVoice: 'xylophone',
    harmonyVoice: 'marimba',
    bpm: 116,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 79, harmony: 55, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 81, harmony: 57, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 83, harmony: 59, steps: 2 },
      { lead: 81, harmony: null, steps: 2 },
      { lead: 79, harmony: 55, steps: 4 },
      { lead: 76, harmony: 52, steps: 2 },
      { lead: 78, harmony: null, steps: 2 },
      { lead: 79, harmony: 55, steps: 2 },
      { lead: 74, harmony: null, steps: 2 },
      { lead: 79, harmony: 55, steps: 4 },
      { lead: null, harmony: 50, steps: 4 },
    ],
  },
  {
    id: 'ocean-bubble-marimba',
    title: 'Ocean Bubble Marimba',
    mood: 'gentle',
    leadVoice: 'marimba',
    harmonyVoice: 'glockenspiel',
    bpm: 102,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 74, harmony: 50, steps: 2 },
      { lead: 78, harmony: null, steps: 2 },
      { lead: 81, harmony: 57, steps: 2 },
      { lead: 86, harmony: null, steps: 2 },
      { lead: 83, harmony: 59, steps: 2 },
      { lead: 81, harmony: null, steps: 2 },
      { lead: 78, harmony: 57, steps: 4 },
      { lead: 76, harmony: 55, steps: 2 },
      { lead: 78, harmony: null, steps: 2 },
      { lead: 81, harmony: 50, steps: 2 },
      { lead: 76, harmony: null, steps: 2 },
      { lead: 74, harmony: 50, steps: 4 },
      { lead: null, harmony: 57, steps: 4 },
    ],
  },
  {
    id: 'paper-rocket-breeze',
    title: 'Paper Rocket Breeze',
    mood: 'sunny',
    leadVoice: 'flute',
    harmonyVoice: 'piano',
    bpm: 104,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 76, harmony: 52, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 83, harmony: 59, steps: 4 },
      { lead: 81, harmony: 57, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 76, harmony: 55, steps: 4 },
      { lead: 74, harmony: 50, steps: 2 },
      { lead: 76, harmony: null, steps: 2 },
      { lead: 79, harmony: 55, steps: 2 },
      { lead: 74, harmony: null, steps: 2 },
      { lead: 71, harmony: 55, steps: 4 },
      { lead: null, harmony: 48, steps: 4 },
    ],
  },
  {
    id: 'dinosaur-footstep-groove',
    title: 'Dinosaur Footstep Groove',
    mood: 'playful',
    leadVoice: 'xylophone',
    harmonyVoice: 'marimba',
    bpm: 108,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 72, harmony: 48, steps: 2 },
      { lead: null, harmony: 48, steps: 2 },
      { lead: 76, harmony: 52, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 84, harmony: 48, steps: 2 },
      { lead: 81, harmony: null, steps: 2 },
      { lead: 79, harmony: 55, steps: 4 },
      { lead: 77, harmony: 53, steps: 2 },
      { lead: 76, harmony: null, steps: 2 },
      { lead: 74, harmony: 50, steps: 2 },
      { lead: 72, harmony: null, steps: 2 },
      { lead: 72, harmony: 48, steps: 4 },
      { lead: null, harmony: 55, steps: 4 },
    ],
  },
  {
    id: 'garden-butterfly-duet',
    title: 'Garden Butterfly Duet',
    mood: 'sunny',
    leadVoice: 'ukulele',
    harmonyVoice: 'glockenspiel',
    bpm: 100,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 69, harmony: 53, steps: 2 },
      { lead: 72, harmony: null, steps: 2 },
      { lead: 77, harmony: 57, steps: 2 },
      { lead: 81, harmony: null, steps: 2 },
      { lead: 79, harmony: 55, steps: 2 },
      { lead: 77, harmony: null, steps: 2 },
      { lead: 74, harmony: 50, steps: 4 },
      { lead: 76, harmony: 48, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 77, harmony: 53, steps: 2 },
      { lead: 72, harmony: null, steps: 2 },
      { lead: 69, harmony: 53, steps: 4 },
      { lead: null, harmony: 60, steps: 4 },
    ],
  },
  {
    id: 'little-artists-waltz',
    title: "Little Artist's Waltz",
    mood: 'gentle',
    leadVoice: 'piano',
    harmonyVoice: 'flute',
    bpm: 90,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 72, harmony: 48, steps: 2 },
      { lead: 76, harmony: 52, steps: 2 },
      { lead: 79, harmony: 55, steps: 4 },
      { lead: 81, harmony: 53, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 76, harmony: 48, steps: 4 },
      { lead: 74, harmony: 50, steps: 2 },
      { lead: 77, harmony: 53, steps: 2 },
      { lead: 76, harmony: 55, steps: 2 },
      { lead: 74, harmony: null, steps: 2 },
      { lead: 72, harmony: 48, steps: 6 },
      { lead: null, harmony: null, steps: 2 },
    ],
  },
  {
    id: 'twinkle-dream-chimes',
    title: 'Twinkle Dream Chimes',
    mood: 'dreamy',
    leadVoice: 'musicbox',
    harmonyVoice: 'glockenspiel',
    bpm: 84,
    repeatsPerPlay: 2,
    pattern: [
      { lead: 79, harmony: 55, steps: 2 },
      { lead: 79, harmony: null, steps: 2 },
      { lead: 86, harmony: 62, steps: 2 },
      { lead: 86, harmony: null, steps: 2 },
      { lead: 88, harmony: 64, steps: 2 },
      { lead: 88, harmony: null, steps: 2 },
      { lead: 86, harmony: 62, steps: 4 },
      { lead: 84, harmony: 60, steps: 2 },
      { lead: 84, harmony: null, steps: 2 },
      { lead: 83, harmony: 59, steps: 2 },
      { lead: 83, harmony: null, steps: 2 },
      { lead: 81, harmony: 57, steps: 2 },
      { lead: 79, harmony: 55, steps: 4 },
      { lead: null, harmony: 55, steps: 2 },
    ],
  },
];

export function selectNextTrackIndex(
  currentIndex: number,
  recentHistory: number[],
  libraryLength: number = PIKKO_MUSIC_LIBRARY.length,
  rng: () => number = Math.random
): number {
  if (libraryLength <= 1) return 0;
  const recentSet = new Set(recentHistory);
  recentSet.add(currentIndex);

  let candidates: number[] = [];
  for (let i = 0; i < libraryLength; i++) {
    if (!recentSet.has(i)) candidates.push(i);
  }

  // If history covered almost all tracks, fall back to any track != currentIndex
  if (candidates.length === 0) {
    for (let i = 0; i < libraryLength; i++) {
      if (i !== currentIndex) candidates.push(i);
    }
  }

  const pick = Math.floor(Math.max(0, Math.min(0.999999, rng())) * candidates.length);
  return candidates[pick] ?? ((currentIndex + 1) % libraryLength);
}

export function advanceRecentTrackHistory(
  history: number[],
  trackIndex: number,
  maxHistory: number = 6
): number[] {
  const filtered = history.filter((i) => i !== trackIndex);
  return [...filtered, trackIndex].slice(-maxHistory);
}

export interface MusicControllerSnapshot {
  isPlaying: boolean;
  isPaused: boolean;
  isMuted: boolean;
  currentTrackIndex: number;
  currentStepIndex: number;
  currentRepeatCount: number;
  recentHistory: number[];
}

/**
 * Pure deterministic music playback state controller (shared across UI and automated unit tests).
 * Strictly enforces: NEVER auto-starts on init/login, retains track/position on pause,
 * preserves playing state on mute/unmute, and clears active playback on cleanup/logout.
 */
export function createMusicStateController(
  libraryLength: number = PIKKO_MUSIC_LIBRARY.length,
  rng: () => number = Math.random
) {
  let state: MusicControllerSnapshot = {
    isPlaying: false,
    isPaused: false,
    isMuted: false,
    currentTrackIndex: 0,
    currentStepIndex: 0,
    currentRepeatCount: 0,
    recentHistory: [0],
  };

  return {
    getState(): MusicControllerSnapshot {
      return { ...state, recentHistory: [...state.recentHistory] };
    },
    initForSession(prefs?: Partial<ChildMusicPreferences>, preserveActiveSession = false): MusicControllerSnapshot {
      if (preserveActiveSession && state.isPlaying) {
        // Navigating across pages while already playing continues uninterrupted
        return this.getState();
      }
      // Fresh login or session load: NEVER auto-start music playback even if previously playing
      state = {
        isPlaying: false,
        isPaused: Boolean(prefs?.paused ?? true),
        isMuted: Boolean(prefs?.muted),
        currentTrackIndex: state.currentTrackIndex < libraryLength ? state.currentTrackIndex : 0,
        currentStepIndex: 0,
        currentRepeatCount: 0,
        recentHistory: [0],
      };
      return this.getState();
    },
    play(): MusicControllerSnapshot {
      state = {
        ...state,
        isPlaying: true,
        isPaused: false,
      };
      return this.getState();
    },
    pause(): MusicControllerSnapshot {
      if (!state.isPlaying && !state.isPaused) {
        state = {
          ...state,
          isPlaying: false,
          isPaused: true,
        };
        return this.getState();
      }
      state = {
        ...state,
        isPlaying: false,
        isPaused: true,
      };
      return this.getState();
    },
    toggleMute(): MusicControllerSnapshot {
      // Muting/unmuting NEVER alters active playing/paused status or step position
      state = {
        ...state,
        isMuted: !state.isMuted,
      };
      return this.getState();
    },
    setStepPosition(stepIndex: number, repeatCount: number): void {
      state = {
        ...state,
        currentStepIndex: Math.max(0, stepIndex),
        currentRepeatCount: Math.max(0, repeatCount),
      };
    },
    advanceTrack(): MusicControllerSnapshot {
      const nextIdx = selectNextTrackIndex(
        state.currentTrackIndex,
        state.recentHistory,
        libraryLength,
        rng
      );
      state = {
        ...state,
        currentTrackIndex: nextIdx,
        currentStepIndex: 0,
        currentRepeatCount: 0,
        recentHistory: advanceRecentTrackHistory(state.recentHistory, nextIdx),
      };
      return this.getState();
    },
    cleanupOnSignOut(): MusicControllerSnapshot {
      state = {
        isPlaying: false,
        isPaused: true,
        isMuted: false,
        currentTrackIndex: 0,
        currentStepIndex: 0,
        currentRepeatCount: 0,
        recentHistory: [0],
      };
      return this.getState();
    },
  };
}

function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface ActiveAudioInstance {
  engineId: number;
  stopAndCleanup: () => void;
}

// Strict module-level singleton guard so multiple audio instances NEVER overlap
let globalActiveAudioInstance: ActiveAudioInstance | null = null;
let engineCounter = 0;

export class PikkoWebAudioEngine {
  private readonly engineId = ++engineCounter;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private trackGain: GainNode | null = null;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private currentTrackIndex = 0;
  private currentStepIndex = 0;
  private currentRepeatCount = 0;
  private recentHistory: number[] = [0];
  private isPlaying = false;
  private isMuted = false;
  private onTrackChange?: (trackIndex: number) => void;
  private onPositionUpdate?: (stepIndex: number, repeatCount: number) => void;

  constructor(callbacks?: {
    onTrackChange?: (trackIndex: number) => void;
    onPositionUpdate?: (stepIndex: number, repeatCount: number) => void;
  }) {
    this.onTrackChange = callbacks?.onTrackChange;
    this.onPositionUpdate = callbacks?.onPositionUpdate;
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-18, ctx.currentTime);
      compressor.knee.setValueAtTime(16, ctx.currentTime);
      compressor.ratio.setValueAtTime(3, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(this.isMuted ? 0 : 0.34, ctx.currentTime);

      const track = ctx.createGain();
      track.gain.setValueAtTime(0, ctx.currentTime);

      track.connect(compressor);
      compressor.connect(master);
      master.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.trackGain = track;
    }

    return this.ctx;
  }

  private scheduleTone(
    midi: number,
    voice: PikkoInstrumentVoice,
    startTime: number,
    durationSec: number,
    gainScale: number
  ): void {
    const ctx = this.ctx;
    const target = this.trackGain;
    if (!ctx || !target || ctx.state === 'closed') return;

    const freq = midiToFrequency(midi);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    let attack = 0.015;
    let releaseFactor = 0.92;
    let peak = 0.32 * gainScale;

    switch (voice) {
      case 'glockenspiel':
        osc.type = 'sine';
        attack = 0.006;
        peak = 0.28 * gainScale;
        break;
      case 'musicbox':
        osc.type = 'sine';
        attack = 0.005;
        peak = 0.26 * gainScale;
        break;
      case 'xylophone':
        osc.type = 'triangle';
        attack = 0.008;
        releaseFactor = 0.72;
        peak = 0.3 * gainScale;
        break;
      case 'marimba':
        osc.type = 'sine';
        attack = 0.012;
        releaseFactor = 0.78;
        peak = 0.34 * gainScale;
        break;
      case 'ukulele':
        osc.type = 'triangle';
        attack = 0.014;
        releaseFactor = 0.85;
        peak = 0.25 * gainScale;
        break;
      case 'flute':
        osc.type = 'sine';
        attack = 0.05;
        releaseFactor = 0.95;
        peak = 0.26 * gainScale;
        break;
      case 'piano':
      default:
        osc.type = 'triangle';
        attack = 0.014;
        releaseFactor = 0.9;
        peak = 0.27 * gainScale;
        break;
    }

    osc.frequency.setValueAtTime(freq, startTime);

    // Optional soft bell overtone for crystal/wood instruments
    let harmonicOsc: OscillatorNode | null = null;
    if (voice === 'glockenspiel' || voice === 'musicbox') {
      harmonicOsc = ctx.createOscillator();
      const harmGain = ctx.createGain();
      harmonicOsc.type = 'sine';
      harmonicOsc.frequency.setValueAtTime(freq * 2, startTime);
      harmGain.gain.setValueAtTime(0.0001, startTime);
      harmGain.gain.linearRampToValueAtTime(peak * 0.22, startTime + attack);
      harmGain.gain.exponentialRampToValueAtTime(
        0.0001,
        startTime + Math.max(0.08, durationSec * 0.6)
      );
      harmonicOsc.connect(harmGain);
      harmGain.connect(target);
      harmonicOsc.start(startTime);
      harmonicOsc.stop(startTime + durationSec + 0.05);
    }

    const endTime = startTime + Math.max(0.09, durationSec * releaseFactor);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peak, startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(env);
    env.connect(target);
    osc.start(startTime);
    osc.stop(endTime + 0.04);
  }

  private runSchedulerTick(): void {
    if (!this.isPlaying || !this.ctx || this.ctx.state !== 'running') return;

    const lookAheadSec = 0.25;
    while (this.nextNoteTime < this.ctx.currentTime + lookAheadSec) {
      const track = PIKKO_MUSIC_LIBRARY[this.currentTrackIndex] || PIKKO_MUSIC_LIBRARY[0];
      const stepNote = track.pattern[this.currentStepIndex];

      const sixteenthSec = 60 / track.bpm / 4;
      const stepCount = stepNote?.steps ?? 2;
      const durationSec = sixteenthSec * stepCount;

      if (stepNote) {
        if (typeof stepNote.lead === 'number') {
          this.scheduleTone(stepNote.lead, track.leadVoice, this.nextNoteTime, durationSec, 1);
        }
        if (typeof stepNote.harmony === 'number') {
          this.scheduleTone(
            stepNote.harmony,
            track.harmonyVoice,
            this.nextNoteTime,
            durationSec * 1.15,
            0.55
          );
        }
      }

      this.nextNoteTime += durationSec;
      this.currentStepIndex += 1;

      if (this.currentStepIndex >= track.pattern.length) {
        this.currentStepIndex = 0;
        this.currentRepeatCount += 1;

        if (this.currentRepeatCount >= track.repeatsPerPlay) {
          // Smooth short fade-out -> auto-advance to a fresh non-repeated track -> fade-in
          if (this.trackGain && this.ctx) {
            const transitionAt = this.nextNoteTime;
            this.trackGain.gain.setTargetAtTime(0.05, Math.max(this.ctx.currentTime, transitionAt - 0.35), 0.12);
            this.trackGain.gain.setTargetAtTime(1, transitionAt + 0.08, 0.22);
          }
          const nextIdx = selectNextTrackIndex(
            this.currentTrackIndex,
            this.recentHistory,
            PIKKO_MUSIC_LIBRARY.length
          );
          this.currentTrackIndex = nextIdx;
          this.currentRepeatCount = 0;
          this.recentHistory = advanceRecentTrackHistory(this.recentHistory, nextIdx);
          this.nextNoteTime += 0.35; // gentle musical breath between songs
          this.onTrackChange?.(nextIdx);
        }
      }

      this.onPositionUpdate?.(this.currentStepIndex, this.currentRepeatCount);
    }
  }

  public startOrResume(options: {
    trackIndex: number;
    stepIndex: number;
    repeatCount: number;
    recentHistory: number[];
    muted: boolean;
  }): void {
    // Enforce single active audio instance globally
    if (globalActiveAudioInstance && globalActiveAudioInstance.engineId !== this.engineId) {
      globalActiveAudioInstance.stopAndCleanup();
    }
    globalActiveAudioInstance = {
      engineId: this.engineId,
      stopAndCleanup: () => this.stopAndCleanup(),
    };

    this.currentTrackIndex = options.trackIndex;
    this.currentStepIndex = options.stepIndex;
    this.currentRepeatCount = options.repeatCount;
    this.recentHistory = [...options.recentHistory];
    this.isMuted = options.muted;

    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.34, ctx.currentTime, 0.04);
    }

    if (this.trackGain) {
      this.trackGain.gain.cancelScheduledValues(ctx.currentTime);
      this.trackGain.gain.setValueAtTime(0.01, ctx.currentTime);
      this.trackGain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.45);
    }

    this.isPlaying = true;
    this.nextNoteTime = ctx.currentTime + 0.06;

    if (this.timerId) {
      clearInterval(this.timerId);
    }
    this.timerId = setInterval(() => this.runSchedulerTick(), 75);
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      if (this.trackGain) {
        this.trackGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.trackGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
      }
      setTimeout(() => {
        if (!this.isPlaying && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 90);
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain && this.ctx.state !== 'closed') {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.34, this.ctx.currentTime, 0.04);
    }
  }

  public stopAndCleanup(): void {
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.ctx.state !== 'closed') {
      try {
        if (this.masterGain) {
          this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
        }
        this.ctx.close().catch(() => {});
      } catch {
        // ignore audio context cleanup error
      }
    }
    this.ctx = null;
    this.masterGain = null;
    this.trackGain = null;

    if (globalActiveAudioInstance?.engineId === this.engineId) {
      globalActiveAudioInstance = null;
    }
  }
}
