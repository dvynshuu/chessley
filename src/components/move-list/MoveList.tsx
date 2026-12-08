import React, { useEffect, useMemo, useRef } from 'react';
import { ChessGame, MoveAnalysis, MoveClassification } from '../../chess/types';
import { CLASSIFICATION_META } from '../../chess/Classification';

interface MoveListProps {
  game: ChessGame;
  analyses: Record<number, MoveAnalysis>;
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

interface MovePairRowProps {
  moveNumber: number;
  rowIndex: number;
  whiteSan?: string;
  whitePly?: number;
  blackSan?: string;
  blackPly?: number;
  isWhiteActive: boolean;
  isBlackActive: boolean;
  whiteClassification?: MoveClassification;
  blackClassification?: MoveClassification;
  activeItemRef: React.RefObject<HTMLButtonElement>;
  onSelectPly: (ply: number) => void;
}

const MoveCell: React.FC<{
  san?: string;
  ply?: number;
  moveNumber: number;
  sideLabel: 'White' | 'Black';
  isActive: boolean;
  classification?: MoveClassification;
  activeItemRef: React.RefObject<HTMLButtonElement>;
  onSelectPly: (ply: number) => void;
}> = ({
  san,
  ply,
  moveNumber,
  sideLabel,
  isActive,
  classification,
  activeItemRef,
  onSelectPly,
}) => {
  if (!san || ply === undefined) return <div />;

  const meta = classification ? CLASSIFICATION_META[classification] : null;
  const showBadge =
    meta &&
    classification &&
    classification !== 'good' &&
    classification !== 'excellent';

  return (
    <button
      type="button"
      ref={isActive ? activeItemRef : undefined}
      onClick={() => onSelectPly(ply)}
      aria-label={`Move ${moveNumber}, ${sideLabel}: ${san}`}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '5px 8px',
        borderRadius: '4px',
        border: 'none',
        backgroundColor: isActive ? '#484541' : 'transparent',
        borderBottom: isActive ? '2px solid #81b64c' : '2px solid transparent',
        color: isActive ? '#ffffff' : '#dad8d6',
        cursor: 'pointer',
        fontWeight: isActive ? 700 : 600,
        fontFamily: "'Inter', sans-serif",
        fontSize: '13px',
        textAlign: 'left',
        minWidth: 0,
      }}
      onMouseEnter={(e) => {
        if (!isActive) e.currentTarget.style.backgroundColor = '#363431';
      }}
      onMouseLeave={(e) => {
        if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
      }}
    >
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {san}
      </span>

      {showBadge && meta && (
        <span
          title={meta.name}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: '18px',
            height: '18px',
            padding: '0 4px',
            borderRadius: '9px',
            backgroundColor: meta.color,
            color: '#ffffff',
            fontSize: '10px',
            fontWeight: 800,
            flexShrink: 0,
            marginLeft: '4px',
          }}
        >
          {meta.symbol}
        </span>
      )}
    </button>
  );
};

const MovePairRow = React.memo<MovePairRowProps>(
  ({
    moveNumber,
    rowIndex,
    whiteSan,
    whitePly,
    blackSan,
    blackPly,
    isWhiteActive,
    isBlackActive,
    whiteClassification,
    blackClassification,
    activeItemRef,
    onSelectPly,
  }) => {
    return (
      <div
        className="virtual-row tabular-nums"
        style={{
          display: 'grid',
          gridTemplateColumns: '42px 1fr 1fr',
          alignItems: 'center',
          padding: '2px 8px',
          backgroundColor: rowIndex % 2 === 0 ? '#262421' : '#2b2926',
          gap: '4px',
        }}
      >
        <span
          style={{
            color: '#797774',
            fontSize: '12px',
            fontWeight: 600,
            paddingLeft: '4px',
          }}
        >
          {moveNumber}.
        </span>

        <MoveCell
          san={whiteSan}
          ply={whitePly}
          moveNumber={moveNumber}
          sideLabel="White"
          isActive={isWhiteActive}
          classification={whiteClassification}
          activeItemRef={activeItemRef}
          onSelectPly={onSelectPly}
        />

        <MoveCell
          san={blackSan}
          ply={blackPly}
          moveNumber={moveNumber}
          sideLabel="Black"
          isActive={isBlackActive}
          classification={blackClassification}
          activeItemRef={activeItemRef}
          onSelectPly={onSelectPly}
        />
      </div>
    );
  }
);

MovePairRow.displayName = 'MovePairRow';

export const MoveList: React.FC<MoveListProps> = ({
  game,
  analyses,
  currentPly,
  onSelectPly,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeItemRef = useRef<HTMLButtonElement>(null);

  const movePairs = useMemo(() => {
    const pairs: {
      moveNumber: number;
      white?: { san: string; ply: number };
      black?: { san: string; ply: number };
    }[] = [];

    let currentPair: {
      moveNumber: number;
      white?: { san: string; ply: number };
      black?: { san: string; ply: number };
    } | null = null;

    for (const m of game.moves) {
      if (!currentPair || currentPair.moveNumber !== m.moveNumber) {
        if (currentPair) pairs.push(currentPair);
        currentPair = { moveNumber: m.moveNumber };
      }
      if (m.color === 'w') {
        currentPair.white = { san: m.san, ply: m.ply };
      } else {
        currentPair.black = { san: m.san, ply: m.ply };
      }
    }
    if (currentPair) pairs.push(currentPair);
    return pairs;
  }, [game.moves]);

  useEffect(() => {
    if (activeItemRef.current) {
      activeItemRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [currentPly]);

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: '180px',
        overflowY: 'auto',
        backgroundColor: '#262421',
        fontSize: '13px',
      }}
    >
      {movePairs.length === 0 ? (
        <div style={{ padding: '20px', textAlign: 'center', color: '#797774', fontSize: '13px' }}>
          No moves loaded. Import a game or PGN to begin.
        </div>
      ) : (
        movePairs.map((pair, idx) => (
          <MovePairRow
            key={`move_row_${pair.moveNumber}`}
            moveNumber={pair.moveNumber}
            rowIndex={idx}
            whiteSan={pair.white?.san}
            whitePly={pair.white?.ply}
            blackSan={pair.black?.san}
            blackPly={pair.black?.ply}
            isWhiteActive={Boolean(pair.white && currentPly === pair.white.ply)}
            isBlackActive={Boolean(pair.black && currentPly === pair.black.ply)}
            whiteClassification={pair.white ? analyses[pair.white.ply]?.classification : undefined}
            blackClassification={pair.black ? analyses[pair.black.ply]?.classification : undefined}
            activeItemRef={activeItemRef}
            onSelectPly={onSelectPly}
          />
        ))
      )}
    </div>
  );
};
