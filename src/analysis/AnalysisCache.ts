import { get as idbGet, set as idbSet, clear as idbClear } from 'idb-keyval';
import { EngineAnalysisResult } from '../engine/stockfish/EngineTypes';

export class AnalysisCache {
  private static instance: AnalysisCache | null = null;
  private memoryLru = new Map<string, EngineAnalysisResult>();
  private readonly MAX_MEMORY_ITEMS = 2000;
  private readonly ENGINE_VERSION = 'sf19_v3';

  public static getInstance(): AnalysisCache {
    if (!AnalysisCache.instance) {
      AnalysisCache.instance = new AnalysisCache();
    }
    return AnalysisCache.instance;
  }

  public static normalizeFenKey(fen: string): string {
    const tokens = fen.trim().split(/\s+/);
    return tokens.length >= 4 ? tokens.slice(0, 4).join(' ') : fen.trim();
  }

  private makeKey(fen: string): string {
    return `${this.ENGINE_VERSION}_${AnalysisCache.normalizeFenKey(fen)}`;
  }

  private isSatisfied(
    cached: EngineAnalysisResult,
    minDepth: number,
    minMultiPv: number
  ): boolean {
    const actualDepth = cached.depth || 0;
    const requestedDepth = cached.requestedDepth || 0;
    const depthOk =
      actualDepth >= minDepth ||
      (requestedDepth >= minDepth && actualDepth >= Math.min(15, minDepth));

    const multiPvCount = cached.multiPvLines?.length || 1;
    const isTerminal = cached.depth >= 99 || cached.bestMove === '';
    const multiPvOk = isTerminal || multiPvCount >= minMultiPv;

    return depthOk && multiPvOk;
  }

  /**
   * Synchronous O(1) memory LRU lookup for 0ms UI navigation.
   */
  public getSync(
    fen: string,
    minDepth: number,
    minMultiPv = 1
  ): EngineAnalysisResult | null {
    const key = this.makeKey(fen);
    const cached = this.memoryLru.get(key);
    if (!cached) return null;

    if (this.isSatisfied(cached, minDepth, minMultiPv)) {
      this.memoryLru.delete(key);
      this.memoryLru.set(key, cached);
      return cached;
    }
    return null;
  }

  /**
   * Returns any cached evaluation in memory regardless of depth for instant preview.
   */
  public getBestAvailableSync(fen: string): EngineAnalysisResult | null {
    const key = this.makeKey(fen);
    return this.memoryLru.get(key) || null;
  }

  public async get(
    fen: string,
    minDepth: number,
    minMultiPv = 1
  ): Promise<EngineAnalysisResult | null> {
    const syncHit = this.getSync(fen, minDepth, minMultiPv);
    if (syncHit) return syncHit;

    const key = this.makeKey(fen);
    try {
      const stored = await idbGet<EngineAnalysisResult>(key);
      if (stored && this.isSatisfied(stored, minDepth, minMultiPv)) {
        this.addToMemory(key, stored);
        return stored;
      }
    } catch {
      // Ignore IDB errors in restricted environments
    }

    return null;
  }

  public async set(
    fen: string,
    requestedDepth: number,
    result: EngineAnalysisResult
  ): Promise<void> {
    const key = this.makeKey(fen);
    const toStore: EngineAnalysisResult =
      result.requestedDepth !== undefined
        ? result
        : { ...result, requestedDepth };

    const existing = this.memoryLru.get(key);
    if (existing) {
      const existingMultiPv = existing.multiPvLines?.length || 1;
      const incomingMultiPv = toStore.multiPvLines?.length || 1;
      const existingRank = existing.depth * 10 + existingMultiPv;
      const incomingRank = toStore.depth * 10 + incomingMultiPv;
      if (existingRank > incomingRank && existing.depth > requestedDepth) {
        return;
      }
    }

    this.addToMemory(key, toStore);

    try {
      await idbSet(key, toStore);
    } catch {
      // Fallback gracefully if IDB quota exceeded
    }
  }

  private addToMemory(key: string, result: EngineAnalysisResult): void {
    if (this.memoryLru.has(key)) {
      this.memoryLru.delete(key);
    } else if (this.memoryLru.size >= this.MAX_MEMORY_ITEMS) {
      const oldestKey = this.memoryLru.keys().next().value;
      if (oldestKey) {
        this.memoryLru.delete(oldestKey);
      }
    }
    this.memoryLru.set(key, result);
  }

  public async clear(): Promise<void> {
    this.memoryLru.clear();
    try {
      await idbClear();
    } catch {
      // Ignore
    }
  }
}
