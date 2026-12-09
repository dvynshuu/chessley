import React from 'react';
import { MoveClassification } from '../../chess/types';
import { CLASSIFICATION_META } from '../../chess/Classification';

interface ClassificationIconProps {
  classification: MoveClassification;
  size?: number;
}

export const ClassificationIcon: React.FC<ClassificationIconProps> = ({
  classification,
  size = 18,
}) => {
  const meta = CLASSIFICATION_META[classification];

  const renderGlyph = () => {
    switch (classification) {
      case 'book':
        return (
          <svg
            viewBox="0 0 16 16"
            width={Math.round(size * 0.6)}
            height={Math.round(size * 0.6)}
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2.5 3.5C4.5 3.5 6.8 4 8 5C9.2 4 11.5 3.5 13.5 3.5V12C11.5 12 9.2 12.4 8 13.3C6.8 12.4 4.5 12 2.5 12V3.5Z"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M8 5V13.2" stroke="#ffffff" strokeWidth="1.3" />
          </svg>
        );
      case 'best':
        return (
          <svg
            viewBox="0 0 16 16"
            width={Math.round(size * 0.58)}
            height={Math.round(size * 0.58)}
            fill="#ffffff"
            aria-hidden="true"
          >
            <path d="M8 1.5l1.95 4.05L14.4 6.2l-3.2 3.1.76 4.45L8 11.62l-3.96 2.13.76-4.45-3.2-3.1 4.45-.65L8 1.5z" />
          </svg>
        );
      case 'missed_win':
        return (
          <svg
            viewBox="0 0 16 16"
            width={Math.round(size * 0.54)}
            height={Math.round(size * 0.54)}
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 4l8 8M12 4l-8 8"
              stroke="#ffffff"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </svg>
        );
      case 'excellent':
      case 'good':
        return (
          <svg
            viewBox="0 0 16 16"
            width={Math.round(size * 0.56)}
            height={Math.round(size * 0.56)}
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M3.5 8.5l3 3 6-6.5"
              stroke="#ffffff"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      default:
        return (
          <span
            style={{
              fontSize: `${Math.max(8, Math.round(size * (meta.symbol.length > 1 ? 0.46 : 0.56)))}px`,
              fontWeight: 900,
              lineHeight: 1,
              letterSpacing: '-0.5px',
              fontFamily: "'Inter', sans-serif",
            }}
          >
            {meta.symbol}
          </span>
        );
    }
  };

  return (
    <span
      aria-hidden="true"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        backgroundColor: meta.color,
        color: '#ffffff',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {renderGlyph()}
    </span>
  );
};
