import React from 'react';
import { EngineScore, PieceColor } from '../../chess/types';
import { getEvaluationBarPercentage, formatScore } from '../../chess/EvaluationUtils';

interface EvaluationBarProps {
  score: EngineScore | null;
  orientation: PieceColor;
  isAnalyzing?: boolean;
}

export const EvaluationBar: React.FC<EvaluationBarProps> = ({
  score,
  orientation,
  isAnalyzing = false,
}) => {
  const currentScore = score || { type: 'cp', value: 0 };
  const whitePercent = getEvaluationBarPercentage(currentScore);
  const rawText = formatScore(currentScore, 'w');
  // Chess.com strips leading '+' inside the compact eval bar for clean readability (e.g. "1.4" instead of "+1.4")
  const scoreText = rawText.startsWith('+') ? rawText.slice(1) : rawText;

  const isWhiteLeading =
    currentScore.type === 'mate'
      ? currentScore.value > 0 || (currentScore.value === 0 && !Object.is(currentScore.value, -0))
      : currentScore.value >= 0;

  const isBadgeAtBottom = orientation === 'w' ? isWhiteLeading : !isWhiteLeading;

  return (
    <div
      role="meter"
      aria-label={`Position evaluation: ${rawText}`}
      aria-valuenow={Math.round(whitePercent)}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{
        width: '28px',
        height: '100%',
        minHeight: '240px',
        borderRadius: '3px',
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        flexDirection: orientation === 'w' ? 'column' : 'column-reverse',
        userSelect: 'none',
        backgroundColor: '#403d39',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)',
        flexShrink: 0,
      }}
    >
      {/* Black Section (#403d39) */}
      <div
        style={{
          width: '100%',
          height: `${100 - whitePercent}%`,
          backgroundColor: '#403d39',
          transition: 'height 0.32s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />

      {/* White Section (#ffffff) */}
      <div
        style={{
          width: '100%',
          height: `${whitePercent}%`,
          backgroundColor: '#ffffff',
          transition: 'height 0.32s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />

      {/* Chess.com Flush Eval Label Inside Bar */}
      <div
        className="tabular-nums"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          [isBadgeAtBottom ? 'bottom' : 'top']: '5px',
          textAlign: 'center',
          fontSize: '10px',
          fontWeight: 800,
          fontFamily: "'Inter', sans-serif",
          color: isWhiteLeading ? '#302e2b' : '#ffffff',
          pointerEvents: 'none',
          letterSpacing: '-0.4px',
          zIndex: 10,
        }}
      >
        {scoreText}
      </div>

      {/* Subtle Analyzing Dot */}
      {isAnalyzing && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '5px',
            height: '5px',
            borderRadius: '50%',
            backgroundColor: '#81b64c',
            animation: 'pulse 1.1s infinite',
            zIndex: 15,
          }}
        />
      )}
    </div>
  );
};
