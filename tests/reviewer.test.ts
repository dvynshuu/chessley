import { describe, it, expect } from 'vitest';
import { ChessGameModel } from '../src/chess/ChessGame';
import { OpeningBook } from '../src/chess/OpeningBook';
import { classifyMove, isMaterialSacrifice, generateCoachComment } from '../src/chess/Classification';
import { getMaterialInfoFromFen } from '../src/chess/EvaluationUtils';
import { GameAnalyzer } from '../src/analysis/GameAnalyzer';
import { GameResolver, FEATURED_GAMES } from '../src/integrations/chesscom/GameResolver';
import { exportAnnotatedPgn, exportRawPgn } from '../src/chess/PgnParser';

describe('Chess.com Analyzer & Reviewer Logic', () => {
  it('OpeningBook detects ECO openings via FEN transpositions without PGN headers', () => {
    const model = new ChessGameModel(
      '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 *'
    );
    expect(model.game.eco).toBe('B90');
    expect(model.game.opening).toBe('Sicilian Defense: Najdorf');
    expect(OpeningBook.isBookPosition(model.getFenAtPly(model.totalPlies))).toBe(true);
  });

  it('GameAnalyzer classifies known opening moves as book with 100% accuracy', () => {
    const model = new ChessGameModel('1. c4 e6 *');
    const move1 = model.getMoveAtPly(1)!;
    const evalBefore = {
      fen: move1.fenBefore,
      sideToMove: 'w' as const,
      bestMove: 'e2e4',
      score: { type: 'cp' as const, value: 25 },
      normalizedScore: { type: 'cp' as const, value: 25 },
      depth: 18,
      principalVariation: ['e2e4'],
      multiPvLines: [],
    };
    const evalAfter = {
      fen: move1.fenAfter,
      sideToMove: 'b' as const,
      bestMove: 'e7e5',
      score: { type: 'cp' as const, value: -18 },
      normalizedScore: { type: 'cp' as const, value: 18 },
      depth: 18,
      principalVariation: ['e7e5'],
      multiPvLines: [],
    };

    const analysis = GameAnalyzer.evaluateMove(model.game, 1, evalBefore, evalAfter);
    expect(analysis.classification).toBe('book');
    expect(analysis.moveAccuracy).toBe(100);
  });

  it('isMaterialSacrifice detects Kasparov 24. Rxd4 and Morphy 16. Qb8+ without false positives on checkmates or pawns', () => {
    const kasparov = new ChessGameModel(FEATURED_GAMES[0].pgn);
    const rxd4 = kasparov.game.moves.find((m) => m.moveNumber === 24 && m.color === 'w');
    expect(rxd4?.san).toBe('Rxd4');
    expect(isMaterialSacrifice(rxd4!)).toBe(true);

    const opera = new ChessGameModel(FEATURED_GAMES[1].pgn);
    const qb8 = opera.game.moves.find((m) => m.moveNumber === 16 && m.color === 'w');
    expect(qb8?.san).toBe('Qb8+');
    expect(isMaterialSacrifice(qb8!)).toBe(true);

    const rd8Mate = opera.game.moves.find((m) => m.moveNumber === 17 && m.color === 'w');
    expect(rd8Mate?.san).toBe('Rd8#');
    expect(isMaterialSacrifice(rd8Mate!)).toBe(false);

    // Routine pawn push d4 attacked by e5 pawn should not be flagged as piece sacrifice
    const scandinavian = new ChessGameModel('1. e4 e5 2. Nf3 Nc6 3. d4 *');
    const d4Move = scandinavian.getMoveAtPly(5)!;
    expect(isMaterialSacrifice(d4Move)).toBe(false);
  });

  it('classifyMove does not falsely award Great Move when both PV1 and PV2 are already crushing', () => {
    const move = new ChessGameModel('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *').getMoveAtPly(6)!;
    const cls = classifyMove(
      move,
      move.uci,
      move.uci,
      99.8,
      99.8,
      0,
      undefined,
      400, // 2900cp vs 2500cp gap
      false,
      0.1 // win probability gap is tiny (< 14%)
    );
    expect(cls).toBe('best');
  });

  it('ChessGameModel extracts Chess.com clock annotations and rejects invalid PGNs', () => {
    const pgnWithClock = `[Event "Live Chess"]
[White "PlayerA"]
[Black "PlayerB"]
[Result "1-0"]

1. e4 {[%clk 0:09:59.4]} 1... e5 {[%clk 0:09:58.1]} 1-0`;

    const model = new ChessGameModel(pgnWithClock);
    expect(model.getMoveAtPly(1)?.clock).toBe('9:59');
    expect(model.getMoveAtPly(2)?.clock).toBe('9:58');

    expect(() => ChessGameModel.parsePgn('')).toThrow();
    expect(() => ChessGameModel.parsePgn('not a chess game at all')).toThrow();
  });

  it('computes material balance and captured pieces accurately from FEN', () => {
    // White has captured Black's Queen and a Knight (White +12 material)
    const fen = 'r1b1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const mat = getMaterialInfoFromFen(fen);
    expect(mat.capturedByWhite).toEqual(['q', 'n']);
    expect(mat.capturedByBlack).toEqual([]);
    expect(mat.whiteAdvantage).toBe(12);
  });

  it('parses Chess.com and Lichess URLs cleanly and escapes exported PGN headers', () => {
    expect(GameResolver.parseChessComUrl('https://www.chess.com/game/live/123456789')).toEqual({
      type: 'live',
      gameId: '123456789',
    });
    expect(GameResolver.parseChessComUrl('https://www.chess.com/member/hikaru')).toEqual({
      username: 'hikaru',
    });
    expect(GameResolver.parseLichessGameId('https://lichess.org/AbCdEfGh/black')).toBe('AbCdEfGh');

    const model = new ChessGameModel('1. e4 e5 *');
    model.game.white.name = 'Test "GM" User';
    const annotated = exportAnnotatedPgn(model.game, {});
    expect(annotated).toContain('[White "Test \\"GM\\" User"]');
    expect(exportRawPgn(model.game)).toContain('1. e4 e5 *');
  });

  it('generates clear coach commentary for analyzed moves', () => {
    const model = new ChessGameModel(FEATURED_GAMES[1].pgn);
    const qb8 = model.game.moves.find((m) => m.moveNumber === 16 && m.color === 'w')!;
    const comment = generateCoachComment(
      {
        ply: qb8.ply,
        moveNumber: 16,
        color: 'w',
        san: 'Qb8+',
        uci: 'b3b8',
        fenBefore: qb8.fenBefore,
        fenAfter: qb8.fenAfter,
        bestScoreBefore: { type: 'mate', value: 2 },
        playedScoreAfter: { type: 'mate', value: 1 },
        bestMove: 'b3b8',
        bestMoveSan: 'Qb8+',
        principalVariation: ['b3b8'],
        winProbabilityBefore: 99.8,
        winProbabilityAfter: 99.9,
        winProbabilityLoss: 0,
        moveAccuracy: 100,
        classification: 'brilliant',
        depth: 20,
        analyzedAt: Date.now(),
        engineVersion: 'Stockfish 19',
      },
      qb8.piece,
      model.game.opening
    );
    expect(comment.headline).toContain('Brilliant!!');
    expect(comment.detail).toContain('queen sacrifice');
  });
});
