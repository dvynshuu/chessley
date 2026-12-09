import { Chess } from 'chess.js';
import { ChessMove, MoveAnalysis, MoveClassification } from './types';

export interface ClassificationConfig {
  inaccuracyThreshold: number; // Win prob loss > 5%
  mistakeThreshold: number; // Win prob loss > 12%
  blunderThreshold: number; // Win prob loss > 22%
  excellentThreshold: number; // Win prob loss <= 2.5%
  goodThreshold: number; // Win prob loss <= 5.0%
}

export const DEFAULT_CLASSIFICATION_CONFIG: ClassificationConfig = {
  inaccuracyThreshold: 5.0,
  mistakeThreshold: 12.0,
  blunderThreshold: 22.0,
  excellentThreshold: 2.5,
  goodThreshold: 5.0,
};

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_NAMES: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

/**
 * Checks if a move represents a genuine piece sacrifice (not a checkmate or routine pawn advance).
 */
export function isMaterialSacrifice(move: ChessMove): boolean {
  if (move.ply <= 4) return false;
  const movingPiece = move.piece.toLowerCase();
  if (movingPiece === 'k') return false;

  try {
    const movingPieceVal = PIECE_VALUES[movingPiece] || 0;
    const capturedPieceVal = move.captured ? PIECE_VALUES[move.captured.toLowerCase()] || 0 : 0;

    const chessAfter = new Chess(move.fenAfter);
    if (chessAfter.isCheckmate()) return false;

    const oppLegalMoves = chessAfter.moves({ verbose: true });

    // Only treat destination sacrifices for actual pieces (N, B, R, Q)
    if (movingPieceVal >= 3) {
      const legalCapturesOnTo = oppLegalMoves.filter((m) => m.to === move.to && m.captured);
      if (legalCapturesOnTo.length > 0) {
        const isDefendedByPlayer = chessAfter.isAttacked(move.to as any, move.color);

        // 1. Piece moved to an undefended square attacked by opponent with net material down
        if (!isDefendedByPlayer && movingPieceVal > capturedPieceVal) {
          return true;
        }

        // 2. Piece moved to a defended square where opponent can legally capture with a lower-value piece
        const hasCheaperCapture = legalCapturesOnTo.some(
          (m) => (PIECE_VALUES[m.piece.toLowerCase()] || 0) < movingPieceVal
        );
        if (hasCheaperCapture) {
          return true;
        }
      }
    }

    // 3. Quiet/tactical move leaving a heavy piece (Queen or Rook) completely hanging
    for (const om of oppLegalMoves) {
      if (om.captured && (om.captured === 'q' || om.captured === 'r')) {
        if (!chessAfter.isAttacked(om.to as any, move.color)) {
          return true;
        }
      }
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Classifies a move based on win probability loss, position context, and engine recommendation.
 */
export function classifyMove(
  move: ChessMove,
  playedUci: string,
  bestUci: string,
  winProbBefore: number,
  winProbAfter: number,
  winProbLoss: number,
  config: ClassificationConfig = DEFAULT_CLASSIFICATION_CONFIG,
  pvGapCp?: number,
  isBookMove?: boolean,
  pvGapWp?: number
): MoveClassification {
  const isExactBest = playedUci.toLowerCase() === bestUci.toLowerCase();
  const isBestMove = isExactBest || winProbLoss <= 0.2;

  // 1. Explicit Opening Book move
  if (isBookMove) {
    return 'book';
  }

  // 2. Brilliant move check:
  // Top engine move maintaining a strong/winning position (>= 50%) with a genuine piece sacrifice
  if (isBestMove && winProbAfter >= 50 && winProbLoss <= 0.5 && move.ply > 4) {
    if (isMaterialSacrifice(move)) {
      return 'brilliant';
    }
  }

  // 3. Great move check:
  // The only winning/saving move in a difficult or critical position (tactical singularity)
  const hasStrongSingularity =
    pvGapWp !== undefined
      ? pvGapWp >= 14.0
      : pvGapCp !== undefined && pvGapCp >= 150;

  if (
    isBestMove &&
    (hasStrongSingularity ||
      (winProbBefore <= 45 && winProbAfter >= 52 && winProbLoss <= 0.2 && move.ply > 6))
  ) {
    return 'great';
  }

  // 4. Missed win / Missed Opportunity:
  // Player had a decisive advantage (>= 70% win probability),
  // but dropped it by >= 20% or down to <= 55%
  if (winProbBefore >= 70 && (winProbLoss >= 20 || winProbAfter <= 55)) {
    return 'missed_win';
  }

  // 5. Best move
  if (isBestMove) {
    return 'best';
  }

  // 6. Excellent move
  if (winProbLoss <= config.excellentThreshold) {
    return 'excellent';
  }

  // 7. Good move
  if (winProbLoss <= config.goodThreshold) {
    return 'good';
  }

  // 8. Inaccuracy
  if (winProbLoss <= config.mistakeThreshold) {
    return 'inaccuracy';
  }

  // 9. Mistake
  if (winProbLoss <= config.blunderThreshold) {
    return 'mistake';
  }

  // 10. Blunder
  return 'blunder';
}

export interface ClassificationBadgeInfo {
  symbol: string;
  name: string;
  color: string;
  description: string;
}

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationBadgeInfo> = {
  brilliant: {
    symbol: '!!',
    name: 'Brilliant',
    color: '#1baca6',
    description: 'A spectacular move that sacrifices material to find the best continuation.',
  },
  great: {
    symbol: '!',
    name: 'Great',
    color: '#5c8bb0',
    description: 'The only strong move in a critical position.',
  },
  best: {
    symbol: '★',
    name: 'Best',
    color: '#96bc4b',
    description: 'The engine top recommendation.',
  },
  excellent: {
    symbol: '✓',
    name: 'Excellent',
    color: '#96bc4b',
    description: 'An excellent alternative move.',
  },
  good: {
    symbol: '✓',
    name: 'Good',
    color: '#95af8a',
    description: 'A solid move preserving the evaluation.',
  },
  inaccuracy: {
    symbol: '?!',
    name: 'Inaccuracy',
    color: '#f7c631',
    description: 'A minor error that concedes some advantage.',
  },
  mistake: {
    symbol: '?',
    name: 'Mistake',
    color: '#ffa459',
    description: 'A noticeable mistake that worsens the position.',
  },
  blunder: {
    symbol: '??',
    name: 'Blunder',
    color: '#fa412d',
    description: 'A serious error that throws away significant advantage.',
  },
  missed_win: {
    symbol: '✕',
    name: 'Miss',
    color: '#ff7769',
    description: 'Missed a clear tactical win or crushing advantage.',
  },
  book: {
    symbol: 'B',
    name: 'Book',
    color: '#a88865',
    description: 'Standard established opening theory.',
  },
};

/**
 * Generates authentic Chess.com-style Game Review coach commentary for an analyzed move.
 */
export function generateCoachComment(
  analysis: MoveAnalysis,
  movePiece?: string,
  openingName?: string
): { headline: string; detail: string } {
  const moveLabel = `${analysis.moveNumber}${analysis.color === 'w' ? '.' : '…'} ${analysis.san}`;
  const bestSan = analysis.bestMoveSan || analysis.bestMove;
  const pieceWord = movePiece ? PIECE_NAMES[movePiece.toLowerCase()] || 'piece' : 'piece';

  switch (analysis.classification) {
    case 'brilliant':
      return {
        headline: `${moveLabel} is Brilliant!!`,
        detail: `A fearless ${pieceWord} sacrifice that finds the sharpest winning continuation.`,
      };
    case 'great':
      return {
        headline: `${moveLabel} is a Great Move!`,
        detail: 'The only move that holds or seizes control in a sharp tactical position.',
      };
    case 'book':
      return {
        headline: `${moveLabel} is a Book Move`,
        detail: openingName
          ? `Established opening theory in the ${openingName}.`
          : 'Standard established opening theory.',
      };
    case 'best':
      return {
        headline: `${moveLabel} is the Best Move`,
        detail: `Top engine choice (${analysis.moveAccuracy}% accuracy).`,
      };
    case 'excellent':
      return {
        headline: `${moveLabel} is Excellent`,
        detail:
          bestSan && bestSan !== analysis.san
            ? `Strong move (${analysis.moveAccuracy}% accuracy). ${bestSan} was slightly sharper.`
            : `Maintains full control (${analysis.moveAccuracy}% accuracy).`,
      };
    case 'good':
      return {
        headline: `${moveLabel} is Good`,
        detail:
          bestSan && bestSan !== analysis.san
            ? `Solid practical move, though ${bestSan} was more accurate.`
            : 'Solid continuation.',
      };
    case 'inaccuracy':
      return {
        headline: `${moveLabel} is an Inaccuracy`,
        detail: bestSan
          ? `Concedes ${analysis.winProbabilityLoss}% win chance. ${bestSan} kept more pressure.`
          : `Concedes ${analysis.winProbabilityLoss}% win chance.`,
      };
    case 'mistake':
      return {
        headline: `${moveLabel} is a Mistake`,
        detail: bestSan
          ? `Drops ${analysis.winProbabilityLoss}% win probability. ${bestSan} was much stronger.`
          : `Drops ${analysis.winProbabilityLoss}% win probability.`,
      };
    case 'blunder':
      return {
        headline: `${moveLabel} is a Blunder`,
        detail: bestSan
          ? `Loses ${analysis.winProbabilityLoss}% win probability! ${bestSan} was critical here.`
          : `Severe error losing ${analysis.winProbabilityLoss}% win probability.`,
      };
    case 'missed_win':
      return {
        headline: `${moveLabel} Missed a Win`,
        detail: bestSan
          ? `Let a winning advantage slip away. ${bestSan} kept a decisive edge.`
          : 'Missed a clear winning continuation.',
      };
  }
}
