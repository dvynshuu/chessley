import { create } from 'zustand';
import { ChessGame, GameSummary, MoveAnalysis } from '../chess/types';
import { EngineAnalysisResult, EngineInfo } from '../engine/stockfish/EngineTypes';
import { AnalysisScheduler } from '../analysis/AnalysisScheduler';
import { EngineManager } from '../engine/stockfish/EngineManager';
import { AnalysisCache } from '../analysis/AnalysisCache';

export type AnalysisGlobalStatus = 'idle' | 'analyzing' | 'paused' | 'complete' | 'error';

interface AnalysisState {
  status: AnalysisGlobalStatus;
  progressPercent: number;
  completedPlies: number;
  totalPlies: number;
  analyses: Record<number, MoveAnalysis>;
  summary: GameSummary | null;
  error: string | null;

  // Real-time interactive position evaluation + MultiPV lines
  interactiveResult: EngineAnalysisResult | null;
  interactiveInfo: EngineInfo | null;
  interactiveInfoFen: string | null;
  interactiveMultiPvLines: EngineInfo[];
  isInteractiveEvaluating: boolean;
  isMultiThreadedEngine: boolean;

  // Actions
  startWholeGameAnalysis: (game: ChessGame, priorityPly?: number) => Promise<void>;
  pauseAnalysis: () => void;
  resumeAnalysis: () => void;
  evaluateCurrentPosition: (
    fen: string,
    depth?: number,
    multiPv?: number,
    nextFenToPrefetch?: string | null
  ) => Promise<void>;
  clearAnalysis: () => void;
}

const scheduler = AnalysisScheduler.getInstance();
const engineManager = EngineManager.getInstance();
const cache = AnalysisCache.getInstance();

let pendingPlyBatch: Record<number, MoveAnalysis> = {};
let flushBatchTimer: ReturnType<typeof setTimeout> | null = null;
let interactiveEvalToken = 0;

async function prefetchPosition(fen: string, depth = 24, multiPv = 3): Promise<void> {
  if (cache.getSync(fen, depth, multiPv)) return;
  const existing = await cache.get(fen, depth, multiPv);
  if (existing) return;

  const res = await engineManager.prefetchInteractive(fen, {
    depth,
    multiPv,
    timeMs: 900,
  });
  if (res) {
    void cache.set(fen, depth, res);
  }
}

export const useAnalysisStore = create<AnalysisState>((set) => ({
  status: 'idle',
  progressPercent: 0,
  completedPlies: 0,
  totalPlies: 0,
  analyses: {},
  summary: null,
  error: null,

  interactiveResult: null,
  interactiveInfo: null,
  interactiveInfoFen: null,
  interactiveMultiPvLines: [],
  isInteractiveEvaluating: false,
  isMultiThreadedEngine: false,

  startWholeGameAnalysis: async (game: ChessGame, priorityPly = 0) => {
    if (flushBatchTimer) {
      clearTimeout(flushBatchTimer);
      flushBatchTimer = null;
    }
    pendingPlyBatch = {};

    set({
      status: 'analyzing',
      progressPercent: 0,
      completedPlies: 0,
      totalPlies: game.moves.length,
      analyses: {},
      summary: null,
      error: null,
    });

    const flushBatch = () => {
      flushBatchTimer = null;
      const batch = pendingPlyBatch;
      pendingPlyBatch = {};
      if (Object.keys(batch).length === 0) return;
      set((state) => ({
        analyses: {
          ...state.analyses,
          ...batch,
        },
      }));
    };

    try {
      await scheduler.startAnalysis(
        game,
        {
          onPlyComplete: (ply, analysis) => {
            pendingPlyBatch[ply] = analysis;
            if (!flushBatchTimer) {
              flushBatchTimer = setTimeout(flushBatch, 65);
            }
          },
          onProgress: (completed, total, percentage) => {
            set({
              completedPlies: completed,
              totalPlies: total,
              progressPercent: percentage,
            });
          },
          onComplete: (summary) => {
            if (flushBatchTimer) {
              clearTimeout(flushBatchTimer);
              flushBatchTimer = null;
            }
            const remaining = pendingPlyBatch;
            pendingPlyBatch = {};
            set((state) => ({
              status: 'complete',
              progressPercent: 100,
              analyses:
                Object.keys(remaining).length > 0
                  ? { ...state.analyses, ...remaining }
                  : state.analyses,
              summary,
            }));
          },
          onError: (err) => {
            if (flushBatchTimer) {
              clearTimeout(flushBatchTimer);
              flushBatchTimer = null;
            }
            set({
              status: 'error',
              error: err.message,
            });
          },
        },
        priorityPly
      );
    } catch (err: any) {
      set({ status: 'error', error: err.message });
    }
  },

  pauseAnalysis: () => {
    scheduler.pause();
    set({ status: 'paused' });
  },

  resumeAnalysis: () => {
    scheduler.resume();
    set({ status: 'analyzing' });
  },

  evaluateCurrentPosition: async (
    fen: string,
    depth = 24,
    multiPv = 3,
    nextFenToPrefetch?: string | null
  ) => {
    const token = ++interactiveEvalToken;

    // 1. Instant 0ms synchronous in-memory LRU check
    const syncExact = cache.getSync(fen, depth, multiPv);
    if (syncExact) {
      set({
        interactiveResult: syncExact,
        interactiveInfo: syncExact.multiPvLines[0] || null,
        interactiveInfoFen: fen,
        interactiveMultiPvLines: syncExact.multiPvLines,
        isInteractiveEvaluating: false,
      });
      if (nextFenToPrefetch) {
        void prefetchPosition(nextFenToPrefetch, depth, multiPv);
      }
      return;
    }

    // 2. Instant cached preview while engine deepens (prevents eval bar depth regression)
    const syncPreview = cache.getBestAvailableSync(fen);
    const previewDepthFloor = syncPreview ? syncPreview.depth : 0;
    const multiPvFloor = syncPreview ? Math.min(10, syncPreview.depth) : 0;

    if (syncPreview) {
      set({
        interactiveResult: syncPreview,
        interactiveInfo: syncPreview.multiPvLines[0] || null,
        interactiveInfoFen: fen,
        interactiveMultiPvLines: syncPreview.multiPvLines,
        isInteractiveEvaluating: true,
      });
    } else {
      set({
        interactiveInfo: null,
        interactiveInfoFen: null,
        interactiveMultiPvLines: [],
        isInteractiveEvaluating: true,
      });
    }

    // 3. Check IndexedDB persistent cache
    const idbHit = await cache.get(fen, depth, multiPv);
    if (token !== interactiveEvalToken) return;
    if (idbHit) {
      set({
        interactiveResult: idbHit,
        interactiveInfo: idbHit.multiPvLines[0] || null,
        interactiveInfoFen: fen,
        interactiveMultiPvLines: idbHit.multiPvLines,
        isInteractiveEvaluating: false,
      });
      if (nextFenToPrefetch) {
        void prefetchPosition(nextFenToPrefetch, depth, multiPv);
      }
      return;
    }

    try {
      const result = await engineManager.analyzeInteractive(fen, {
        depth,
        multiPv,
        onInfo: (info) => {
          if (token !== interactiveEvalToken) return;
          // Hold deeper cached preview score until live search reaches >= preview depth
          if (previewDepthFloor > 0 && info.depth < previewDepthFloor) {
            return;
          }
          set({
            interactiveInfo: info,
            interactiveInfoFen: fen,
            isMultiThreadedEngine: engineManager.isMultiThreaded(),
          });
        },
        onMultiPvUpdate: (lines) => {
          if (token !== interactiveEvalToken) return;
          const leadDepth = lines[0]?.depth || 0;
          if (multiPvFloor > 0 && leadDepth < multiPvFloor) {
            return;
          }
          set({
            interactiveInfoFen: fen,
            interactiveMultiPvLines: lines,
          });
        },
      });

      if (token !== interactiveEvalToken) return;

      void cache.set(fen, depth, result);

      // Never downgrade the headline evaluation if a deeper cached result already exists
      const keepPreviewScore = Boolean(syncPreview && syncPreview.depth > result.depth);
      const settledInfo =
        keepPreviewScore && syncPreview?.multiPvLines[0]
          ? syncPreview.multiPvLines[0]
          : result.multiPvLines[0] || null;
      const settledResult =
        keepPreviewScore && syncPreview
          ? {
              ...result,
              depth: syncPreview.depth,
              score: syncPreview.score,
              normalizedScore: syncPreview.normalizedScore,
              bestMove: syncPreview.bestMove || result.bestMove,
            }
          : result;

      set({
        interactiveResult: settledResult,
        interactiveInfo: settledInfo,
        interactiveInfoFen: fen,
        interactiveMultiPvLines: result.multiPvLines,
        isInteractiveEvaluating: false,
        isMultiThreadedEngine: engineManager.isMultiThreaded(),
      });

      if (nextFenToPrefetch) {
        void prefetchPosition(nextFenToPrefetch, depth, multiPv);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError' && token === interactiveEvalToken) {
        console.error('[Interactive Engine Evaluation Error]:', err);
        set({ isInteractiveEvaluating: false });
      }
    }
  },

  clearAnalysis: () => {
    scheduler.stop();
    engineManager.stopInteractive();
    if (flushBatchTimer) {
      clearTimeout(flushBatchTimer);
      flushBatchTimer = null;
    }
    pendingPlyBatch = {};
    set({
      status: 'idle',
      progressPercent: 0,
      completedPlies: 0,
      totalPlies: 0,
      analyses: {},
      summary: null,
      error: null,
      interactiveResult: null,
      interactiveInfo: null,
      interactiveInfoFen: null,
      interactiveMultiPvLines: [],
      isInteractiveEvaluating: false,
    });
  },
}));
