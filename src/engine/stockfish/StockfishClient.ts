import { EngineAnalysisResult, EngineConfig, EngineInfo, ENGINE_PRESETS } from './EngineTypes';
import { UciParser } from './UciParser';
import { normalizeToWhitePerspective } from '../../chess/EvaluationUtils';
import { EngineScore, PieceColor } from '../../chess/types';
import { Chess } from 'chess.js';

export interface StockfishClientOptions {
  workerUrl?: string;
  multiThreaded?: boolean;
  threads?: number;
  maxHashMb?: number;
}

const SINGLE_THREAD_WASM = '/engine/stockfish-19-lite-single.js';
const MULTI_THREAD_WASM = '/engine/stockfish-19-lite.js';

export function canUseMultiThreadedWasm(): boolean {
  return (
    typeof Worker !== 'undefined' &&
    typeof SharedArrayBuffer !== 'undefined' &&
    typeof crossOriginIsolated !== 'undefined' &&
    crossOriginIsolated === true
  );
}

export class StockfishClient {
  private worker: Worker | null = null;
  private isReady = false;
  private isSearching = false;
  private currentRequestId = 0;
  private activeConfig: EngineConfig = ENGINE_PRESETS.max;
  private initPromise: Promise<void> | null = null;
  private operationChain: Promise<void> = Promise.resolve();
  private activeStopPromise: Promise<void> | null = null;

  private workerUrl: string;
  private preferMultiThreaded: boolean;
  private targetThreads: number;
  private maxHashMb: number;
  private isMultiThreadedActive = false;

  // Track last applied UCI options to avoid unnecessary TT reallocations
  private appliedSkillLevel: number | null = null;
  private appliedHash: number | null = null;
  private appliedMultiPv: number | null = null;
  private appliedThreads: number | null = null;

  private lineListeners = new Set<(line: string) => void>();

  constructor(optionsOrUrl?: string | StockfishClientOptions) {
    if (typeof optionsOrUrl === 'string') {
      this.workerUrl = optionsOrUrl;
      this.preferMultiThreaded = false;
      this.targetThreads = 1;
      this.maxHashMb = 128;
    } else {
      const opts = optionsOrUrl || {};
      this.preferMultiThreaded = Boolean(opts.multiThreaded);
      this.targetThreads = Math.max(1, opts.threads || 1);
      this.maxHashMb = opts.maxHashMb ?? 128;
      this.workerUrl =
        opts.workerUrl ||
        (this.preferMultiThreaded && canUseMultiThreadedWasm() ? MULTI_THREAD_WASM : SINGLE_THREAD_WASM);
    }
  }

  public get multiThreaded(): boolean {
    return this.isMultiThreadedActive;
  }

  public async init(): Promise<void> {
    if (this.worker && this.isReady) {
      return;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        await this.bootWorker(this.workerUrl);
        this.isMultiThreadedActive = this.workerUrl === MULTI_THREAD_WASM;
      } catch (err) {
        // Automatic graceful fallback if multi-threaded WASM fails in browser
        if (this.workerUrl !== SINGLE_THREAD_WASM) {
          console.warn('[StockfishClient] Multi-threaded WASM failed, falling back to single-threaded:', err);
          this.destroy();
          this.workerUrl = SINGLE_THREAD_WASM;
          this.isMultiThreadedActive = false;
          await this.bootWorker(SINGLE_THREAD_WASM);
        } else {
          throw err;
        }
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  private bootWorker(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.worker = new Worker(url);

        const timeout = setTimeout(() => {
          this.destroy();
          reject(new Error(`Stockfish worker initialization timed out (${url})`));
        }, 12000);

        this.worker.onmessage = (e: MessageEvent) => {
          const line = typeof e.data === 'string' ? e.data : '';
          if (line) {
            this.handleLine(line);
          }
        };

        this.worker.onerror = (err) => {
          clearTimeout(timeout);
          console.error('[Stockfish Worker Error]:', err);
          this.resetWorkerState();
          reject(err);
        };

        this.sendCommand('uci');
        this.waitForLine('uciok', 10000)
          .then(() => {
            this.sendCommand('isready');
            return this.waitForLine('readyok', 10000);
          })
          .then(async () => {
            this.isReady = true;
            this.isMultiThreadedActive = url === MULTI_THREAD_WASM;
            clearTimeout(timeout);
            await this.applyConfigInternal(this.activeConfig);
            resolve();
          })
          .catch((err) => {
            clearTimeout(timeout);
            this.destroy();
            reject(err);
          });
      } catch (err) {
        reject(err);
      }
    });
  }

  private resetWorkerState(): void {
    this.isReady = false;
    this.isSearching = false;
    this.activeStopPromise = null;
    this.appliedSkillLevel = null;
    this.appliedHash = null;
    this.appliedMultiPv = null;
    this.appliedThreads = null;
    try {
      this.worker?.terminate();
    } catch {
      // Ignore worker termination errors
    }
    this.worker = null;
  }

  private enqueueOp<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.operationChain.then(fn, fn);
    this.operationChain = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  public async applyConfig(config: EngineConfig): Promise<void> {
    this.activeConfig = config;
    if (!this.isReady || !this.worker) return;
    return this.enqueueOp(() => this.applyConfigInternal(config));
  }

  private async applyConfigInternal(config: EngineConfig): Promise<void> {
    if (!this.isReady || !this.worker) return;

    if (this.isSearching || this.activeStopPromise) {
      await this.stopInternal();
    }

    let sentOption = false;

    const skill = config.skillLevel ?? 20;
    if (this.appliedSkillLevel !== skill) {
      this.sendCommand(`setoption name Skill Level value ${skill}`);
      this.appliedSkillLevel = skill;
      sentOption = true;
    }

    if (this.isMultiThreadedActive) {
      const threads = Math.max(1, Math.min(8, config.threads || this.targetThreads));
      if (this.appliedThreads !== threads) {
        this.sendCommand(`setoption name Threads value ${threads}`);
        this.appliedThreads = threads;
        sentOption = true;
      }
    }

    const safeHash = Math.max(8, Math.min(this.maxHashMb, config.hash));
    if (this.appliedHash !== safeHash) {
      this.sendCommand(`setoption name Hash value ${safeHash}`);
      this.appliedHash = safeHash;
      sentOption = true;
    }

    const multiPv = Math.max(1, config.multiPv || 1);
    if (this.appliedMultiPv !== multiPv) {
      this.sendCommand(`setoption name MultiPV value ${multiPv}`);
      this.appliedMultiPv = multiPv;
      sentOption = true;
    }

    if (sentOption) {
      this.sendCommand('setoption name Move Overhead value 10');
      this.sendCommand('isready');
      await this.waitForLine('readyok', 5000);
    }
  }

  public async newGame(): Promise<void> {
    if (!this.isReady || !this.worker) return;
    return this.enqueueOp(async () => {
      if (this.isSearching || this.activeStopPromise) {
        await this.stopInternal();
      }
      this.sendCommand('ucinewgame');
      this.sendCommand('isready');
      await this.waitForLine('readyok', 5000);
    });
  }

  private sendCommand(cmd: string): void {
    if (!this.worker) return;
    this.worker.postMessage(cmd);
  }

  private handleLine(line: string): void {
    if (this.lineListeners.size === 0) return;
    for (const cb of this.lineListeners) {
      cb(line);
    }
  }

  private waitForLine(expected: string, timeoutMs = 8000): Promise<string> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.lineListeners.delete(listener);
        reject(new Error(`Timeout waiting for Stockfish line: "${expected}"`));
      }, timeoutMs);

      const listener = (line: string) => {
        if (line.includes(expected)) {
          clearTimeout(timer);
          this.lineListeners.delete(listener);
          resolve(line);
        }
      };

      this.lineListeners.add(listener);
    });
  }

  public async analyzePosition(
    fen: string,
    options: {
      depth?: number;
      timeMs?: number;
      multiPv?: number;
      onInfo?: (info: EngineInfo) => void;
      onMultiPvUpdate?: (lines: EngineInfo[]) => void;
      signal?: AbortSignal;
    } = {}
  ): Promise<EngineAnalysisResult> {
    // Fast path for terminal positions (Checkmate, Stalemate, Draw)
    try {
      const chess = new Chess(fen);
      if (chess.isGameOver()) {
        const sideToMove: PieceColor = chess.turn() as PieceColor;
        let score: EngineScore;
        let normalizedScore: EngineScore;

        if (chess.isCheckmate()) {
          score = { type: 'mate', value: -0 };
          normalizedScore = sideToMove === 'b' ? { type: 'mate', value: 0 } : { type: 'mate', value: -0 };
        } else {
          score = { type: 'cp', value: 0 };
          normalizedScore = { type: 'cp', value: 0 };
        }

        const terminalLine: EngineInfo = {
          depth: 99,
          multipv: 1,
          score,
          pv: [],
        };

        const terminalResult: EngineAnalysisResult = {
          fen,
          sideToMove,
          bestMove: '',
          score,
          normalizedScore,
          depth: 99,
          requestedDepth: options.depth || this.activeConfig.depth,
          requestedMultiPv: options.multiPv || this.activeConfig.multiPv,
          nodes: 0,
          nps: 0,
          timeMs: 0,
          principalVariation: [],
          multiPvLines: [terminalLine],
        };
        options.onInfo?.(terminalLine);
        options.onMultiPvUpdate?.([terminalLine]);
        return terminalResult;
      }
    } catch {
      // Fallback to engine
    }

    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    if (!this.isReady) {
      await this.init();
    }

    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    return this.enqueueOp(() => this.executeSearchInternal(fen, options));
  }

  private async executeSearchInternal(
    fen: string,
    options: {
      depth?: number;
      timeMs?: number;
      multiPv?: number;
      onInfo?: (info: EngineInfo) => void;
      onMultiPvUpdate?: (lines: EngineInfo[]) => void;
      signal?: AbortSignal;
    }
  ): Promise<EngineAnalysisResult> {
    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    if (!this.isReady || !this.worker) {
      await this.init();
    }

    // Wait for any previous aborted/active search to emit readyok before starting a new search
    if (this.isSearching || this.activeStopPromise) {
      await this.stopInternal();
    }

    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const targetDepth = options.depth || this.activeConfig.depth;
    const timeLimit = options.timeMs ?? this.activeConfig.timeLimitMs;
    const targetMultiPv = Math.max(1, options.multiPv || this.activeConfig.multiPv || 1);

    if (this.appliedMultiPv !== targetMultiPv) {
      this.sendCommand(`setoption name MultiPV value ${targetMultiPv}`);
      this.appliedMultiPv = targetMultiPv;
      this.sendCommand('isready');
      await this.waitForLine('readyok', 3000);
    }

    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const requestId = ++this.currentRequestId;
    this.isSearching = true;

    const fenTokens = fen.split(' ');
    const sideToMove: PieceColor = fenTokens[1] === 'b' ? 'b' : 'w';

    this.sendCommand(`position fen ${fen}`);

    let goCmd = `go depth ${targetDepth}`;
    if (timeLimit && timeLimit > 0) {
      goCmd += ` movetime ${timeLimit}`;
    }
    this.sendCommand(goCmd);

    return new Promise<EngineAnalysisResult>((resolve, reject) => {
      const exactMultiPvLines = new Map<number, EngineInfo>();
      const fallbackMultiPvLines = new Map<number, EngineInfo>();
      let topInfo: EngineInfo | null = null;
      let lastInfoEmitAt = 0;
      let lastMultiPvEmitAt = 0;
      const minLiveDisplayDepth = Math.min(10, targetDepth);

      const buildSortedLines = (): EngineInfo[] => {
        const merged = new Map<number, EngineInfo>();
        for (const [k, v] of fallbackMultiPvLines) {
          merged.set(k, v);
        }
        for (const [k, v] of exactMultiPvLines) {
          const fb = fallbackMultiPvLines.get(k);
          if (!fb || v.depth >= fb.depth) {
            merged.set(k, v);
          }
        }
        return Array.from(merged.values()).sort((a, b) => a.multipv - b.multipv);
      };

      const onAbort = () => {
        cleanup();
        // Keep isSearching=true so the next queued search calls stopInternal() and waits for readyok
        if (this.worker && this.isSearching) {
          this.sendCommand('stop');
        }
        reject(new DOMException('Aborted', 'AbortError'));
      };

      if (options.signal) {
        options.signal.addEventListener('abort', onAbort, { once: true });
      }

      const listener = (line: string) => {
        if (requestId !== this.currentRequestId) {
          cleanup();
          return;
        }

        if (line.startsWith('info ')) {
          const info = UciParser.parseInfoLine(line);
          if (info) {
            if (info.isBound) {
              fallbackMultiPvLines.set(info.multipv, info);
            } else {
              exactMultiPvLines.set(info.multipv, info);
            }

            // Only emit exact (non-bound) scores to live UI to avoid aspiration fail-high/low spikes.
            // Skip noisy shallow depths (< 10) unless forced mate or reaching targetDepth.
            const isDisplayEligible =
              !info.isBound &&
              (info.depth >= minLiveDisplayDepth ||
                info.depth >= targetDepth ||
                info.score.type === 'mate');

            if (info.multipv === 1 && (!info.isBound || !topInfo || info.depth > topInfo.depth)) {
              if (!info.isBound || !topInfo) {
                topInfo = info;
              }
              if (isDisplayEligible) {
                const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
                if (now - lastInfoEmitAt >= 250 || info.depth >= targetDepth || info.score.type === 'mate') {
                  lastInfoEmitAt = now;
                  options.onInfo?.(info);
                  if (options.onMultiPvUpdate) {
                    lastMultiPvEmitAt = now;
                    options.onMultiPvUpdate(buildSortedLines());
                  }
                }
              }
            } else if (
              options.onMultiPvUpdate &&
              !info.isBound &&
              info.multipv <= targetMultiPv &&
              info.depth >= minLiveDisplayDepth
            ) {
              const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
              if (now - lastMultiPvEmitAt >= 250) {
                lastMultiPvEmitAt = now;
                options.onMultiPvUpdate(buildSortedLines());
              }
            }
          }
          return;
        }

        if (line.startsWith('bestmove ')) {
          cleanup();
          this.isSearching = false;

          const parsed = UciParser.parseBestMoveLine(line);
          const sortedLines = buildSortedLines();
          const line1 = sortedLines.find((l) => l.multipv === 1) || topInfo;

          const bestMove = parsed?.bestMove || (line1?.pv?.[0] ?? '');
          let score = line1?.score || { type: 'cp', value: 0 };
          if (score.type === 'mate' && score.value === 0) {
            score = { type: 'mate', value: -0 };
          }
          const normalizedScore = normalizeToWhitePerspective(score, sideToMove);

          if (line1) {
            options.onInfo?.(line1);
          }
          if (sortedLines.length > 0) {
            options.onMultiPvUpdate?.(sortedLines);
          }

          const result: EngineAnalysisResult = {
            fen,
            sideToMove,
            bestMove,
            ponder: parsed?.ponder,
            score,
            normalizedScore,
            depth: line1?.depth || targetDepth,
            requestedDepth: targetDepth,
            requestedMultiPv: targetMultiPv,
            nodes: line1?.nodes,
            nps: line1?.nps,
            timeMs: line1?.time,
            principalVariation: line1?.pv || (bestMove ? [bestMove] : []),
            multiPvLines: sortedLines.length > 0 ? sortedLines : line1 ? [line1] : [],
          };

          resolve(result);
        }
      };

      const cleanup = () => {
        this.lineListeners.delete(listener);
        if (options.signal) {
          options.signal.removeEventListener('abort', onAbort);
        }
      };

      this.lineListeners.add(listener);
    });
  }

  public async stop(): Promise<void> {
    if (!this.worker) return;
    if (!this.isSearching && !this.activeStopPromise) return;
    return this.stopInternal();
  }

  private async stopInternal(): Promise<void> {
    if (!this.worker) {
      this.isSearching = false;
      return;
    }
    if (!this.isSearching && !this.activeStopPromise) return;
    if (this.activeStopPromise) return this.activeStopPromise;

    this.activeStopPromise = new Promise<void>((resolve) => {
      let resolved = false;
      const done = (timedOut = false) => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timer);
        this.lineListeners.delete(listener);
        this.isSearching = false;
        this.activeStopPromise = null;

        if (timedOut) {
          console.warn('[StockfishClient] Stop timed out; recycling worker.');
          this.resetWorkerState();
        }
        resolve();
      };

      const timer = setTimeout(() => done(true), 2500);

      const listener = (line: string) => {
        if (line.includes('readyok')) {
          done(false);
        }
      };

      this.lineListeners.add(listener);
      this.sendCommand('stop');
      this.sendCommand('isready');
    });

    return this.activeStopPromise;
  }

  public destroy(): void {
    this.lineListeners.clear();
    this.resetWorkerState();
  }
}
