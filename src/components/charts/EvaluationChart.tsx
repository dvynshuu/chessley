import React, { useRef, useEffect, useState } from 'react';
import { ChessGame, MoveAnalysis } from '../../chess/types';
import { evaluationToWinProbability, formatScore } from '../../chess/EvaluationUtils';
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
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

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

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Chess.com dark graph backdrop
    ctx.fillStyle = '#383633';
    ctx.fillRect(0, 0, width, h);

    const midY = h / 2;

    ctx.fillStyle = '#21201d';
    ctx.fillRect(0, midY, width, h - midY);

    if (totalPlies === 0) return;

    const wpToY = (wpWhite: number): number => {
      const clamped = Math.max(2, Math.min(98, wpWhite));
      return h - (clamped / 100) * h;
    };

    const startScore = analyses[1]?.bestScoreBefore || { type: 'cp' as const, value: 20 };
    const startWp = evaluationToWinProbability(startScore, 'w');

    const points: Array<{
      x: number;
      y: number;
      ply: number;
      wp: number;
      analysis?: MoveAnalysis;
    }> = [{ x: 0, y: wpToY(startWp), ply: 0, wp: startWp }];

    for (let i = 1; i <= totalPlies; i++) {
      const x = (i / totalPlies) * width;
      const analysis = analyses[i];
      const wp = analysis
        ? evaluationToWinProbability(analysis.playedScoreAfter, 'w')
        : points[points.length - 1].wp;
      points.push({ x, y: wpToY(wp), ply: i, wp, analysis });
    }

    // White advantage mountain fill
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

    // Black advantage fill below midline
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
    ctx.strokeStyle = 'rgba(130, 128, 124, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();

    // Classification dots on key turning points
    for (const pt of points) {
      if (!pt.analysis) continue;
      const c = pt.analysis.classification;
      if (
        c === 'blunder' ||
        c === 'mistake' ||
        c === 'brilliant' ||
        c === 'great' ||
        c === 'missed_win'
      ) {
        const meta = CLASSIFICATION_META[c];
        ctx.beginPath();
        ctx.arc(
          pt.x,
          pt.y,
          c === 'blunder' || c === 'brilliant' ? 3.8 : 3,
          0,
          Math.PI * 2
        );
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
  const hoverMove = hoverPly ? game.moves[hoverPly - 1] : null;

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
              e.stopPropagation();
              onSelectPly(Math.max(0, currentPly - 1));
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              e.stopPropagation();
              onSelectPly(Math.min(totalPlies, currentPly + 1));
            } else if (e.key === 'Home') {
              e.preventDefault();
              e.stopPropagation();
              onSelectPly(0);
            } else if (e.key === 'End') {
              e.preventDefault();
              e.stopPropagation();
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
                  {hoverMove?.moveNumber ?? Math.floor((hoverPly - 1) / 2) + 1}
                  {hoverMove?.color === 'b' || (hoverMove === undefined && hoverPly % 2 === 0)
                    ? '…'
                    : '.'}
                </span>
                {(hoverAnalysis?.san || hoverMove?.san) && (
                  <span style={{ color: '#ffffff' }}>
                    {hoverAnalysis?.san || hoverMove?.san}
                  </span>
                )}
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
