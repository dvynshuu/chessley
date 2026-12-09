import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Chess, Square } from 'chess.js';
import { PieceSvg } from './PieceSvg';
import { BoardArrows, ArrowDef } from './BoardArrows';
import { SquareBadge } from './SquareBadge';
import { PieceColor, MoveClassification } from '../../chess/types';
import { BoardTheme } from '../../state/settingsStore';

interface ChessboardProps {
  fen: string;
  orientation: PieceColor;
  theme: BoardTheme;
  lastMove?: { from: string; to: string } | null;
  bestMove?: string | null;
  playedClassification?: MoveClassification | null;
  showArrows?: boolean;
  retryPrompt?: { message: string; tone: 'neutral' | 'success' | 'error' } | null;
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
  retryPrompt,
  onMove,
  onSwipeLeft,
  onSwipeRight,
}) => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [promotionPending, setPromotionPending] = useState<{
    from: string;
    to: string;
    color: PieceColor;
  } | null>(null);

  // User right-click square highlights and arrows
  const [userHighlights, setUserHighlights] = useState<Set<string>>(new Set());
  const [userArrows, setUserArrows] = useState<Array<{ from: string; to: string }>>([]);
  const rightDragStartRef = useRef<string | null>(null);

  // Smooth drag-and-drop state
  const [dragState, setDragState] = useState<{
    from: string;
    piece: string;
    color: PieceColor;
    x: number;
    y: number;
    hoverSquare: string | null;
    isDragging: boolean;
  } | null>(null);
  const dragStateRef = useRef(dragState);
  dragStateRef.current = dragState;
  const dragOriginPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef(false);

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const files = useMemo(
    () => (orientation === 'w' ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']),
    [orientation]
  );
  const ranks = useMemo(
    () => (orientation === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8]),
    [orientation]
  );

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
      return {
        boardLayout: [],
        sideToMove: 'w' as PieceColor,
        inCheck: false,
        checkKingSquare: null,
      };
    }
  }, [fen]);

  const activeSourceSquare = dragState?.isDragging ? dragState.from : selectedSquare;

  const legalDestinations = useMemo(() => {
    if (!activeSourceSquare) return new Set<string>();
    try {
      const chess = new Chess(fen);
      const moves = chess.moves({ square: activeSourceSquare as Square, verbose: true });
      return new Set(moves.map((m) => m.to));
    } catch {
      return new Set<string>();
    }
  }, [fen, activeSourceSquare]);

  useEffect(() => {
    setSelectedSquare(null);
    setPromotionPending(null);
    setDragState(null);
    setUserHighlights(new Set());
    setUserArrows([]);
  }, [fen]);

  // Cancel promotion dialog with Escape
  useEffect(() => {
    if (!promotionPending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setPromotionPending(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [promotionPending]);

  const getPieceAt = useCallback(
    (sq: string) => {
      if (sq.length < 2) return null;
      const col = sq.charCodeAt(0) - 'a'.charCodeAt(0);
      const row = 8 - parseInt(sq[1], 10);
      if (boardLayout[row] && boardLayout[row][col]) {
        return boardLayout[row][col];
      }
      return null;
    },
    [boardLayout]
  );

  const clientPointToSquare = useCallback(
    (clientX: number, clientY: number): string | null => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const col = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
      const row = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));
      return `${files[col]}${ranks[row]}`;
    },
    [files, ranks]
  );

  const tryCommitMove = useCallback(
    (from: string, to: string) => {
      try {
        const chess = new Chess(fen);
        const moves = chess.moves({ square: from as Square, verbose: true });
        if (!moves.some((m) => m.to === to)) return false;

        const fromPiece = getPieceAt(from);
        const isPromotion =
          fromPiece?.type === 'p' &&
          ((fromPiece.color === 'w' && to[1] === '8') || (fromPiece.color === 'b' && to[1] === '1'));

        if (isPromotion && fromPiece) {
          setPromotionPending({ from, to, color: fromPiece.color });
          return true;
        }

        onMove?.(from, to);
        return true;
      } catch {
        return false;
      }
    },
    [fen, getPieceAt, onMove]
  );

  const handleSquareClick = (square: string) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (promotionPending) return;

    if (userHighlights.size > 0 || userArrows.length > 0) {
      setUserHighlights(new Set());
      setUserArrows([]);
    }

    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }

      if (legalDestinations.has(square)) {
        tryCommitMove(selectedSquare, square);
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

  // Pointer drag-and-drop for mouse & stylus
  const handlePointerDown = (e: React.PointerEvent, square: string) => {
    if (promotionPending) return;

    if (e.button === 2) {
      rightDragStartRef.current = square;
      return;
    }

    if (e.button !== 0 || e.pointerType === 'touch') return;

    const piece = getPieceAt(square);
    if (!piece || piece.color !== sideToMove) return;

    dragOriginPosRef.current = { x: e.clientX, y: e.clientY };
    setDragState({
      from: square,
      piece: piece.type,
      color: piece.color as PieceColor,
      x: e.clientX,
      y: e.clientY,
      hoverSquare: square,
      isDragging: false,
    });
  };

  const isDragActive = Boolean(dragState);

  useEffect(() => {
    if (!isDragActive) return;

    const handlePointerMove = (e: PointerEvent) => {
      const origin = dragOriginPosRef.current;
      const dist = origin ? Math.hypot(e.clientX - origin.x, e.clientY - origin.y) : 0;
      const hoverSq = clientPointToSquare(e.clientX, e.clientY);

      setDragState((prev) => {
        if (!prev) return null;
        const next = {
          ...prev,
          x: e.clientX,
          y: e.clientY,
          hoverSquare: hoverSq,
          isDragging: prev.isDragging || dist > 6,
        };
        dragStateRef.current = next;
        return next;
      });
    };

    const handlePointerUp = (e: PointerEvent) => {
      const currentDrag = dragStateRef.current;
      dragOriginPosRef.current = null;
      dragStateRef.current = null;
      setDragState(null);

      if (currentDrag?.isDragging) {
        suppressNextClickRef.current = true;
        const dropSq = clientPointToSquare(e.clientX, e.clientY);
        if (dropSq && dropSq !== currentDrag.from) {
          const moved = tryCommitMove(currentDrag.from, dropSq);
          if (moved) {
            setSelectedSquare(null);
            return;
          }
        }
        setSelectedSquare(currentDrag.from);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDragActive, clientPointToSquare, tryCommitMove]);

  const handleRightUp = (square: string) => {
    const startSq = rightDragStartRef.current;
    rightDragStartRef.current = null;
    if (!startSq) return;

    if (startSq === square) {
      setUserHighlights((prev) => {
        const next = new Set(prev);
        if (next.has(square)) next.delete(square);
        else next.add(square);
        return next;
      });
    } else {
      setUserArrows((prev) => {
        const exists = prev.some((a) => a.from === startSq && a.to === square);
        if (exists) {
          return prev.filter((a) => !(a.from === startSq && a.to === square));
        }
        return [...prev, { from: startSq, to: square }];
      });
    }
  };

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

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4 && dt < 450) {
      if (dx < 0) {
        onSwipeLeft?.();
      } else {
        onSwipeRight?.();
      }
    }
  };

  const arrows = useMemo<ArrowDef[]>(() => {
    const list: ArrowDef[] = [];

    if (showArrows) {
      if (bestMove && bestMove.length >= 4) {
        const from = bestMove.substring(0, 2);
        const to = bestMove.substring(2, 4);
        const piece = getPieceAt(from);
        if (piece && piece.color === sideToMove) {
          list.push({ from, to, color: '#96bc4b', opacity: 0.88, width: 3.2 });
        }
      }

      if (
        lastMove &&
        (playedClassification === 'blunder' ||
          playedClassification === 'mistake' ||
          playedClassification === 'missed_win')
      ) {
        const color = playedClassification === 'blunder' ? '#fa412d' : '#ffa459';
        if (!bestMove || lastMove.from !== bestMove.slice(0, 2) || lastMove.to !== bestMove.slice(2, 4)) {
          list.push({ from: lastMove.from, to: lastMove.to, color, opacity: 0.78, width: 2.8 });
        }
      }
    }

    // User right-click drawn arrows always show
    for (const ua of userArrows) {
      list.push({ from: ua.from, to: ua.to, color: '#ffa459', opacity: 0.88, width: 3.0 });
    }

    return list;
  }, [showArrows, bestMove, lastMove, playedClassification, sideToMove, getPieceAt, userArrows]);

  const currentTheme = THEME_COLORS[theme];

  return (
    <div
      ref={boardRef}
      className="chessboard-container"
      onContextMenu={(e) => e.preventDefault()}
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

            const isDraggedOrigin = Boolean(dragState?.isDragging && dragState.from === square);
            const isDragHoverLegal = Boolean(
              dragState?.isDragging &&
                dragState.hoverSquare === square &&
                legalDestinations.has(square)
            );
            const isSelected = selectedSquare === square || isDraggedOrigin;
            const isLastMoveFrom = lastMove?.from === square;
            const isLastMoveTo = lastMove?.to === square;
            const isDestination = legalDestinations.has(square);
            const isCheckSquare = inCheck && checkKingSquare === square;
            const isUserHighlighted = userHighlights.has(square);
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
                onPointerDown={(e) => handlePointerDown(e, square)}
                onPointerUp={(e) => {
                  if (e.button === 2) handleRightUp(square);
                }}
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
                  cursor: piece && piece.color === sideToMove ? 'grab' : isDestination ? 'pointer' : 'default',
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

                {/* User Right-Click Highlight */}
                {isUserHighlighted && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: 'rgba(235, 97, 80, 0.7)',
                      pointerEvents: 'none',
                    }}
                  />
                )}

                {/* Drag Target Ring */}
                {isDragHoverLegal && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      boxShadow: 'inset 0 0 0 3px rgba(255, 255, 255, 0.72)',
                      pointerEvents: 'none',
                      zIndex: 5,
                    }}
                  />
                )}

                {/* Coordinates inside edge squares */}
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

                {/* Legal Move Dot / Capture Ring */}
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

                {/* Piece (hidden on origin square while dragging) */}
                {piece && !isDraggedOrigin && (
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

      {/* Dragged Piece Ghost */}
      {dragState?.isDragging && boardRef.current && (
        <div
          style={{
            position: 'fixed',
            left: dragState.x,
            top: dragState.y,
            width: `${boardRef.current.getBoundingClientRect().width / 8}px`,
            height: `${boardRef.current.getBoundingClientRect().height / 8}px`,
            transform: 'translate(-50%, -50%) scale(1.08)',
            pointerEvents: 'none',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            filter: 'drop-shadow(0 8px 16px rgba(0, 0, 0, 0.5))',
          }}
        >
          <PieceSvg
            piece={dragState.piece}
            color={dragState.color}
            className="chessboard-piece"
          />
        </div>
      )}

      {/* Retry Mistake Feedback Toast */}
      {retryPrompt && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'absolute',
            bottom: '12px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor:
              retryPrompt.tone === 'success'
                ? '#45753c'
                : retryPrompt.tone === 'error'
                ? '#9e2a20'
                : '#262421',
            border: `1px solid ${
              retryPrompt.tone === 'success'
                ? '#81b64c'
                : retryPrompt.tone === 'error'
                ? '#fa412d'
                : '#484541'
            }`,
            color: '#ffffff',
            padding: '6px 14px',
            borderRadius: '6px',
            fontSize: '12px',
            fontWeight: 700,
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.6)',
            zIndex: 30,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          {retryPrompt.message}
        </div>
      )}

      {/* Promotion Modal */}
      {promotionPending && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setPromotionPending(null);
          }}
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
            role="dialog"
            aria-label="Choose promotion piece"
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
                promoPiece === 'q'
                  ? 'Queen'
                  : promoPiece === 'r'
                  ? 'Rook'
                  : promoPiece === 'b'
                  ? 'Bishop'
                  : 'Knight';
              return (
                <button
                  key={promoPiece}
                  type="button"
                  aria-label={`Promote pawn to ${pieceName}`}
                  onClick={() => {
                    onMove?.(promotionPending.from, promotionPending.to, promoPiece);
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
