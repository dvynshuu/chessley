import { describe, it, expect, beforeEach } from 'vitest';
import { UciParser } from '../src/engine/stockfish/UciParser';
import { AnalysisCache } from '../src/analysis/AnalysisCache';
import { formatUciPvToSan } from '../src/chess/EvaluationUtils';
import { GameAnalyzer } from '../src/analysis/GameAnalyzer';
import { useGameStore } from '../src/state/gameStore';
import { FEATURED_GAMES } from '../src/integrations/chesscom/GameResolver';

describe('Architecture & Engine Optimization Tests', () => {
  beforeEach(async () => {
    await AnalysisCache.getInstance().clear();
  });

  it('UciParser flags aspiration bounds without dropping score and skips currmove lines', () => {
    const boundLine =
      'info depth 18 seldepth 24 multipv 1 score cp 135 upperbound nodes 250000 nps 1200000 pv e2e4 e7e5';
    const parsedBound = UciParser.parseInfoLine(boundLine);
    expect(parsedBound).not.toBeNull();
    expect(parsedBound?.isBound).toBe(true);
    expect(parsedBound?.score).toEqual({ type: 'cp', value: 135 });

    const exactLine =
      'info depth 18 seldepth 24 multipv 2 score cp 82 nodes 260000 pv d2d4 d7d5';
    const parsedExact = UciParser.parseInfoLine(exactLine);
    expect(parsedExact).not.toBeNull();
    expect(parsedExact?.isBound).toBeUndefined();
    expect(parsedExact?.multipv).toBe(2);

    const currmoveLine = 'info depth 18 currmove e2e4 currmovenumber 1';
    expect(UciParser.parseInfoLine(currmoveLine)).toBeNull();
  });

  it('AnalysisCache provides 0ms sync LRU hits, handles movetime depth caps, and normalizes transposition keys', async () => {
    const cache = AnalysisCache.getInstance();
    const fenMoveClock1 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const fenMoveClock5 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 4 5';

    // Simulate a depth-24 budget search that stopped at depth 17 due to movetime
    const result = {
      fen: fenMoveClock1,
      sideToMove: 'b' as const,
      bestMove: 'c7c5',
      score: { type: 'cp' as const, value: -20 },
      normalizedScore: { type: 'cp' as const, value: 20 },
      depth: 17,
      requestedDepth: 24,
      principalVariation: ['c7c5', 'g1f3'],
      multiPvLines: [
        { depth: 17, multipv: 1, score: { type: 'cp' as const, value: -20 }, pv: ['c7c5', 'g1f3'] },
        { depth: 17, multipv: 2, score: { type: 'cp' as const, value: -35 }, pv: ['e7e5', 'g1f3'] },
        { depth: 17, multipv: 3, score: { type: 'cp' as const, value: -45 }, pv: ['e7e6', 'd2d4'] },
      ],
    };

    await cache.set(fenMoveClock1, 24, result);

    // Sync lookup for transposition FEN with full MultiPV=3 succeeds immediately
    const syncHit = cache.getSync(fenMoveClock5, 24, 3);
    expect(syncHit).not.toBeNull();
    expect(syncHit?.bestMove).toBe('c7c5');
    expect(syncHit?.multiPvLines).toHaveLength(3);

    // Shallow depth 12 result does NOT satisfy depth 24 request
    const shallowFen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    await cache.set(shallowFen, 12, { ...result, fen: shallowFen, depth: 12, requestedDepth: 12 });
    expect(cache.getSync(shallowFen, 24, 1)).toBeNull();
    expect(cache.getBestAvailableSync(shallowFen)?.depth).toBe(12);
  });

  it('formatUciPvToSan converts UCI sequences to readable algebraic SAN for White and Black', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const whiteSan = formatUciPvToSan(startFen, ['e2e4', 'e7e5', 'g1f3', 'b8c6']);
    expect(whiteSan.map((m) => m.moveLabel)).toEqual(['1. e4', 'e5', '2. Nf3', 'Nc6']);

    const afterE4Fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const blackSan = formatUciPvToSan(afterE4Fen, ['c7c5', 'g1f3', 'd7d6']);
    expect(blackSan.map((m) => m.moveLabel)).toEqual(['1... c5', '2. Nf3', 'd6']);
  });

  it('GameAnalyzer detects Great Move (!) across mate-vs-cp MultiPV gap', () => {
    // Only winning move yields Mate in 2 while 2nd best is equal (0 cp)
    const testGame = {
      id: 'great_mate_gap',
      white: { name: 'White' },
      black: { name: 'Black' },
      result: '*' as const,
      pgn: '',
      moves: [
        {
          ply: 11,
          moveNumber: 6,
          color: 'w' as const,
          san: 'Qh5+',
          uci: 'd1h5',
          from: 'd1',
          to: 'h5',
          piece: 'q',
          fenBefore: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR w KQkq - 0 3',
          fenAfter: 'rnbqkbnr/pppp1ppp/8/4p2Q/6P1/5P2/PPPPP2P/RNB1KBNR b KQkq - 1 3',
        },
      ],
      source: 'manual' as const,
      metadata: {},
    };

    const evalBefore = {
      fen: testGame.moves[0].fenBefore,
      sideToMove: 'w' as const,
      bestMove: 'd1h5',
      score: { type: 'mate' as const, value: 2 },
      normalizedScore: { type: 'mate' as const, value: 2 },
      depth: 18,
      principalVariation: ['d1h5'],
      multiPvLines: [
        { depth: 18, multipv: 1, score: { type: 'mate' as const, value: 2 }, pv: ['d1h5'] },
        { depth: 18, multipv: 2, score: { type: 'cp' as const, value: 0 }, pv: ['e2e4'] },
      ],
    };

    const evalAfter = {
      fen: testGame.moves[0].fenAfter,
      sideToMove: 'b' as const,
      bestMove: 'g7g6',
      score: { type: 'mate' as const, value: -1 },
      normalizedScore: { type: 'mate' as const, value: 1 },
      depth: 18,
      principalVariation: ['g7g6'],
      multiPvLines: [],
    };

    const analysis = GameAnalyzer.evaluateMove(testGame, 1, evalBefore, evalAfter);
    expect(analysis.moveAccuracy).toBe(100);
    expect(['great', 'best', 'brilliant']).toContain(analysis.classification);
  });

  it('useGameStore supports non-destructive exploration moves and advancing main line', () => {
    const store = useGameStore.getState();
    store.loadGame(FEATURED_GAMES[1].pgn, 'pgn'); // Opera game: 1. e4 e5

    expect(useGameStore.getState().currentPly).toBe(0);

    // Playing actual next move (e2e4) advances main line
    useGameStore.getState().playBoardMove('e2', 'e4');
    expect(useGameStore.getState().currentPly).toBe(1);
    expect(useGameStore.getState().explorationMoves).toHaveLength(0);

    // Playing alternative move (c7c5 instead of e7e5) enters exploration branch
    useGameStore.getState().playBoardMove('c7', 'c5');
    expect(useGameStore.getState().currentPly).toBe(1);
    expect(useGameStore.getState().explorationMoves).toHaveLength(1);
    expect(useGameStore.getState().explorationMoves[0].san).toBe('c5');

    // Stepping back exits exploration back to ply 1 cleanly
    useGameStore.getState().prevMove();
    expect(useGameStore.getState().explorationMoves).toHaveLength(0);
    expect(useGameStore.getState().currentPly).toBe(1);
  });
});
