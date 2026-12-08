import React from 'react';
import { Player, PieceColor } from '../../chess/types';

interface PlayerHeaderProps {
  player: Player;
  color: PieceColor;
  isTurn: boolean;
  accuracy?: number;
}

export const PlayerHeader: React.FC<PlayerHeaderProps> = ({
  player,
  color,
  isTurn,
  accuracy,
}) => {
  const isWhite = color === 'w';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '4px 2px',
        width: '100%',
        minHeight: '38px',
      }}
    >
      {/* Left: Square Avatar + Title + Name + Rating */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, overflow: 'hidden' }}>
        {/* Chess.com Square Avatar Tile */}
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
                fontSize: '13px',
                color: '#9e9c99',
                fontWeight: 600,
                flexShrink: 0,
              }}
            >
              ({player.rating})
            </span>
          )}
        </div>
      </div>

      {/* Right: Accuracy Pill (if analyzed) or Turn Indicator */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, marginLeft: '8px' }}>
        {accuracy !== undefined && (
          <div
            className="tabular-nums"
            title="Player Game Accuracy"
            style={{
              padding: '3px 9px',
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

        {isTurn && (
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
