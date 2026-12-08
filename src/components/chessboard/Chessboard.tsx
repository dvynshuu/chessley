import React, { useState, useMemo, useEffect } from 'react';
import { Chess, Square } from 'chess.js';
import { PieceSvg } from './PieceSvg';
import { BoardArrows } from './BoardArrows';
import { SquareBadge } from './SquareBadge';
import { PieceColor, MoveClassification } from '../../chess/types';
import { BoardTheme } from '../../state/settingsStore';
import { SoundEngine } from '../../utils/sound';

interface ChessboardProps {
  fen: string;
  orientation: PieceColor;
  theme: BoardTheme;
  lastMove?: { from: string; to: string } | null;
  bestMove?: string | null;
  playedClassification?: MoveClassification | null;
  showArrows?: boolean;
  soundEnabled?: boolean;
  soundVolume?: number;
  onMove?: (from: string, to: string, promotion?: string) => void;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
}

const THEME_COLORS: Record<BoardTheme, { light: string; dark: string }> = {
  // Chess.com Classic Green
  tournament: {
    light: '#eeeed2',
    dark: '#769656',
  },
  // Chess.com Slate / Ice
  dark: {
    light: '#dee3e6',
    dark: '#8ca2ad',
  },
  // Chess.com Walnut
  glass: {
    light: '#d8c3a5',
    dark: '#8c6239',
  },
  // Chess.com Wood / Brown
  wood: {
    light: '#f0d9b5',
    dark: '#b58863',
  },
  // Chess.com Tournament Blue
  midnight: {
    light: '#eae9d2',
    dark: '#4b7399',
  },
};

export const Chessboard: React.FC<ChessboardProps> = ({
  fen,
  orientation,
  theme,
  lastMove,
  bestMove,
  playedClassification,
  showArrows = true,
  soundEnabled = true,
  soundVolume = 0.6,
  onMove,
  onSwipeLeft,
  onSwipeRight,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [promotionPending, setPromotionPending] = useState<{ from: string; to: string; color: PieceColor } | null>(null);
  const touchStartRef = React.useRef<{ x: number; y: number; time: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        time: Date.now(),
      };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const dx = endX - touchStartRef.current.x;
    const dy = endY - touchStartRef.current.y;
    const dt = Date.now() - touchStartRef.current.time;
    touchStartRef.current = null;

    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3 && dt < 500) {
      if (dx < 0) {
        onSwipeLeft?.();
      } else {
        onSwipeRight?.();
      }
    }
  };

  const { boardLayout, sideToMove, inCheck, checkKingSquare } = useMemo(() => {
    try {
      const chess = new Chess(fen);
      const board = chess.board();
      const stm = chess.turn() as PieceColor;
      const isCheck = chess.inCheck();

      let kingSquare: string | null = null;
      if (isCheck) {
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p && p.type === 'k' && p.color === stm) {
              const file = String.fromCharCode('a'.charCodeAt(0) + c);
              const rank = 8 - r;
              kingSquare = `${file}${rank}`;
            }
          }
        }
      }

      return {
        boardLayout: board,
        sideToMove: stm,
        inCheck: isCheck,
        checkKingSquare: kingSquare,
      };
    } catch {
      return { boardLayout: [], sideToMove: 'w' as PieceColor, inCheck: false, checkKingSquare: null };
    }
  }, [fen]);

  const legalDestinations = useMemo(() => {
    if (!selectedSquare) return new Set<string>();
    try {
      const chess = new Chess(fen);
      const moves = chess.moves({ square: selectedSquare as Square, verbose: true });
      return new Set(moves.map((m) => m.to));
    } catch {
      return new Set<string>();
    }
  }, [fen, selectedSquare]);

  useEffect(() => {
    setSelectedSquare(null);
    setPromotionPending(null);
  }, [fen]);

  const getPieceAt = (sq: string) => {
    if (sq.length < 2) return null;
    const col = sq.charCodeAt(0) - 'a'.charCodeAt(0);
    const row = 8 - parseInt(sq[1], 10);
    if (boardLayout[row] && boardLayout[row][col]) {
      return boardLayout[row][col];
    }
    return null;
  };

  const executeMove = (from: string, to: string, promotion = 'q') => {
    if (soundEnabled) {
      const targetPiece = getPieceAt(to);
      if (targetPiece) {
        SoundEngine.playCapture(soundVolume);
      } else {
        SoundEngine.playMove(soundVolume);
      }
    }
    onMove?.(from, to, promotion);
  };

  const handleSquareClick = (square: string) => {
    if (promotionPending) return;

    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }

      if (legalDestinations.has(square)) {
        const fromPiece = getPieceAt(selectedSquare);
        const isPromotion =
          fromPiece?.type === 'p' &&
          ((fromPiece.color === 'w' && square[1] === '8') || (fromPiece.color === 'b' && square[1] === '1'));

        if (isPromotion && fromPiece) {
          setPromotionPending({ from: selectedSquare, to: square, color: fromPiece.color });
          return;
        }

        executeMove(selectedSquare, square);
        setSelectedSquare(null);
        return;
      }
    }

    const piece = getPieceAt(square);
    if (piece && piece.color === sideToMove) {
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  };

  const arrows = useMemo(() => {
    if (!showArrows) return [];
    const list: Array<{ from: string; to: string; color: string; opacity?: number; width?: number }> = [];

    // Chess.com best move arrow (#96bc4b)
    if (bestMove && bestMove.length >= 4) {
      const from = bestMove.substring(0, 2);
      const to = bestMove.substring(2, 4);
      const piece = getPieceAt(from);
      if (piece && piece.color === sideToMove) {
        list.push({ from, to, color: '#96bc4b', opacity: 0.9, width: 3.4 });
      }
    }

    // Blunder / mistake / miss arrow
    if (
      lastMove &&
      (playedClassification === 'blunder' ||
        playedClassification === 'mistake' ||
        playedClassification === 'missed_win')
    ) {
      const color = playedClassification === 'blunder' ? '#fa412d' : '#ffa459';
      if (!bestMove || lastMove.from !== bestMove.slice(0, 2) || lastMove.to !== bestMove.slice(2, 4)) {
        list.push({ from: lastMove.from, to: lastMove.to, color, opacity: 0.8, width: 3.0 });
      }
    }

    return list;
  }, [showArrows, bestMove, lastMove, playedClassification, sideToMove, boardLayout]);

  const files = orientation === 'w' ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'];
  const ranks = orientation === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const currentTheme = THEME_COLORS[theme];

  return (
    <div
      className="chessboard-container"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '1 / 1',
        borderRadius: '4px',
        overflow: 'hidden',
        boxShadow: '0 8px 28px rgba(0, 0, 0, 0.45)',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(8, 1fr)',
          gridTemplateRows: 'repeat(8, 1fr)',
          width: '100%',
          height: '100%',
        }}
      >
        {ranks.map((rank, rankIdx) =>
          files.map((file, fileIdx) => {
            const square = `${file}${rank}`;
            const isLight = (rankIdx + fileIdx) % 2 === 0;
            const piece = getPieceAt(square);

            const isSelected = selectedSquare === square;
            const isLastMoveFrom = lastMove?.from === square;
            const isLastMoveTo = lastMove?.to === square;
            const isDestination = legalDestinations.has(square);
            const isCheckSquare = inCheck && checkKingSquare === square;
            const hasBadge = isLastMoveTo && playedClassification;

            const bg = isLight ? currentTheme.light : currentTheme.dark;
            const isInteractiveSquare = (piece && piece.color === sideToMove) || isDestination;
            const squareLabel = piece
              ? `${square} ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}`
              : isDestination
              ? `${square} legal destination`
              : square;

            return (
              <div
                key={square}
                role={isInteractiveSquare ? 'button' : undefined}
                tabIndex={isInteractiveSquare ? 0 : undefined}
                aria-label={squareLabel}
                onClick={() => handleSquareClick(square)}
                onKeyDown={(e) => {
                  if (isInteractiveSquare && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleSquareClick(square);
                  }
                }}
                style={{
                  position: 'relative',
                  backgroundColor: bg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isInteractiveSquare ? 'pointer' : 'default',
                  overflow: 'hidden',
                }}
              >
                {/* Classic Chess.com Yellow Last Move / Selected Highlight */}
                {(isLastMoveFrom || isLastMoveTo || isSelected) && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: isSelected
                        ? 'rgba(255, 255, 51, 0.56)'
                        : 'rgba(255, 255, 51, 0.44)',
                      pointerEvents: 'none',
                    }}
                  />
                )}

                {/* Coordinates (Chess.com bold sans-serif inside edge squares) */}
                {fileIdx === 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '3px',
                      left: '4px',
                      fontSize: '11px',
                      fontWeight: 700,
                      lineHeight: 1,
                      color: isLight ? currentTheme.dark : currentTheme.light,
                      pointerEvents: 'none',
                    }}
                  >
                    {rank}
                  </span>
                )}
                {rankIdx === 7 && (
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '3px',
                      right: '4px',
                      fontSize: '11px',
                      fontWeight: 700,
                      lineHeight: 1,
                      color: isLight ? currentTheme.dark : currentTheme.light,
                      pointerEvents: 'none',
                    }}
                  >
                    {file}
                  </span>
                )}

                {/* Check Radial Highlight */}
                {isCheckSquare && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background:
                        'radial-gradient(circle, rgba(250, 65, 45, 0.85) 0%, rgba(220, 38, 38, 0.45) 48%, transparent 78%)',
                      animation: 'checkPulse 1.5s infinite ease-in-out',
                      pointerEvents: 'none',
                    }}
                  />
                )}

                {/* Chess.com Translucent Legal Move Dot / Ring */}
                {isDestination && !piece && (
                  <div
                    style={{
                      width: '28%',
                      height: '28%',
                      borderRadius: '50%',
                      backgroundColor: 'rgba(0, 0, 0, 0.16)',
                      pointerEvents: 'none',
                      zIndex: 4,
                    }}
                  />
                )}
                {isDestination && piece && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: '4px',
                      borderRadius: '50%',
                      border: '4px solid rgba(0, 0, 0, 0.18)',
                      pointerEvents: 'none',
                      zIndex: 4,
                    }}
                  />
                )}

                {/* Piece */}
                {piece && (
                  <PieceSvg
                    piece={piece.type}
                    color={piece.color as PieceColor}
                    className="chessboard-piece"
                  />
                )}

                {/* Chess.com Move Classification Badge */}
                {hasBadge && <SquareBadge classification={playedClassification} />}
              </div>
            );
          })
        )}
      </div>

      {/* SVG Arrows */}
      <BoardArrows arrows={arrows} orientation={orientation} />

      {/* Promotion Modal */}
      {promotionPending && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 40,
          }}
        >
          <div
            style={{
              backgroundColor: '#262421',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              gap: '10px',
              boxShadow: '0 16px 40px rgba(0, 0, 0, 0.75)',
              border: '1px solid #3c3a37',
            }}
          >
            {['q', 'r', 'b', 'n'].map((promoPiece) => {
              const pieceName =
                promoPiece === 'q' ? 'Queen' : promoPiece === 'r' ? 'Rook' : promoPiece === 'b' ? 'Bishop' : 'Knight';
              return (
                <button
                  key={promoPiece}
                  type="button"
                  aria-label={`Promote pawn to ${pieceName}`}
                  onClick={() => {
                    executeMove(promotionPending.from, promotionPending.to, promoPiece);
                    setPromotionPending(null);
                  }}
                  style={{
                    width: '56px',
                    height: '56px',
                    backgroundColor: '#363431',
                    border: '1px solid #484541',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#484541';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#363431';
                  }}
                >
                  <div style={{ width: '42px', height: '42px' }}>
                    <PieceSvg piece={promoPiece} color={promotionPending.color} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
