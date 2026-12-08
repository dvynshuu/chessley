import React, { useRef, useEffect, useState } from 'react';
import { ChessGame, MoveAnalysis } from '../../chess/types';
import { scoreToNumeric, formatScore } from '../../chess/EvaluationUtils';
import { CLASSIFICATION_META } from '../../chess/Classification';

interface EvaluationChartProps {
  game: ChessGame;
  analyses: Record<number, MoveAnalysis>;
  currentPly: number;
  onSelectPly: (ply: number) => void;
  height?: number;
}

export const EvaluationChart: React.FC<EvaluationChartProps> = ({
  game,
  analyses,
  currentPly,
  onSelectPly,
  height = 84,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverPly, setHoverPly] = useState<number | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  const totalPlies = game.moves.length;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateDimensions = () => {
      const rect = canvas.getBoundingClientRect();
      setDimensions((prev) => {
        if (prev.width === rect.width && prev.height === rect.height) return prev;
        return { width: rect.width, height: rect.height };
      });
    };

    updateDimensions();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateDimensions());
      ro.observe(canvas);
    }

    window.addEventListener('resize', updateDimensions);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateDimensions);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || dimensions.width;
    const h = rect.height || dimensions.height;

    if (width <= 0 || h <= 0) return;

    canvas.width = width * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    // Chess.com dark graph backdrop
    ctx.fillStyle = '#383633';
    ctx.fillRect(0, 0, width, h);

    const midY = h / 2;

    // Bottom dark half for Black
    ctx.fillStyle = '#21201d';
    ctx.fillRect(0, midY, width, h - midY);

    if (totalPlies === 0) return;

    const maxEvalCp = 600;
    const scoreToY = (scoreCp: number): number => {
      const clamped = Math.max(-maxEvalCp, Math.min(maxEvalCp, scoreCp));
      return midY - (clamped / maxEvalCp) * (midY * 0.9);
    };

    const points: Array<{ x: number; y: number; ply: number; cp: number; analysis?: MoveAnalysis }> = [];
    points.push({ x: 0, y: scoreToY(20), ply: 0, cp: 20 });

    for (let i = 1; i <= totalPlies; i++) {
      const x = (i / totalPlies) * width;
      const analysis = analyses[i];
      const cp = analysis ? scoreToNumeric(analysis.playedScoreAfter) : points[points.length - 1].cp;
      points.push({ x, y: scoreToY(cp), ply: i, cp, analysis });
    }

    // White advantage fill (Crisp Chess.com solid white mountain above 0.0)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(points[0].x, h);
    for (const pt of points) {
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.lineTo(points[points.length - 1].x, h);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#f3f2ef';
    ctx.fillRect(0, 0, width, h);
    ctx.restore();

    // Black advantage fill (where curve goes below midY)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, midY, width, h - midY);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(points[0].x, midY);
    for (const pt of points) {
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.lineTo(points[points.length - 1].x, midY);
    ctx.closePath();
    ctx.fillStyle = '#181715';
    ctx.fill();
    ctx.restore();

    // Equality 0.00 midline
    ctx.strokeStyle = 'rgba(130, 128, 124, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();

    // Classification dots on critical moves
    for (const pt of points) {
      if (!pt.analysis) continue;
      const c = pt.analysis.classification;
      if (c === 'blunder' || c === 'mistake' || c === 'brilliant' || c === 'missed_win') {
        const meta = CLASSIFICATION_META[c];
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, c === 'blunder' || c === 'brilliant' ? 3.8 : 3, 0, Math.PI * 2);
        ctx.fillStyle = meta.color;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Current Ply Vertical Indicator
    if (currentPly >= 0 && currentPly <= totalPlies) {
      const curX = (currentPly / totalPlies) * width;
      ctx.save();
      ctx.strokeStyle = '#81b64c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(curX, 0);
      ctx.lineTo(curX, h);
      ctx.stroke();

      ctx.fillStyle = '#81b64c';
      ctx.beginPath();
      ctx.arc(curX, midY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }, [game, analyses, currentPly, totalPlies, dimensions]);

  const computePlyFromClientX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas || totalPlies === 0) return 0;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    return Math.round((x / rect.width) * totalPlies);
  };

  const hoverAnalysis = hoverPly ? analyses[hoverPly] : null;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div
        style={{
          width: '100%',
          height: `${height}px`,
          backgroundColor: '#21201d',
          borderRadius: '4px',
          border: '1px solid #1b1a17',
          overflow: 'hidden',
          cursor: 'pointer',
          position: 'relative',
        }}
      >
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="slider"
          aria-label="Evaluation flow chart"
          aria-valuemin={0}
          aria-valuemax={totalPlies}
          aria-valuenow={currentPly}
          aria-valuetext={currentPly === 0 ? 'Start position' : `Ply ${currentPly}`}
          style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
          onMouseMove={(e) => setHoverPly(computePlyFromClientX(e.clientX))}
          onMouseLeave={() => setHoverPly(null)}
          onClick={(e) => onSelectPly(computePlyFromClientX(e.clientX))}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            if (touch) {
              const p = computePlyFromClientX(touch.clientX);
              setHoverPly(p);
              onSelectPly(p);
            }
          }}
          onTouchMove={(e) => {
            const touch = e.touches[0];
            if (touch) {
              const p = computePlyFromClientX(touch.clientX);
              setHoverPly(p);
              onSelectPly(p);
            }
          }}
          onTouchEnd={() => setHoverPly(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onSelectPly(Math.max(0, currentPly - 1));
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              onSelectPly(Math.min(totalPlies, currentPly + 1));
            } else if (e.key === 'Home') {
              e.preventDefault();
              onSelectPly(0);
            } else if (e.key === 'End') {
              e.preventDefault();
              onSelectPly(totalPlies);
            }
          }}
        />

        {hoverPly !== null && totalPlies > 0 && (
          <div
            className="tabular-nums"
            style={{
              position: 'absolute',
              top: '5px',
              left: `${Math.min(82, Math.max(18, (hoverPly / totalPlies) * 100))}%`,
              transform: 'translateX(-50%)',
              backgroundColor: '#262421',
              border: '1px solid #484541',
              borderRadius: '4px',
              padding: '2px 8px',
              fontSize: '11px',
              fontWeight: 700,
              color: '#ffffff',
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.55)',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            {hoverPly === 0 ? (
              <span>Start</span>
            ) : (
              <>
                <span style={{ color: '#9e9c99' }}>
                  {Math.floor((hoverPly - 1) / 2) + 1}
                  {hoverPly % 2 === 1 ? '.' : '…'}
                </span>
                {hoverAnalysis && <span style={{ color: '#ffffff' }}>{hoverAnalysis.san}</span>}
                <span style={{ color: '#81b64c' }}>
                  {hoverAnalysis ? formatScore(hoverAnalysis.playedScoreAfter) : '—'}
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
