import { Chess } from 'chess.js';
import { EngineScore, PieceColor } from './types';

/**
 * Helper to determine if an EngineScore represents a negative value (including -0 for checkmate loss).
 */
export function isNegativeScore(score: EngineScore): boolean {
  return score.value < 0 || Object.is(score.value, -0);
}

/**
 * Normalizes an engine score from the side-to-move's perspective
 * into standard White's perspective (positive = White winning, negative = Black winning).
 */
export function normalizeToWhitePerspective(score: EngineScore, sideToMove: PieceColor): EngineScore {
  if (sideToMove === 'w') {
    return { ...score };
  }
  const isNegZero = Object.is(score.value, -0);
  const isPosZero = Object.is(score.value, 0);
  let newVal = -score.value;
  if (isPosZero) newVal = -0;
  else if (isNegZero) newVal = 0;

  return {
    type: score.type,
    value: newVal,
  };
}

/**
 * Converts a White-perspective score to a specific player's perspective.
 */
export function toPlayerPerspective(whiteScore: EngineScore, playerColor: PieceColor): EngineScore {
  if (playerColor === 'w') {
    return { ...whiteScore };
  }
  const isNegZero = Object.is(whiteScore.value, -0);
  const isPosZero = Object.is(whiteScore.value, 0);
  let newVal = -whiteScore.value;
  if (isPosZero) newVal = -0;
  else if (isNegZero) newVal = 0;

  return {
    type: whiteScore.type,
    value: newVal,
  };
}

/**
 * Converts an EngineScore to a scalar numeric value in centipawns for comparisons.
 * Mate scores are converted into high magnitude values.
 */
export function scoreToNumeric(score: EngineScore): number {
  if (score.type === 'cp') {
    return score.value;
  }
  const isNeg = isNegativeScore(score);
  const sign = isNeg ? -1 : 1;
  const distance = Math.abs(score.value);
  return sign * (30000 - Math.min(distance, 100) * 100);
}

/**
 * Compares two White-perspective scores.
 * Returns > 0 if a is better for White, < 0 if b is better for White, 0 if equal.
 */
export function compareScores(a: EngineScore, b: EngineScore): number {
  return scoreToNumeric(a) - scoreToNumeric(b);
}

/**
 * Formats a score for display.
 */
export function formatScore(score: EngineScore, perspective: PieceColor = 'w'): string {
  const displayScore = perspective === 'w' ? score : toPlayerPerspective(score, 'b');

  if (displayScore.type === 'mate') {
    const isNeg = isNegativeScore(displayScore);
    const mateNum = Math.abs(displayScore.value);
    if (mateNum === 0) {
      return isNeg ? '-M0' : 'M0';
    }
    return isNeg ? `-M${mateNum}` : `M${mateNum}`;
  }

  const cp = displayScore.value / 100;
  if (Math.abs(cp) < 0.005) {
    return '0.0';
  }
  return cp > 0 ? `+${cp.toFixed(1)}` : cp.toFixed(1);
}

/**
 * Converts a centipawn score to Win Probability (0 to 100) using the standard Lichess/Chess.com sigmoid model.
 * WP(cp) = 100 / (1 + exp(-0.00368208 * cp))
 */
export function evaluationToWinProbability(whiteScore: EngineScore, player: PieceColor = 'w'): number {
  const score = player === 'w' ? whiteScore : toPlayerPerspective(whiteScore, 'b');

  if (score.type === 'mate') {
    const isNeg = isNegativeScore(score);
    if (!isNeg) {
      return Math.max(99.0, 100 - Math.min(Math.abs(score.value) * 0.15, 1.0));
    } else {
      return Math.min(1.0, Math.max(0.0, Math.abs(score.value) * 0.15));
    }
  }

  const cp = score.value;
  const wp = 100 / (1 + Math.exp(-0.00368208 * cp));
  return Math.max(0, Math.min(100, wp));
}

/**
 * Calculates move accuracy (0% to 100%) from win probability loss.
 */
export function scoreLossToAccuracy(winProbBefore: number, winProbAfter: number): {
  winProbLoss: number;
  accuracy: number;
} {
  const winProbLoss = Math.max(0, winProbBefore - winProbAfter);
  if (winProbLoss <= 0.01) {
    return { winProbLoss: 0, accuracy: 100 };
  }

  const rawAccuracy = 103.1668 * Math.exp(-0.04354 * winProbLoss) - 3.1668;
  const accuracy = Math.round(Math.max(0, Math.min(100, rawAccuracy)) * 10) / 10;

  return {
    winProbLoss: Math.round(winProbLoss * 10) / 10,
    accuracy,
  };
}

/**
 * Calculates evaluation bar fill percentage for White (0% = Black winning, 50% = Equal, 100% = White winning).
 */
export function getEvaluationBarPercentage(whiteScore: EngineScore): number {
  if (whiteScore.type === 'mate') {
    const isNeg = isNegativeScore(whiteScore);
    return isNeg ? 2 : 98;
  }
  const cp = Math.max(-1000, Math.min(1000, whiteScore.value));
  const sigmoid = 1 / (1 + Math.exp(-0.004 * cp));
  return 5 + sigmoid * 90;
}

/**
 * Computes captured pieces and net material balance from a FEN string for PlayerHeader display.
 */
export function getMaterialInfoFromFen(fen: string): {
  capturedByWhite: string[]; // black pieces captured
  capturedByBlack: string[]; // white pieces captured
  whiteAdvantage: number; // > 0 means White ahead, < 0 means Black ahead
} {
  const placement = fen.split(' ')[0] || '';
  const initialCounts: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const order = ['q', 'r', 'b', 'n', 'p'] as const;

  const whiteOnBoard: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };
  const blackOnBoard: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };

  for (const ch of placement) {
    const lower = ch.toLowerCase();
    if (!(lower in initialCounts)) continue;
    if (ch >= 'A' && ch <= 'Z') {
      whiteOnBoard[lower]++;
    } else {
      blackOnBoard[lower]++;
    }
  }

  const capturedByWhite: string[] = [];
  const capturedByBlack: string[] = [];
  let whitePts = 0;
  let blackPts = 0;

  for (const piece of order) {
    whitePts += whiteOnBoard[piece] * values[piece];
    blackPts += blackOnBoard[piece] * values[piece];

    const blackMissing = Math.max(0, initialCounts[piece] - blackOnBoard[piece]);
    for (let i = 0; i < blackMissing; i++) capturedByWhite.push(piece);

    const whiteMissing = Math.max(0, initialCounts[piece] - whiteOnBoard[piece]);
    for (let i = 0; i < whiteMissing; i++) capturedByBlack.push(piece);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whitePts - blackPts,
  };
}

/**
 * Converts a UCI move list starting from a FEN into human-readable SAN notation with move numbers.
 */
export function formatUciPvToSan(
  fen: string,
  uciMoves: string[],
  maxMoves = 8
): Array<{ uci: string; san: string; moveLabel: string }> {
  if (!uciMoves || uciMoves.length === 0) return [];

  const result: Array<{ uci: string; san: string; moveLabel: string }> = [];
  try {
    const chess = new Chess(fen);
    const fenParts = fen.split(' ');
    let moveNum = parseInt(fenParts[5] || '1', 10) || 1;
    let turn: PieceColor = fenParts[1] === 'b' ? 'b' : 'w';

    const limit = Math.min(maxMoves, uciMoves.length);
    for (let i = 0; i < limit; i++) {
      const uci = uciMoves[i];
      if (!uci || uci.length < 4) break;
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci[4].toLowerCase() : undefined;

      const moved = chess.move({
        from: from as any,
        to: to as any,
        promotion: promotion as any,
      });

      if (!moved) break;

      const prefix =
        turn === 'w'
          ? `${moveNum}. `
          : i === 0
          ? `${moveNum}... `
          : '';

      result.push({
        uci,
        san: moved.san,
        moveLabel: `${prefix}${moved.san}`,
      });

      if (turn === 'b') {
        moveNum++;
        turn = 'w';
      } else {
        turn = 'b';
      }
    }
  } catch {
    return uciMoves.slice(0, maxMoves).map((uci) => ({
      uci,
      san: uci,
      moveLabel: uci,
    }));
  }

  return result;
}
