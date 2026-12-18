import type { CinematicChapterId, CinematicPlaybackStatus } from '../../types';
import {
  CINEMATIC_CHAPTERS,
  TOTAL_CINEMATIC_DURATION_SECONDS,
  getCinematicChapterById,
  getCinematicChapterIndex,
} from './camera-paths';

export interface CinematicPlaybackState {
  readonly status: CinematicPlaybackStatus;
  readonly chapterId: CinematicChapterId;
  readonly chapterIndex: number;
  readonly chapterElapsedSeconds: number;
  readonly transitionNonce: number;
  readonly pendingPlayAfterTransition: boolean;
  readonly pausedByTabVisibility: boolean;
  readonly allowMotionUnderReducedPreference: boolean;
  readonly errorMessage: string | null;
}

export type CinematicAction =
  | { type: 'START_PLAY' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'REPLAY' }
  | { type: 'SELECT_CHAPTER'; chapterId: CinematicChapterId; autoplay?: boolean }
  | { type: 'NEXT_CHAPTER'; autoplay?: boolean }
  | { type: 'PREV_CHAPTER'; autoplay?: boolean }
  | { type: 'TRANSITION_COMPLETE'; nonce: number }
  | { type: 'UPDATE_CHAPTER_PROGRESS'; elapsedSeconds: number }
  | { type: 'CHAPTER_FINISHED' }
  | { type: 'TAB_HIDDEN' }
  | { type: 'SET_ALLOW_REDUCED_MOTION_FILM'; allow: boolean }
  | { type: 'REPORT_ERROR'; message: string }
  | { type: 'RESET_TO_IDLE' };

export function createInitialCinematicState(options?: {
  autoplay?: boolean;
  allowMotionUnderReducedPreference?: boolean;
}): CinematicPlaybackState {
  const firstChapter = CINEMATIC_CHAPTERS[0]!;
  return {
    status: options?.autoplay ? 'playing' : 'idle',
    chapterId: firstChapter.id,
    chapterIndex: 0,
    chapterElapsedSeconds: 0,
    transitionNonce: 1,
    pendingPlayAfterTransition: Boolean(options?.autoplay),
    pausedByTabVisibility: false,
    allowMotionUnderReducedPreference: options?.allowMotionUnderReducedPreference ?? false,
    errorMessage: null,
  };
}

export function getGlobalElapsedSeconds(state: CinematicPlaybackState): number {
  let sum = 0;
  for (let i = 0; i < state.chapterIndex; i += 1) {
    sum += CINEMATIC_CHAPTERS[i]!.durationSeconds;
  }
  const active = getCinematicChapterById(state.chapterId);
  return Math.min(
    TOTAL_CINEMATIC_DURATION_SECONDS,
    sum + Math.max(0, Math.min(active.durationSeconds, state.chapterElapsedSeconds)),
  );
}

export function getGlobalProgressRatio(state: CinematicPlaybackState): number {
  if (state.status === 'completed') {
    return 1;
  }
  if (TOTAL_CINEMATIC_DURATION_SECONDS <= 0) {
    return 0;
  }
  return Math.max(
    0,
    Math.min(1, getGlobalElapsedSeconds(state) / TOTAL_CINEMATIC_DURATION_SECONDS),
  );
}

export function cinematicReducer(
  state: CinematicPlaybackState,
  action: CinematicAction,
): CinematicPlaybackState {
  switch (action.type) {
    case 'START_PLAY': {
      if (state.status === 'completed') {
        const first = CINEMATIC_CHAPTERS[0]!;
        return {
          ...state,
          status: 'transitioning',
          chapterId: first.id,
          chapterIndex: 0,
          chapterElapsedSeconds: 0,
          transitionNonce: state.transitionNonce + 1,
          pausedByTabVisibility: false,
          errorMessage: null,
        };
      }
      return {
        ...state,
        status: 'playing',
        pausedByTabVisibility: false,
        errorMessage: null,
      };
    }

    case 'PAUSE': {
      if (state.status !== 'playing' && state.status !== 'transitioning') {
        return state;
      }
      return {
        ...state,
        status: 'paused',
        pausedByTabVisibility: false,
      };
    }

    case 'RESUME': {
      if (state.status === 'completed') {
        const first = CINEMATIC_CHAPTERS[0]!;
        return {
          ...state,
          status: 'transitioning',
          chapterId: first.id,
          chapterIndex: 0,
          chapterElapsedSeconds: 0,
          transitionNonce: state.transitionNonce + 1,
          pausedByTabVisibility: false,
          errorMessage: null,
        };
      }
      if (state.status === 'error') {
        return state;
      }
      return {
        ...state,
        status: 'playing',
        pausedByTabVisibility: false,
      };
    }

    case 'REPLAY': {
      const first = CINEMATIC_CHAPTERS[0]!;
      const needsSceneSwitch = state.chapterIndex !== 0;
      return {
        ...state,
        status: needsSceneSwitch ? 'transitioning' : 'playing',
        chapterId: first.id,
        chapterIndex: 0,
        chapterElapsedSeconds: 0,
        transitionNonce: state.transitionNonce + 1,
        pendingPlayAfterTransition: true,
        pausedByTabVisibility: false,
        errorMessage: null,
      };
    }

    case 'SELECT_CHAPTER': {
      const idx = getCinematicChapterIndex(action.chapterId);
      const target = CINEMATIC_CHAPTERS[idx]!;
      const currentChapter = getCinematicChapterById(state.chapterId);
      const zoneChanges = currentChapter.sceneModuleKey !== target.sceneModuleKey;
      const shouldPlay = action.autoplay ?? true;

      return {
        ...state,
        status: zoneChanges ? 'transitioning' : shouldPlay ? 'playing' : 'paused',
        chapterId: target.id,
        chapterIndex: idx,
        chapterElapsedSeconds: 0,
        transitionNonce: state.transitionNonce + 1,
        pendingPlayAfterTransition: shouldPlay,
        pausedByTabVisibility: false,
        errorMessage: null,
      };
    }

    case 'NEXT_CHAPTER': {
      const nextIdx = Math.min(CINEMATIC_CHAPTERS.length - 1, state.chapterIndex + 1);
      if (nextIdx === state.chapterIndex && state.chapterIndex === CINEMATIC_CHAPTERS.length - 1) {
        const last = CINEMATIC_CHAPTERS[CINEMATIC_CHAPTERS.length - 1]!;
        return {
          ...state,
          status: 'completed',
          chapterElapsedSeconds: last.durationSeconds,
          pendingPlayAfterTransition: false,
          pausedByTabVisibility: false,
        };
      }
      const next = CINEMATIC_CHAPTERS[nextIdx]!;
      const currentChapter = getCinematicChapterById(state.chapterId);
      const zoneChanges = currentChapter.sceneModuleKey !== next.sceneModuleKey;
      const shouldPlay = action.autoplay ?? state.status === 'playing';

      return {
        ...state,
        status: zoneChanges ? 'transitioning' : shouldPlay ? 'playing' : 'paused',
        chapterId: next.id,
        chapterIndex: nextIdx,
        chapterElapsedSeconds: 0,
        transitionNonce: state.transitionNonce + 1,
        pendingPlayAfterTransition: shouldPlay,
        pausedByTabVisibility: false,
        errorMessage: null,
      };
    }

    case 'PREV_CHAPTER': {
      const prevIdx = Math.max(0, state.chapterIndex - 1);
      const prev = CINEMATIC_CHAPTERS[prevIdx]!;
      const currentChapter = getCinematicChapterById(state.chapterId);
      const zoneChanges = currentChapter.sceneModuleKey !== prev.sceneModuleKey;
      const shouldPlay = action.autoplay ?? state.status === 'playing';

      return {
        ...state,
        status: zoneChanges ? 'transitioning' : shouldPlay ? 'playing' : 'paused',
        chapterId: prev.id,
        chapterIndex: prevIdx,
        chapterElapsedSeconds: 0,
        transitionNonce: state.transitionNonce + 1,
        pendingPlayAfterTransition: shouldPlay,
        pausedByTabVisibility: false,
        errorMessage: null,
      };
    }

    case 'TRANSITION_COMPLETE': {
      if (action.nonce !== state.transitionNonce || state.status !== 'transitioning') {
        return state;
      }
      return {
        ...state,
        status: state.pendingPlayAfterTransition ? 'playing' : 'paused',
      };
    }

    case 'UPDATE_CHAPTER_PROGRESS': {
      if (state.status !== 'playing') {
        return state;
      }
      const active = getCinematicChapterById(state.chapterId);
      return {
        ...state,
        chapterElapsedSeconds: Math.max(
          0,
          Math.min(active.durationSeconds, action.elapsedSeconds),
        ),
      };
    }

    case 'CHAPTER_FINISHED': {
      if (state.status !== 'playing') {
        return state;
      }
      const isLast = state.chapterIndex >= CINEMATIC_CHAPTERS.length - 1;
      if (isLast) {
        const last = CINEMATIC_CHAPTERS[CINEMATIC_CHAPTERS.length - 1]!;
        return {
          ...state,
          status: 'completed',
          chapterElapsedSeconds: last.durationSeconds,
          pendingPlayAfterTransition: false,
        };
      }
      const nextIdx = state.chapterIndex + 1;
      const next = CINEMATIC_CHAPTERS[nextIdx]!;
      const currentChapter = getCinematicChapterById(state.chapterId);
      const zoneChanges = currentChapter.sceneModuleKey !== next.sceneModuleKey;

      return {
        ...state,
        status: zoneChanges ? 'transitioning' : 'playing',
        chapterId: next.id,
        chapterIndex: nextIdx,
        chapterElapsedSeconds: 0,
        transitionNonce: state.transitionNonce + 1,
        pendingPlayAfterTransition: true,
      };
    }

    case 'TAB_HIDDEN': {
      if (state.status !== 'playing' && state.status !== 'transitioning') {
        return state;
      }
      return {
        ...state,
        status: 'paused',
        pausedByTabVisibility: true,
      };
    }

    case 'SET_ALLOW_REDUCED_MOTION_FILM': {
      return {
        ...state,
        allowMotionUnderReducedPreference: action.allow,
      };
    }

    case 'REPORT_ERROR': {
      return {
        ...state,
        status: 'error',
        errorMessage: action.message,
      };
    }

    case 'RESET_TO_IDLE': {
      const first = CINEMATIC_CHAPTERS[0]!;
      return {
        ...state,
        status: 'idle',
        chapterId: first.id,
        chapterIndex: 0,
        chapterElapsedSeconds: 0,
        transitionNonce: state.transitionNonce + 1,
        pausedByTabVisibility: false,
        errorMessage: null,
      };
    }

    default:
      return state;
  }
}
