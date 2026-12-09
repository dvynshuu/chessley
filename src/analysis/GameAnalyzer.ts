import { ChessGame, MoveAnalysis, GameSummary, MoveClassification } from '../chess/types';
import { EngineAnalysisResult } from '../engine/stockfish/EngineTypes';
import {
  evaluationToWinProbability,
  normalizeToWhitePerspective,
  scoreLossToAccuracy,
  scoreToNumeric,
} from '../chess/EvaluationUtils';
import { classifyMove, DEFAULT_CLASSIFICATION_CONFIG } from '../chess/Classification';
import { OpeningBook } from '../chess/OpeningBook';
import { Chess } from 'chess.js';

function getNonKingPieceMaterial(fen: string): { totalPoints: number; hasQueens: boolean } {
  const boardPart = fen.split(' ')[0] || '';
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  let totalPoints = 0;
  let hasQueens = false;
  for (const ch of boardPart) {
    const lower = ch.toLowerCase();
    if (lower === 'q') hasQueens = true;
    totalPoints += values[lower] || 0;
  }
  return { totalPoints, hasQueens };
}

export class GameAnalyzer {
  /**
   * Evaluates a played move given the engine analysis of the position before and after.
   */
  public static evaluateMove(
    game: ChessGame,
    ply: number,
    evalBefore: EngineAnalysisResult,
    evalAfter: EngineAnalysisResult
  ): MoveAnalysis {
    const move = game.moves[ply - 1];
    const playerColor = move.color;

    // Both scores normalized to White perspective
    const bestScoreBefore = evalBefore.normalizedScore;
    const playedScoreAfter = evalAfter.normalizedScore;

    const playedUci = move.uci;
    const bestUci = evalBefore.bestMove;
    const isEngineBest = playedUci.toLowerCase() === bestUci.toLowerCase();

    // Win probability from the player's perspective
    const winProbBefore = evaluationToWinProbability(bestScoreBefore, playerColor);
    const winProbAfter = evaluationToWinProbability(playedScoreAfter, playerColor);

    let winProbLoss: number;
    let accuracy: number;

    if (isEngineBest) {
      winProbLoss = 0;
      accuracy = 100;
    } else {
      const res = scoreLossToAccuracy(winProbBefore, winProbAfter);
      winProbLoss = res.winProbLoss;
      accuracy = res.accuracy;
    }

    // Measure tactical singularity gap (centipawn & win-probability) between PV1 and PV2
    let pvGapCp: number | undefined;
    let pvGapWp: number | undefined;
    if (evalBefore.multiPvLines && evalBefore.multiPvLines.length >= 2) {
      const line1 = evalBefore.multiPvLines[0];
      const line2 = evalBefore.multiPvLines[1];
      if (line1 && line2) {
        pvGapCp = Math.abs(scoreToNumeric(line1.score) - scoreToNumeric(line2.score));
        const wp1 = evaluationToWinProbability(
          normalizeToWhitePerspective(line1.score, playerColor),
          playerColor
        );
        const wp2 = evaluationToWinProbability(
          normalizeToWhitePerspective(line2.score, playerColor),
          playerColor
        );
        pvGapWp = Math.max(0, wp1 - wp2);
      }
    }

    const isCheckmate = evalAfter.score.type === 'mate' && Math.abs(evalAfter.score.value) === 0;
    const isStandardStart = !game.metadata?.['FEN'];
    const isBookMove =
      isStandardStart &&
      !isCheckmate &&
      move.ply <= 24 &&
      winProbLoss <= 4.5 &&
      OpeningBook.isBookPosition(move.fenAfter);

    if (isBookMove) {
      winProbLoss = 0;
      accuracy = 100;
    }

    const classification = classifyMove(
      move,
      playedUci,
      bestUci,
      winProbBefore,
      winProbAfter,
      winProbLoss,
      DEFAULT_CLASSIFICATION_CONFIG,
      pvGapCp,
      isBookMove,
      pvGapWp
    );

    let bestMoveSan = bestUci;
    if (bestUci && bestUci.length >= 4) {
      try {
        const chess = new Chess(move.fenBefore);
        const from = bestUci.substring(0, 2);
        const to = bestUci.substring(2, 4);
        const promotion = bestUci.length > 4 ? bestUci[4] : undefined;
        const res = chess.move({ from: from as any, to: to as any, promotion: promotion as any });
        if (res) {
          bestMoveSan = res.san;
        }
      } catch {
        // Fallback to UCI
      }
    }

    return {
      ply,
      moveNumber: move.moveNumber,
      color: playerColor,
      san: move.san,
      uci: playedUci,
      fenBefore: move.fenBefore,
      fenAfter: move.fenAfter,
      bestScoreBefore,
      playedScoreAfter,
      bestMove: bestUci,
      bestMoveSan,
      principalVariation: evalBefore.principalVariation,
      winProbabilityBefore: Math.round(winProbBefore * 10) / 10,
      winProbabilityAfter: Math.round(winProbAfter * 10) / 10,
      winProbabilityLoss: winProbLoss,
      moveAccuracy: accuracy,
      classification,
      depth: Math.max(evalBefore.depth, evalAfter.depth),
      nodes: (evalBefore.nodes || 0) + (evalAfter.nodes || 0),
      timeMs: (evalBefore.timeMs || 0) + (evalAfter.timeMs || 0),
      analyzedAt: Date.now(),
      engineVersion: 'Stockfish 19',
    };
  }

  /**
   * Aggregates all move analyses into an overall GameSummary.
   */
  public static computeSummary(
    game: ChessGame,
    analyses: Record<number, MoveAnalysis>
  ): GameSummary {
    const emptyCounts = (): Record<MoveClassification, number> => ({
      brilliant: 0,
      great: 0,
      best: 0,
      excellent: 0,
      good: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0,
      missed_win: 0,
      book: 0,
    });

    const countsW = emptyCounts();
    const countsB = emptyCounts();

    const accuraciesW: number[] = [];
    const accuraciesB: number[] = [];

    const openingW: number[] = [];
    const openingB: number[] = [];
    const middleW: number[] = [];
    const middleB: number[] = [];
    const endW: number[] = [];
    const endB: number[] = [];

    const criticalMoments: number[] = [];
    let reachedEndgame = false;
    let leftOpening = false;

    for (const move of game.moves) {
      const a = analyses[move.ply];
      if (!a) continue;

      const isWhite = move.color === 'w';
      if (isWhite) {
        countsW[a.classification] = (countsW[a.classification] || 0) + 1;
        accuraciesW.push(a.moveAccuracy);
      } else {
        countsB[a.classification] = (countsB[a.classification] || 0) + 1;
        accuraciesB.push(a.moveAccuracy);
      }

      const mat = getNonKingPieceMaterial(move.fenBefore);
      if (!reachedEndgame && (mat.totalPoints <= 24 || (!mat.hasQueens && mat.totalPoints <= 32) || move.ply > 60)) {
        if (move.ply > 16) {
          reachedEndgame = true;
          leftOpening = true;
        }
      }
      if (!leftOpening && (move.ply > 20 || (a.classification !== 'book' && move.ply > 12))) {
        leftOpening = true;
      }

      if (reachedEndgame) {
        (isWhite ? endW : endB).push(a.moveAccuracy);
      } else if (!leftOpening) {
        (isWhite ? openingW : openingB).push(a.moveAccuracy);
      } else {
        (isWhite ? middleW : middleB).push(a.moveAccuracy);
      }

      // Critical moments: turning points (brilliant, great, missed_win, mistake, blunder)
      if (
        a.classification === 'brilliant' ||
        a.classification === 'great' ||
        a.classification === 'blunder' ||
        a.classification === 'mistake' ||
        a.classification === 'missed_win' ||
        a.winProbabilityLoss >= 15
      ) {
        criticalMoments.push(move.ply);
      }
    }

    const avg = (arr: number[], emptyVal = 100) =>
      arr.length === 0 ? emptyVal : Math.round((arr.reduce((s, x) => s + x, 0) / arr.length) * 10) / 10;

    return {
      whiteAccuracy: avg(accuraciesW, 100),
      blackAccuracy: avg(accuraciesB, 100),
      totalPlies: game.moves.length,
      classificationCounts: {
        w: countsW,
        b: countsB,
      },
      openingAccuracy: {
        w: avg(openingW, 0),
        b: avg(openingB, 0),
      },
      middlegameAccuracy: {
        w: avg(middleW, 0),
        b: avg(middleB, 0),
      },
      endgameAccuracy: {
        w: avg(endW, 0),
        b: avg(endB, 0),
      },
      criticalMoments,
    };
  }
}
