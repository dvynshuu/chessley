import React from 'react';
import { Player, PieceColor } from '../../chess/types';
import { PieceSvg } from './PieceSvg';

interface PlayerHeaderProps {
  player: Player;
  color: PieceColor;
  isTurn: boolean;
  accuracy?: number;
  capturedPieces?: string[];
  materialAdvantage?: number; // positive if this player is ahead in material
  clock?: string;
}

export const PlayerHeader: React.FC<PlayerHeaderProps> = ({
  player,
  color,
  isTurn,
  accuracy,
  capturedPieces = [],
  materialAdvantage = 0,
  clock,
}) => {
  const isWhite = color === 'w';
  const capturedPieceColor: PieceColor = isWhite ? 'b' : 'w';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '3px 2px',
        width: '100%',
        minHeight: '38px',
        gap: '8px',
      }}
    >
      {/* Left: Square Avatar + Name/Rating + Captured Pieces */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, overflow: 'hidden' }}>
        <div
          aria-hidden="true"
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '4px',
            backgroundColor: isWhite ? '#eeeed2' : '#403d39',
            border: isTurn ? '2px solid #81b64c' : '1px solid #3c3a37',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.35)',
          }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path
              d="M12 4.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm-2.6 7c-.8 0-1.4.7-1.1 1.4l.6 1.7c-1.3 1.4-2.2 3.2-2.4 5.4h11c-.2-2.2-1.1-4-2.4-5.4l.6-1.7c.3-.7-.3-1.4-1.1-1.4H9.4Z"
              fill={isWhite ? '#302e2b' : '#dad8d6'}
            />
          </svg>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: '1px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
            {player.title && (
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 800,
                  backgroundColor: '#b33430',
                  color: '#ffffff',
                  padding: '1px 5px',
                  borderRadius: '3px',
                  letterSpacing: '0.3px',
                  flexShrink: 0,
                }}
              >
                {player.title}
              </span>
            )}

            <span
              style={{
                fontSize: '14px',
                fontWeight: 700,
                color: '#ffffff',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                minWidth: 0,
              }}
            >
              {player.name}
            </span>

            {player.rating && (
              <span
                className="tabular-nums"
                style={{
                  fontSize: '12px',
                  color: '#9e9c99',
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                ({player.rating})
              </span>
            )}
          </div>

          {(capturedPieces.length > 0 || materialAdvantage > 0) && (
            <div
              aria-label={
                materialAdvantage > 0 ? `Material advantage +${materialAdvantage}` : 'Captured pieces'
              }
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '1px',
                minHeight: '14px',
              }}
            >
              {capturedPieces.map((p, idx) => (
                <div
                  key={`${p}_${idx}`}
                  style={{
                    width: '13px',
                    height: '13px',
                    marginLeft: idx > 0 && capturedPieces[idx - 1] === p ? '-4px' : '1px',
                    opacity: 0.9,
                  }}
                >
                  <PieceSvg piece={p} color={capturedPieceColor} />
                </div>
              ))}
              {materialAdvantage > 0 && (
                <span
                  className="tabular-nums"
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#9e9c99',
                    marginLeft: '4px',
                  }}
                >
                  +{materialAdvantage}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Accuracy Pill, Clock, Turn */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
        {accuracy !== undefined && (
          <div
            className="tabular-nums"
            title="Player Game Accuracy"
            style={{
              padding: '3px 8px',
              borderRadius: '4px',
              backgroundColor: isWhite ? '#ffffff' : '#262421',
              color: isWhite ? '#262421' : '#ffffff',
              border: isWhite ? '1px solid #dad8d6' : '1px solid #484541',
              fontSize: '12px',
              fontWeight: 800,
            }}
          >
            {accuracy}%
          </div>
        )}

        {clock && (
          <div
            className="tabular-nums"
            title="Remaining clock time"
            style={{
              padding: '3px 8px',
              borderRadius: '4px',
              backgroundColor: isTurn
                ? isWhite
                  ? '#ffffff'
                  : '#1b1a17'
                : '#262421',
              color: isTurn && isWhite ? '#262421' : '#dad8d6',
              border: isTurn ? '1px solid #81b64c' : '1px solid #3c3a37',
              fontSize: '12px',
              fontWeight: 700,
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            {clock}
          </div>
        )}

        {isTurn && !clock && (
          <div
            aria-live="polite"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '3px 8px',
              borderRadius: '4px',
              backgroundColor: '#262421',
              border: '1px solid #3c3a37',
              fontSize: '11px',
              fontWeight: 700,
              color: '#96bc4b',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: '#81b64c',
              }}
            />
            Turn
          </div>
        )}
      </div>
    </div>
  );
};
