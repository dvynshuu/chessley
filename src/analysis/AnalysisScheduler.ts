import { ChessGame, MoveAnalysis, GameSummary } from '../chess/types';
import { EngineManager } from '../engine/stockfish/EngineManager';
import { AnalysisCache } from './AnalysisCache';
import { GameAnalyzer } from './GameAnalyzer';
import { EngineAnalysisResult } from '../engine/stockfish/EngineTypes';
import { isMaterialSacrifice } from '../chess/Classification';

export interface SchedulerCallbacks {
  onPlyComplete?: (ply: number, analysis: MoveAnalysis) => void;
  onProgress?: (completed: number, total: number, percentage: number) => void;
  onComplete?: (summary: GameSummary) => void;
  onError?: (err: Error) => void;
}

export class AnalysisScheduler {
  private static instance: AnalysisScheduler | null = null;
  private engineManager = EngineManager.getInstance();
  private cache = AnalysisCache.getInstance();

  private isPaused = false;
  private pauseResolvers: Array<() => void> = [];
  private abortController: AbortController | null = null;

  private lastGameId: string | null = null;
  private analyses: Record<number, MoveAnalysis> = {};
  private positionEvaluations: Map<string, EngineAnalysisResult> = new Map();

  private callbacks: SchedulerCallbacks = {};

  public static getInstance(): AnalysisScheduler {
    if (!AnalysisScheduler.instance) {
      AnalysisScheduler.instance = new AnalysisScheduler();
    }
    return AnalysisScheduler.instance;
  }

  private async waitIfPaused(signal: AbortSignal): Promise<void> {
    while (this.isPaused && !signal.aborted) {
      await new Promise<void>((resolve) => {
        this.pauseResolvers.push(resolve);
      });
    }
  }

  private releasePauseWaiters(): void {
    const waiters = this.pauseResolvers;
    this.pauseResolvers = [];
    for (const resolve of waiters) {
      resolve();
    }
  }

  public async startAnalysis(
    game: ChessGame,
    callbacks: SchedulerCallbacks = {},
    priorityPly = 0
  ): Promise<void> {
    this.stop();

    this.analyses = {};
    this.positionEvaluations = new Map();
    this.callbacks = callbacks;
    this.isPaused = false;
    this.abortController = new AbortController();

    const signal = this.abortController.signal;

    try {
      if (game.moves.length === 0) {
        const emptySummary = GameAnalyzer.computeSummary(game, {});
        this.callbacks.onProgress?.(0, 0, 100);
        this.callbacks.onComplete?.(emptySummary);
        return;
      }

      await this.engineManager.ensurePoolReady();
      if (this.lastGameId !== game.id) {
        await this.engineManager.newGame(false);
        this.lastGameId = game.id;
      }

      const config = this.engineManager.getConfig();

      let pass1Depth = 12;
      let pass1TimeMs = 250;
      let pass2Depth = 18;
      let pass2TimeMs = 800;

      if (config.mode === 'max') {
        pass1Depth = 14;
        pass1TimeMs = 350;
        pass2Depth = Math.max(24, config.depth);
        pass2TimeMs = 1800;
      } else if (config.mode === 'deep') {
        pass1Depth = 14;
        pass1TimeMs = 300;
        pass2Depth = 20;
        pass2TimeMs = 1100;
      } else if (config.mode === 'fast') {
        pass1Depth = 10;
        pass1TimeMs = 150;
        pass2Depth = 14;
        pass2TimeMs = 400;
      } else if (config.mode === 'custom') {
        pass1Depth = Math.max(10, Math.floor(config.depth * 0.7));
        pass1TimeMs = Math.floor((config.timeLimitMs || 1500) * 0.4);
        pass2Depth = config.depth;
        pass2TimeMs = config.timeLimitMs || 1800;
      }

      const fens: string[] = [
        game.moves[0]?.fenBefore ||
          'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      ];
      for (const m of game.moves) {
        fens.push(m.fenAfter);
      }

      const normalizedKeys = fens.map((f) => AnalysisCache.normalizeFenKey(f));

      // Build deduplicated queue ordered outward from priorityPly
      const uniqueMap = new Map<string, string>();
      const startIndex = Math.max(0, Math.min(priorityPly, fens.length - 1));
      const orderIndices: number[] = [];
      for (let i = startIndex; i < fens.length; i++) orderIndices.push(i);
      for (let i = 0; i < startIndex; i++) orderIndices.push(i);

      const uniqueQueue: Array<{ key: string; fen: string }> = [];
      for (const idx of orderIndices) {
        const key = normalizedKeys[idx];
        if (!uniqueMap.has(key)) {
          uniqueMap.set(key, fens[idx]);
          uniqueQueue.push({ key, fen: fens[idx] });
        }
      }

      const totalUnique = uniqueQueue.length;
      let completedPass1 = 0;
      const concurrency = Math.max(2, this.engineManager.getWorkerCount() - 1);

      const evaluatePlyFromMap = (ply: number) => {
        const prevKey = normalizedKeys[ply - 1];
        const currKey = normalizedKeys[ply];
        const evalBefore = this.positionEvaluations.get(prevKey);
        const evalAfter = this.positionEvaluations.get(currKey);
        if (evalBefore && evalAfter) {
          const moveAnalysis = GameAnalyzer.evaluateMove(game, ply, evalBefore, evalAfter);
          this.analyses[ply] = moveAnalysis;
          this.callbacks.onPlyComplete?.(ply, moveAnalysis);
        }
      };

      const checkAndCompletePlies = () => {
        for (let i = 1; i <= game.moves.length; i++) {
          if (this.analyses[i]) continue;
          evaluatePlyFromMap(i);
        }
      };

      // PASS 1: Parallel Scan across deduplicated 4-field FENs
      let queueIdx = 0;
      const runWorkerPass1 = async () => {
        while (queueIdx < uniqueQueue.length) {
          if (signal.aborted) break;
          if (this.isPaused) {
            await this.waitIfPaused(signal);
            if (signal.aborted) break;
          }

          const myIdx = queueIdx++;
          if (myIdx >= uniqueQueue.length) break;
          const { key, fen } = uniqueQueue[myIdx];

          let evalResult = await this.cache.get(fen, pass1Depth);
          if (!evalResult) {
            evalResult = await this.engineManager.analyzeBackground(fen, {
              depth: pass1Depth,
              timeMs: pass1TimeMs,
              multiPv: 1,
              signal,
            });
            void this.cache.set(fen, pass1Depth, evalResult);
          }

          this.positionEvaluations.set(key, evalResult);
          completedPass1++;

          checkAndCompletePlies();

          const pct = Math.min(70, Math.round((completedPass1 / Math.max(1, totalUnique)) * 70));
          this.callbacks.onProgress?.(completedPass1, totalUnique, pct);
        }
      };

      await Promise.all(Array.from({ length: concurrency }, () => runWorkerPass1()));
      checkAndCompletePlies();

      // PASS 2: Parallel Deep Tactical Refinement with MultiPV=2
      // Refines BOTH errors (mistakes/blunders/misses) AND tactical sacrifices / sharp best moves!
      if (!signal.aborted) {
        const criticalPlies = Object.values(this.analyses)
          .filter((a) => {
            if (
              a.classification === 'blunder' ||
              a.classification === 'mistake' ||
              a.classification === 'missed_win' ||
              a.winProbabilityLoss >= 8
            ) {
              return true;
            }
            const move = game.moves[a.ply - 1];
            if (move && a.classification !== 'book') {
              if (a.classification === 'brilliant' || a.classification === 'great') return true;
              if (a.classification === 'best' && isMaterialSacrifice(move)) return true;
              // Detect sharp tactical turning points where advantage swung cleanly
              if (
                a.classification === 'best' &&
                a.winProbabilityBefore <= 55 &&
                a.winProbabilityAfter >= 55 &&
                move.ply > 6
              ) {
                return true;
              }
            }
            return false;
          })
          .map((a) => a.ply);

        const totalCritical = criticalPlies.length;
        let completedPass2 = 0;

        const deepEvalPromiseMap = new Map<string, Promise<EngineAnalysisResult>>();
        const getDeepEval = (
          targetFen: string,
          requiredMultiPv: number
        ): Promise<EngineAnalysisResult> => {
          const normKey = AnalysisCache.normalizeFenKey(targetFen);
          const mapKey = `${normKey}__mpv${requiredMultiPv}`;
          if (deepEvalPromiseMap.has(mapKey)) {
            return deepEvalPromiseMap.get(mapKey)!;
          }
          const p = (async () => {
            let res = await this.cache.get(targetFen, pass2Depth, requiredMultiPv);
            if (!res) {
              res = await this.engineManager.analyzeBackground(targetFen, {
                depth: pass2Depth,
                timeMs: pass2TimeMs,
                multiPv: requiredMultiPv,
                signal,
              });
              void this.cache.set(targetFen, pass2Depth, res);
            }
            const prev = this.positionEvaluations.get(normKey);
            const prevScoreRank = (prev?.depth || 0) * 10 + (prev?.multiPvLines?.length || 1);
            const nextScoreRank = res.depth * 10 + (res.multiPvLines?.length || 1);
            if (!prev || nextScoreRank >= prevScoreRank) {
              this.positionEvaluations.set(normKey, res);
            }
            return res;
          })();
          deepEvalPromiseMap.set(mapKey, p);
          return p;
        };

        if (totalCritical > 0) {
          let criticalIdx = 0;
          const runWorkerPass2 = async () => {
            while (criticalIdx < totalCritical) {
              if (signal.aborted) break;
              if (this.isPaused) {
                await this.waitIfPaused(signal);
                if (signal.aborted) break;
              }

              const myCritIdx = criticalIdx++;
              if (myCritIdx >= totalCritical) break;
              const ply = criticalPlies[myCritIdx];
              const move = game.moves[ply - 1];
              if (!move) continue;

              const [deepBefore, deepAfter] = await Promise.all([
                getDeepEval(move.fenBefore, 2),
                getDeepEval(move.fenAfter, 1),
              ]);

              const refined = GameAnalyzer.evaluateMove(game, ply, deepBefore, deepAfter);
              this.analyses[ply] = refined;
              this.callbacks.onPlyComplete?.(ply, refined);

              completedPass2++;
              const pct =
                70 + Math.round((completedPass2 / Math.max(1, totalCritical)) * 29);
              this.callbacks.onProgress?.(
                totalUnique + completedPass2,
                totalUnique + totalCritical,
                Math.min(99, pct)
              );
            }
          };

          await Promise.all(Array.from({ length: concurrency }, () => runWorkerPass2()));

          // Reconcile all plies with the highest-depth evaluations in positionEvaluations
          // so ply[i].playedScoreAfter and ply[i+1].bestScoreBefore stay strictly consistent.
          if (!signal.aborted) {
            for (let i = 1; i <= game.moves.length; i++) {
              evaluatePlyFromMap(i);
            }
          }
        }
      }

      if (!signal.aborted) {
        this.callbacks.onProgress?.(fens.length, fens.length, 100);
        const summary = GameAnalyzer.computeSummary(game, this.analyses);
        this.callbacks.onComplete?.(summary);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('[AnalysisScheduler Error]:', err);
        this.callbacks.onError?.(err);
      }
    } finally {
      this.isPaused = false;
      this.releasePauseWaiters();
    }
  }

  public pause(): void {
    this.isPaused = true;
  }

  public resume(): void {
    this.isPaused = false;
    this.releasePauseWaiters();
  }

  public stop(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.isPaused = false;
    this.releasePauseWaiters();
  }
}
