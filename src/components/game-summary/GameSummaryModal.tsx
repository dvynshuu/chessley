import React, { useEffect } from 'react';
import { GameSummary, ChessGame, MoveAnalysis } from '../../chess/types';
import { CLASSIFICATION_META } from '../../chess/Classification';
import { ClassificationIcon } from '../chessboard/ClassificationIcon';
import { X, Award, AlertTriangle, Download } from 'lucide-react';

interface GameSummaryModalProps {
  game: ChessGame;
  summary: GameSummary;
  analyses: Record<number, MoveAnalysis>;
  isOpen: boolean;
  onClose: () => void;
  onSelectPly: (ply: number) => void;
  onOpenExport: () => void;
}

export const GameSummaryModal: React.FC<GameSummaryModalProps> = ({
  game,
  summary,
  analyses,
  isOpen,
  onClose,
  onSelectPly,
  onOpenExport,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const classifications = [
    'brilliant',
    'great',
    'best',
    'excellent',
    'good',
    'book',
    'inaccuracy',
    'mistake',
    'blunder',
    'missed_win',
  ] as const;

  const fmtAcc = (val: number) => (val > 0 ? `${val}%` : '—');

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
        padding: '16px',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="summary-modal-title"
        style={{
          width: '100%',
          maxWidth: '640px',
          maxHeight: '90vh',
          backgroundColor: '#262421',
          borderRadius: '8px',
          border: '1px solid #3c3a37',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.75)',
          color: '#ffffff',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            backgroundColor: '#21201d',
            borderBottom: '1px solid #1b1a17',
          }}
        >
          <div>
            <h2 id="summary-modal-title" style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
              Game Review
            </h2>
            <div style={{ fontSize: '12px', color: '#9e9c99', marginTop: '2px' }}>
              {game.white.name} vs {game.black.name} ({game.result})
              {game.opening ? ` • ${game.eco ? `${game.eco} ` : ''}${game.opening}` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close game review dialog"
            style={{
              background: 'none',
              border: 'none',
              color: '#9e9c99',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '4px',
              display: 'flex',
            }}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div
          style={{
            padding: '18px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* White vs Black Accuracy Tiles */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '12px',
            }}
          >
            <div
              style={{
                backgroundColor: '#302e2b',
                borderRadius: '6px',
                padding: '14px',
                border: '1px solid #3c3a37',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
                {game.white.name}
              </div>
              <div
                className="tabular-nums"
                style={{
                  display: 'inline-block',
                  marginTop: '8px',
                  padding: '6px 16px',
                  borderRadius: '6px',
                  backgroundColor: '#ffffff',
                  color: '#262421',
                  fontSize: '26px',
                  fontWeight: 900,
                }}
              >
                {summary.whiteAccuracy}%
              </div>
              <div style={{ fontSize: '11px', color: '#9e9c99', marginTop: '6px' }}>
                White Accuracy
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#302e2b',
                borderRadius: '6px',
                padding: '14px',
                border: '1px solid #3c3a37',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
                {game.black.name}
              </div>
              <div
                className="tabular-nums"
                style={{
                  display: 'inline-block',
                  marginTop: '8px',
                  padding: '6px 16px',
                  borderRadius: '6px',
                  backgroundColor: '#1b1a17',
                  color: '#ffffff',
                  border: '1px solid #484541',
                  fontSize: '26px',
                  fontWeight: 900,
                }}
              >
                {summary.blackAccuracy}%
              </div>
              <div style={{ fontSize: '11px', color: '#9e9c99', marginTop: '6px' }}>
                Black Accuracy
              </div>
            </div>
          </div>

          {/* Classification Breakdown */}
          <div
            style={{
              backgroundColor: '#21201d',
              borderRadius: '6px',
              padding: '12px',
              border: '1px solid #363431',
            }}
          >
            <div
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: '#c3c2c0',
                marginBottom: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Award size={15} color="#81b64c" aria-hidden="true" />
              Move Classifications
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <caption className="sr-only">
                Move classification breakdown comparing White and Black counts
              </caption>
              <thead>
                <tr style={{ color: '#9e9c99', fontSize: '11px', textTransform: 'uppercase' }}>
                  <th scope="col" style={{ padding: '4px 8px', textAlign: 'center', width: '56px' }}>
                    White
                  </th>
                  <th scope="col" style={{ padding: '4px 8px', textAlign: 'center' }}>
                    Classification
                  </th>
                  <th scope="col" style={{ padding: '4px 8px', textAlign: 'center', width: '56px' }}>
                    Black
                  </th>
                </tr>
              </thead>
              <tbody>
                {classifications.map((key, idx) => {
                  const meta = CLASSIFICATION_META[key];
                  const countW = summary.classificationCounts.w[key] || 0;
                  const countB = summary.classificationCounts.b[key] || 0;

                  return (
                    <tr
                      key={key}
                      className="tabular-nums"
                      style={{
                        backgroundColor: idx % 2 === 0 ? '#262421' : '#2b2926',
                      }}
                    >
                      <td
                        style={{
                          fontWeight: 700,
                          textAlign: 'center',
                          color: countW > 0 ? '#ffffff' : '#62605d',
                          padding: '6px 8px',
                        }}
                      >
                        {countW}
                      </td>
                      <td style={{ textAlign: 'center', color: meta.color, fontWeight: 700, padding: '6px 8px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <ClassificationIcon classification={key} size={18} />
                          <span>{meta.name}</span>
                        </span>
                      </td>
                      <td
                        style={{
                          fontWeight: 700,
                          textAlign: 'center',
                          color: countB > 0 ? '#ffffff' : '#62605d',
                          padding: '6px 8px',
                        }}
                      >
                        {countB}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Phase Accuracy */}
          <div
            style={{
              backgroundColor: '#21201d',
              borderRadius: '6px',
              padding: '12px',
              border: '1px solid #363431',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#c3c2c0', marginBottom: '8px' }}>
              Phase Accuracy (White / Black)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              <div style={{ textAlign: 'center', backgroundColor: '#262421', padding: '8px', borderRadius: '4px' }}>
                <div style={{ fontSize: '11px', color: '#9e9c99' }}>Opening</div>
                <div className="tabular-nums" style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>
                  {fmtAcc(summary.openingAccuracy.w)} / {fmtAcc(summary.openingAccuracy.b)}
                </div>
              </div>
              <div style={{ textAlign: 'center', backgroundColor: '#262421', padding: '8px', borderRadius: '4px' }}>
                <div style={{ fontSize: '11px', color: '#9e9c99' }}>Middlegame</div>
                <div className="tabular-nums" style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>
                  {fmtAcc(summary.middlegameAccuracy.w)} / {fmtAcc(summary.middlegameAccuracy.b)}
                </div>
              </div>
              <div style={{ textAlign: 'center', backgroundColor: '#262421', padding: '8px', borderRadius: '4px' }}>
                <div style={{ fontSize: '11px', color: '#9e9c99' }}>Endgame</div>
                <div className="tabular-nums" style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>
                  {fmtAcc(summary.endgameAccuracy.w)} / {fmtAcc(summary.endgameAccuracy.b)}
                </div>
              </div>
            </div>
          </div>

          {/* Key Turning Points */}
          {summary.criticalMoments.length > 0 && (
            <div
              style={{
                backgroundColor: '#21201d',
                borderRadius: '6px',
                padding: '12px',
                border: '1px solid #363431',
              }}
            >
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#dad8d6',
                  marginBottom: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <AlertTriangle size={15} color="#ffa459" aria-hidden="true" />
                Key Turning Points ({summary.criticalMoments.length})
              </div>

              <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
                {summary.criticalMoments.slice(0, 12).map((ply) => {
                  const a = analyses[ply];
                  if (!a) return null;
                  const meta = CLASSIFICATION_META[a.classification];
                  const isPositive = a.classification === 'brilliant' || a.classification === 'great';

                  return (
                    <button
                      key={`crit_${ply}`}
                      type="button"
                      aria-label={`Jump to move ${a.moveNumber}${a.color === 'w' ? '' : '…'} ${a.san}, ${meta.name}`}
                      onClick={() => {
                        onSelectPly(ply);
                        onClose();
                      }}
                      style={{
                        padding: '8px 10px',
                        backgroundColor: '#302e2b',
                        border: `1px solid ${meta.color}`,
                        borderRadius: '6px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        minWidth: '120px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '3px',
                        flexShrink: 0,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="tabular-nums" style={{ fontSize: '11px', color: '#9e9c99' }}>
                          {a.moveNumber}
                          {a.color === 'w' ? '.' : '…'}
                        </span>
                        <ClassificationIcon classification={a.classification} size={16} />
                      </div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
                        {a.san}
                      </div>
                      <div
                        className="tabular-nums"
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          color: isPositive ? meta.color : '#fa412d',
                        }}
                      >
                        {isPositive ? meta.name : `-${a.winProbabilityLoss}% win`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
            padding: '12px 18px',
            borderTop: '1px solid #1b1a17',
            backgroundColor: '#21201d',
          }}
        >
          <button
            type="button"
            className="chesscom-btn-dark"
            onClick={onOpenExport}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              fontSize: '13px',
            }}
          >
            <Download size={15} aria-hidden="true" />
            Export PGN
          </button>
          <button
            type="button"
            className="chesscom-btn-green"
            onClick={onClose}
            style={{
              padding: '8px 18px',
              fontSize: '13px',
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
