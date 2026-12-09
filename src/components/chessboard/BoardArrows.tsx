import React from 'react';
import { PieceColor } from '../../chess/types';

export interface ArrowDef {
  from: string;
  to: string;
  color: string;
  opacity?: number;
  width?: number;
}

interface BoardArrowsProps {
  arrows: ArrowDef[];
  orientation: PieceColor;
}

export const BoardArrows: React.FC<BoardArrowsProps> = ({ arrows, orientation }) => {
  if (arrows.length === 0) return null;

  const squareToCoords = (square: string): { x: number; y: number } | null => {
    if (square.length < 2) return null;
    const file = square.charCodeAt(0) - 97;
    const rank = parseInt(square[1], 10) - 1;
    if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;

    const col = orientation === 'w' ? file : 7 - file;
    const row = orientation === 'w' ? 7 - rank : rank;

    return {
      x: col * 12.5 + 6.25,
      y: row * 12.5 + 6.25,
    };
  };

  return (
    <svg
      viewBox="0 0 100 100"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 12,
      }}
    >
      <defs>
        {arrows.map((arr, i) => (
          <marker
            key={`marker_${i}`}
            id={`arrowhead_${i}`}
            markerWidth="4.4"
            markerHeight="4.4"
            refX="2.6"
            refY="2.2"
            orient="auto"
          >
            <polygon points="0 0.5, 4.0 2.2, 0 3.9" fill={arr.color} />
          </marker>
        ))}
      </defs>

      {arrows.map((arr, i) => {
        const p1 = squareToCoords(arr.from);
        const p2 = squareToCoords(arr.to);
        if (!p1 || !p2) return null;

        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist === 0) return null;

        const shorten = 3.6;
        const endX = p2.x - (dx / dist) * shorten;
        const endY = p2.y - (dy / dist) * shorten;

        return (
          <g key={`arrow_${i}`} opacity={arr.opacity ?? 0.85}>
            <line
              x1={p1.x}
              y1={p1.y}
              x2={endX}
              y2={endY}
              stroke={arr.color}
              strokeWidth={arr.width ?? 3.1}
              strokeLinecap="round"
              markerEnd={`url(#arrowhead_${i})`}
            />
          </g>
        );
      })}
    </svg>
  );
};
