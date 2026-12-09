import React, { useMemo } from 'react';
import { Cpu, Eye, RotateCcw } from 'lucide-react';
import { EngineAnalysisResult, EngineInfo, EngineMode } from '../../engine/stockfish/EngineTypes';
import { EngineScore, MoveAnalysis, PieceColor } from '../../chess/types';
import { CLASSIFICATION_META, generateCoachComment } from '../../chess/Classification';
import { ClassificationIcon } from '../chessboard/ClassificationIcon';
import {
  formatScore,
  formatUciPvToSan,
  normalizeToWhitePerspective,
} from '../../chess/EvaluationUtils';

interface EnginePanelProps {
  currentFen: string;
  activeScore?: EngineScore | null;
  interactiveResult: EngineAnalysisResult | null;
  interactiveInfo: EngineInfo | null;
  interactiveMultiPvLines: EngineInfo[];
  isEvaluating: boolean;
  isMultiThreaded?: boolean;
  currentMoveAnalysis?: MoveAnalysis | null;
  currentMovePiece?: string;
  openingName?: string;
  nextMoveAnalysis?: MoveAnalysis | null;
  engineMode: EngineMode;
  customDepth?: number;
  multiPvCount: number;
  onShowCoachBest?: () => void;
  onRetryMistake?: (ply: number) => void;
  onSetEngineMode: (mode: EngineMode) => void;
  onSetMultiPv: (count: number) => void;
  onPlayUciSequence?: (uciMoves: string[]) => void;
}

export const EnginePanel: React.FC<EnginePanelProps> = ({
  currentFen,
  activeScore,
  interactiveResult,
  interactiveInfo,
  interactiveMultiPvLines,
  isEvaluating,
  isMultiThreaded = false,
  currentMoveAnalysis,
  currentMovePiece,
  openingName,
  nextMoveAnalysis,
  engineMode,
  customDepth,
  multiPvCount,
  onShowCoachBest,
  onRetryMistake,
  onSetEngineMode,
  onSetMultiPv,
  onPlayUciSequence,
}) => {
  const sideToMove: PieceColor = currentFen.split(' ')[1] === 'b' ? 'b' : 'w';

  const depth =
    interactiveInfo?.depth ||
    interactiveResult?.depth ||
    nextMoveAnalysis?.depth ||
    currentMoveAnalysis?.depth ||
    0;

  const nodes =
    interactiveInfo?.nodes ||
    interactiveResult?.nodes ||
    nextMoveAnalysis?.nodes ||
    currentMoveAnalysis?.nodes ||
    0;

  const nps = interactiveInfo?.nps || interactiveResult?.nps || 0;

  const liveScore = useMemo(() => {
    if (activeScore) {
      return activeScore;
    }
    if (interactiveInfo?.score) {
      return normalizeToWhitePerspective(interactiveInfo.score, sideToMove);
    }
    if (interactiveResult?.normalizedScore) {
      return interactiveResult.normalizedScore;
    }
    if (currentMoveAnalysis?.playedScoreAfter) {
      return currentMoveAnalysis.playedScoreAfter;
    }
    if (nextMoveAnalysis?.bestScoreBefore) {
      return nextMoveAnalysis.bestScoreBefore;
    }
    return { type: 'cp' as const, value: 0 };
  }, [activeScore, interactiveInfo, interactiveResult, currentMoveAnalysis, nextMoveAnalysis, sideToMove]);

  const formattedLines = useMemo(() => {
    const rawLines: EngineInfo[] =
      interactiveMultiPvLines.length > 0
        ? interactiveMultiPvLines
        : interactiveInfo
        ? [interactiveInfo]
        : interactiveResult?.multiPvLines?.length
        ? interactiveResult.multiPvLines
        : nextMoveAnalysis?.principalVariation?.length
        ? [
            {
              depth: nextMoveAnalysis.depth,
              multipv: 1,
              score: nextMoveAnalysis.bestScoreBefore,
              pv: nextMoveAnalysis.principalVariation,
            },
          ]
        : [];

    const isAlreadyWhiteNormalized =
      interactiveMultiPvLines.length === 0 &&
      !interactiveInfo &&
      !interactiveResult?.multiPvLines?.length &&
      Boolean(nextMoveAnalysis);

    return rawLines.slice(0, multiPvCount).map((line) => {
      const normalized = isAlreadyWhiteNormalized
        ? line.score
        : normalizeToWhitePerspective(line.score, sideToMove);
      const sanMoves = formatUciPvToSan(currentFen, line.pv, 8);
      return {
        multipv: line.multipv,
        score: normalized,
        sanMoves,
        rawPv: line.pv,
      };
    });
  }, [
    interactiveMultiPvLines,
    interactiveInfo,
    interactiveResult,
    nextMoveAnalysis,
    currentFen,
    sideToMove,
    multiPvCount,
  ]);

  const isWhiteAdvantage =
    liveScore.type === 'mate'
      ? liveScore.value > 0 || (liveScore.value === 0 && !Object.is(liveScore.value, -0))
      : liveScore.value >= 0;

  const formatNodes = (val: number) => {
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
    if (val >= 1_000) return `${(val / 1_000).toFixed(0)}k`;
    return `${val}`;
  };

  const classificationMeta = currentMoveAnalysis
    ? CLASSIFICATION_META[currentMoveAnalysis.classification]
    : null;

  const coachCommentary = useMemo(() => {
    if (!currentMoveAnalysis) return null;
    return generateCoachComment(currentMoveAnalysis, currentMovePiece, openingName);
  }, [currentMoveAnalysis, currentMovePiece, openingName]);

  const isMistakeOrWorse =
    currentMoveAnalysis &&
    (currentMoveAnalysis.classification === 'inaccuracy' ||
      currentMoveAnalysis.classification === 'mistake' ||
      currentMoveAnalysis.classification === 'blunder' ||
      currentMoveAnalysis.classification === 'missed_win') &&
    Boolean(currentMoveAnalysis.bestMove);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {/* Chess.com Coach Move Review Card */}
      {currentMoveAnalysis && classificationMeta && coachCommentary && (
        <div
          style={{
            backgroundColor: '#302e2b',
            borderRadius: '6px',
            borderLeft: `4px solid ${classificationMeta.color}`,
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', minWidth: 0 }}>
              <ClassificationIcon classification={currentMoveAnalysis.classification} size={28} />

              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#ffffff', lineHeight: 1.25 }}>
                  {coachCommentary.headline}
                </div>
                <div
                  style={{
                    fontSize: '11.5px',
                    color: '#c3c2c0',
                    marginTop: '3px',
                    lineHeight: 1.4,
                  }}
                >
                  {coachCommentary.detail}
                </div>
              </div>
            </div>

            <div
              className="tabular-nums"
              style={{
                padding: '3px 7px',
                borderRadius: '4px',
                backgroundColor: isWhiteAdvantage ? '#ffffff' : '#1b1a17',
                color: isWhiteAdvantage ? '#262421' : '#ffffff',
                fontSize: '12px',
                fontWeight: 800,
                flexShrink: 0,
              }}
            >
              {formatScore(liveScore)}
            </div>
          </div>

          {isMistakeOrWorse && (onShowCoachBest || onRetryMistake) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '38px' }}>
              {onShowCoachBest && (
                <button
                  type="button"
                  onClick={onShowCoachBest}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '4px',
                    border: '1px solid #484541',
                    backgroundColor: '#262421',
                    color: '#dad8d6',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <Eye size={12} aria-hidden="true" />
                  Show Best ({currentMoveAnalysis.bestMoveSan})
                </button>
              )}

              {onRetryMistake && (
                <button
                  type="button"
                  onClick={() => onRetryMistake(currentMoveAnalysis.ply)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '4px',
                    border: '1px solid #484541',
                    backgroundColor: '#262421',
                    color: '#dad8d6',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  Retry
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Engine Bar & MultiPV Lines Card */}
      <div
        style={{
          backgroundColor: '#21201d',
          borderRadius: '6px',
          border: '1px solid #363431',
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '6px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Cpu size={14} color="#81b64c" aria-hidden="true" />
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>
              Stockfish 19
            </span>
            {isMultiThreaded && (
              <span
                title="Multi-threaded WebAssembly engine active"
                style={{
                  fontSize: '9px',
                  fontWeight: 800,
                  padding: '1px 4px',
                  borderRadius: '3px',
                  backgroundColor: 'rgba(129, 182, 76, 0.18)',
                  color: '#96bc4b',
                }}
              >
                MT
              </span>
            )}
            <span
              className="tabular-nums"
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#9e9c99',
                fontFamily: "'JetBrains Mono', monospace",
              }}
            >
              d={depth > 0 ? depth : '—'}
            </span>
            {nodes > 0 && (
              <span
                className="tabular-nums"
                style={{
                  fontSize: '10px',
                  color: '#797774',
                  fontFamily: "'JetBrains Mono', monospace",
                }}
              >
                {nps ? `${formatNodes(nps)}/s` : formatNodes(nodes)}
              </span>
            )}
            {isEvaluating && (
              <span
                aria-live="polite"
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: '#81b64c',
                  animation: 'pulse 1.1s infinite',
                }}
                title="Calculating deeper…"
              />
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {/* MultiPV Lines Selector */}
            <div
              title="Number of engine lines"
              style={{
                display: 'flex',
                gap: '2px',
                backgroundColor: '#181715',
                padding: '2px',
                borderRadius: '4px',
              }}
            >
              {[1, 2, 3].map((count) => {
                const active = multiPvCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={active}
                    aria-label={`Show ${count} engine line${count > 1 ? 's' : ''}`}
                    onClick={() => onSetMultiPv(count)}
                    style={{
                      padding: '2px 6px',
                      fontSize: '10px',
                      fontWeight: 700,
                      border: 'none',
                      borderRadius: '3px',
                      backgroundColor: active ? '#484541' : 'transparent',
                      color: active ? '#ffffff' : '#797774',
                      cursor: 'pointer',
                    }}
                  >
                    {count}L
                  </button>
                );
              })}
            </div>

            {/* Preset Switcher */}
            <div
              style={{
                display: 'flex',
                gap: '2px',
                backgroundColor: '#181715',
                padding: '2px',
                borderRadius: '4px',
                alignItems: 'center',
              }}
            >
              {(['fast', 'balanced', 'deep', 'max'] as EngineMode[]).map((mode) => {
                const isActive = engineMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSetEngineMode(mode)}
                    style={{
                      padding: '2px 6px',
                      fontSize: '10px',
                      fontWeight: 700,
                      border: 'none',
                      borderRadius: '3px',
                      backgroundColor: isActive ? '#81b64c' : 'transparent',
                      color: isActive ? '#ffffff' : '#9e9c99',
                      cursor: 'pointer',
                      textTransform: 'capitalize',
                    }}
                  >
                    {mode}
                  </button>
                );
              })}
              {engineMode === 'custom' && customDepth && (
                <span
                  className="tabular-nums"
                  style={{
                    padding: '2px 5px',
                    fontSize: '10px',
                    fontWeight: 700,
                    color: '#81b64c',
                  }}
                >
                  d{customDepth}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* MultiPV Lines List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          {formattedLines.length > 0 ? (
            formattedLines.map((line, idx) => {
              const lineWhiteAdv =
                line.score.type === 'mate'
                  ? line.score.value > 0 ||
                    (line.score.value === 0 && !Object.is(line.score.value, -0))
                  : line.score.value >= 0;

              return (
                <div
                  key={`mpv_${line.multipv}_${idx}`}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                    paddingTop: idx > 0 ? '4px' : 0,
                    borderTop: idx > 0 ? '1px solid #2b2926' : 'none',
                  }}
                >
                  <span
                    className="tabular-nums"
                    style={{
                      padding: '2px 6px',
                      borderRadius: '4px',
                      backgroundColor: lineWhiteAdv ? '#ffffff' : '#3c3a37',
                      color: lineWhiteAdv ? '#262421' : '#ffffff',
                      fontSize: '11px',
                      fontWeight: 800,
                      fontFamily: "'JetBrains Mono', monospace",
                      flexShrink: 0,
                      minWidth: '46px',
                      textAlign: 'center',
                    }}
                  >
                    {formatScore(line.score)}
                  </span>

                  <div
                    style={{
                      fontSize: '12px',
                      color: '#dad8d6',
                      lineHeight: 1.45,
                      flex: 1,
                      minWidth: 0,
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '5px',
                    }}
                  >
                    {line.sanMoves.map((mv, mIdx) =>
                      onPlayUciSequence ? (
                        <button
                          key={`${mv.uci}_${mIdx}`}
                          type="button"
                          onClick={() => onPlayUciSequence(line.rawPv.slice(0, mIdx + 1))}
                          title={
                            mIdx === 0
                              ? 'Play this engine move on board'
                              : `Play line up to ${mv.san} on board`
                          }
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            margin: 0,
                            font: 'inherit',
                            color: mIdx === 0 ? (idx === 0 ? '#96bc4b' : '#ffffff') : '#c3c2c0',
                            fontWeight: mIdx === 0 ? 700 : 500,
                            cursor: 'pointer',
                            textDecoration: mIdx === 0 ? 'underline' : 'none',
                            textDecorationColor: 'rgba(150, 188, 75, 0.45)',
                            textUnderlineOffset: '2px',
                          }}
                        >
                          {mv.moveLabel}
                        </button>
                      ) : (
                        <span
                          key={`${mv.uci}_${mIdx}`}
                          style={{
                            color: mIdx === 0 ? (idx === 0 ? '#96bc4b' : '#ffffff') : '#c3c2c0',
                            fontWeight: mIdx === 0 ? 700 : 500,
                          }}
                        >
                          {mv.moveLabel}
                        </span>
                      )
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                className="tabular-nums"
                style={{
                  padding: '2px 6px',
                  borderRadius: '4px',
                  backgroundColor: isWhiteAdvantage ? '#ffffff' : '#3c3a37',
                  color: isWhiteAdvantage ? '#262421' : '#ffffff',
                  fontSize: '11px',
                  fontWeight: 800,
                  fontFamily: "'JetBrains Mono', monospace",
                  minWidth: '46px',
                  textAlign: 'center',
                }}
              >
                {formatScore(liveScore)}
              </span>
              <span style={{ fontSize: '12px', color: '#797774', fontStyle: 'italic' }}>
                Calculating principal variations…
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
