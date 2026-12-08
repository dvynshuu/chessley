import { StockfishClient, canUseMultiThreadedWasm } from './StockfishClient';
import {
  EngineConfig,
  ENGINE_PRESETS,
  EngineMode,
  EngineAnalysisResult,
  EngineInfo,
} from './EngineTypes';

export class EngineManager {
  private static instance: EngineManager | null = null;

  // Dedicated multi-threaded client for zero-contention live UI exploration
  private interactiveClient: StockfishClient;

  // Background worker pool for parallel whole-game analysis
  private backgroundPool: StockfishClient[] = [];
  private poolSize: number;
  private idleWorkers: StockfishClient[] = [];
  private waitQueue: Array<(worker: StockfishClient) => void> = [];

  private currentConfig: EngineConfig = { ...ENGINE_PRESETS.max };
  private activeInteractiveAbortController: AbortController | null = null;
  private activePrefetchAbortController: AbortController | null = null;

  private interactiveInitPromise: Promise<void> | null = null;
  private poolInitPromise: Promise<void> | null = null;
  private isInteractiveReady = false;
  private isPoolReady = false;

  private constructor() {
    const cores =
      typeof navigator !== 'undefined' && navigator.hardwareConcurrency
        ? navigator.hardwareConcurrency
        : 4;
    const deviceMemGb =
      typeof navigator !== 'undefined' && (navigator as any).deviceMemory
        ? (navigator as any).deviceMemory
        : 8;

    const isLowMemory = deviceMemGb <= 4;
    const interactiveThreads = Math.min(4, Math.max(2, Math.floor(cores / 2)));

    this.interactiveClient = new StockfishClient({
      multiThreaded: canUseMultiThreadedWasm(),
      threads: interactiveThreads,
      maxHashMb: isLowMemory ? 48 : 96,
    });

    // At least 2 background workers, up to 4 on >= 8 core machines
    this.poolSize = Math.min(4, Math.max(2, Math.floor(cores / 2)));
    const bgMaxHash = isLowMemory ? 24 : 48;
    for (let i = 0; i < this.poolSize; i++) {
      this.backgroundPool.push(
        new StockfishClient({
          multiThreaded: false,
          maxHashMb: bgMaxHash,
        })
      );
    }
  }

  public static getInstance(): EngineManager {
    if (!EngineManager.instance) {
      EngineManager.instance = new EngineManager();
    }
    return EngineManager.instance;
  }

  public getWorkerCount(): number {
    return this.backgroundPool.length + 1;
  }

  public isMultiThreaded(): boolean {
    return this.interactiveClient.multiThreaded;
  }

  public async ensureInteractiveReady(): Promise<void> {
    if (this.isInteractiveReady) return;
    if (this.interactiveInitPromise) return this.interactiveInitPromise;

    this.interactiveInitPromise = (async () => {
      await this.interactiveClient.init();
      await this.interactiveClient.applyConfig(this.currentConfig);
      this.isInteractiveReady = true;
    })().finally(() => {
      this.interactiveInitPromise = null;
    });

    return this.interactiveInitPromise;
  }

  public async ensurePoolReady(): Promise<void> {
    if (this.isPoolReady) return;
    if (this.poolInitPromise) return this.poolInitPromise;

    this.poolInitPromise = (async () => {
      await Promise.all(
        this.backgroundPool.map(async (worker) => {
          await worker.init();
          await worker.applyConfig({ ...this.currentConfig, multiPv: 1 });
        })
      );
      this.idleWorkers = [...this.backgroundPool];
      this.isPoolReady = true;
    })().finally(() => {
      this.poolInitPromise = null;
    });

    return this.poolInitPromise;
  }

  public async initialize(): Promise<void> {
    await Promise.all([this.ensureInteractiveReady(), this.ensurePoolReady()]);
  }

  public async setMode(mode: EngineMode, customConfig?: Partial<EngineConfig>): Promise<void> {
    const base = ENGINE_PRESETS[mode];
    this.currentConfig = {
      ...base,
      ...customConfig,
    };

    const tasks: Promise<void>[] = [];
    if (this.isInteractiveReady) {
      tasks.push(this.interactiveClient.applyConfig(this.currentConfig));
    }
    if (this.isPoolReady) {
      tasks.push(
        ...this.backgroundPool.map((worker) =>
          worker.applyConfig({ ...this.currentConfig, multiPv: 1 })
        )
      );
    }
    await Promise.all(tasks);
  }

  public async newGame(includeInteractive = false): Promise<void> {
    const tasks: Promise<void>[] = [];
    if (includeInteractive && this.isInteractiveReady) {
      tasks.push(this.interactiveClient.newGame());
    }
    if (this.isPoolReady) {
      tasks.push(...this.backgroundPool.map((worker) => worker.newGame()));
    }
    await Promise.all(tasks);
  }

  public getConfig(): EngineConfig {
    return { ...this.currentConfig };
  }

  public cancelPrefetch(): void {
    if (this.activePrefetchAbortController) {
      this.activePrefetchAbortController.abort();
      this.activePrefetchAbortController = null;
    }
  }

  /**
   * Analyzes a position interactively on the dedicated multi-threaded worker.
   * Cancels any active interactive search or background prefetch immediately.
   */
  public async analyzeInteractive(
    fen: string,
    options: {
      depth?: number;
      timeMs?: number;
      multiPv?: number;
      onInfo?: (info: EngineInfo) => void;
      onMultiPvUpdate?: (lines: EngineInfo[]) => void;
    } = {}
  ): Promise<EngineAnalysisResult> {
    this.cancelPrefetch();

    if (this.activeInteractiveAbortController) {
      this.activeInteractiveAbortController.abort();
    }

    const controller = new AbortController();
    this.activeInteractiveAbortController = controller;
    const signal = controller.signal;

    await this.ensureInteractiveReady();
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    try {
      return await this.interactiveClient.analyzePosition(fen, {
        depth: options.depth || this.currentConfig.depth,
        timeMs: options.timeMs ?? Math.max(this.currentConfig.timeLimitMs || 1500, 2200),
        multiPv: options.multiPv || this.currentConfig.multiPv || 1,
        onInfo: options.onInfo,
        onMultiPvUpdate: options.onMultiPvUpdate,
        signal,
      });
    } finally {
      if (this.activeInteractiveAbortController === controller) {
        this.activeInteractiveAbortController = null;
      }
    }
  }

  /**
   * Low-priority speculative pre-evaluation for the next ply when interactive worker is idle.
   */
  public async prefetchInteractive(
    fen: string,
    options: { depth?: number; timeMs?: number; multiPv?: number } = {}
  ): Promise<EngineAnalysisResult | null> {
    if (this.activeInteractiveAbortController) {
      return null;
    }

    this.cancelPrefetch();
    const controller = new AbortController();
    this.activePrefetchAbortController = controller;

    try {
      await this.ensureInteractiveReady();
      if (controller.signal.aborted || this.activeInteractiveAbortController) {
        return null;
      }

      return await this.interactiveClient.analyzePosition(fen, {
        depth: options.depth || this.currentConfig.depth,
        timeMs: options.timeMs ?? 1200,
        multiPv: options.multiPv || 3,
        signal: controller.signal,
      });
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.debug('[EngineManager] Prefetch skipped:', err?.message);
      }
      return null;
    } finally {
      if (this.activePrefetchAbortController === controller) {
        this.activePrefetchAbortController = null;
      }
    }
  }

  private acquireWorker(signal?: AbortSignal): Promise<StockfishClient> {
    if (signal?.aborted) {
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    }

    if (this.idleWorkers.length > 0) {
      const worker = this.idleWorkers.pop()!;
      return Promise.resolve(worker);
    }

    return new Promise<StockfishClient>((resolve, reject) => {
      const onAbort = () => {
        const index = this.waitQueue.indexOf(deliverWorker);
        if (index !== -1) {
          this.waitQueue.splice(index, 1);
        }
        reject(new DOMException('Aborted', 'AbortError'));
      };

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }

      const deliverWorker = (worker: StockfishClient) => {
        if (signal) {
          signal.removeEventListener('abort', onAbort);
        }
        if (signal?.aborted) {
          this.releaseWorker(worker);
          reject(new DOMException('Aborted', 'AbortError'));
        } else {
          resolve(worker);
        }
      };

      this.waitQueue.push(deliverWorker);
    });
  }

  private releaseWorker(worker: StockfishClient): void {
    if (this.waitQueue.length > 0) {
      const next = this.waitQueue.shift()!;
      next(worker);
    } else {
      this.idleWorkers.push(worker);
    }
  }

  public async analyzeBackground(
    fen: string,
    options: {
      depth?: number;
      timeMs?: number;
      multiPv?: number;
      onInfo?: (info: EngineInfo) => void;
      signal?: AbortSignal;
    } = {}
  ): Promise<EngineAnalysisResult> {
    await this.ensurePoolReady();

    const worker = await this.acquireWorker(options.signal);

    try {
      return await worker.analyzePosition(fen, {
        depth: options.depth || this.currentConfig.depth,
        timeMs: options.timeMs,
        multiPv: options.multiPv || 1,
        onInfo: options.onInfo,
        signal: options.signal,
      });
    } catch (err) {
      if (options.signal?.aborted) {
        await worker.stop().catch(() => {});
      }
      throw err;
    } finally {
      this.releaseWorker(worker);
    }
  }

  public stopInteractive(): void {
    this.cancelPrefetch();
    if (this.activeInteractiveAbortController) {
      this.activeInteractiveAbortController.abort();
      this.activeInteractiveAbortController = null;
    }
    this.interactiveClient.stop().catch(() => {});
  }

  public stopBackground(): void {
    for (const worker of this.backgroundPool) {
      worker.stop().catch(() => {});
    }
    this.waitQueue = [];
  }

  public stop(): void {
    this.stopInteractive();
    this.stopBackground();
  }

  public destroy(): void {
    this.stop();
    this.interactiveClient.destroy();
    for (const worker of this.backgroundPool) {
      worker.destroy();
    }
    this.backgroundPool = [];
    this.idleWorkers = [];
    this.isInteractiveReady = false;
    this.isPoolReady = false;
    EngineManager.instance = null;
  }
}
