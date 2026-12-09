import React from 'react';
import { Award, AlertTriangle, Play, ChevronRight } from 'lucide-react';
import { ChessGame, GameSummary, MoveAnalysis } from '../../chess/types';
import { CLASSIFICATION_META } from '../../chess/Classification';
import { AnalysisGlobalStatus } from '../../state/analysisStore';
import { ClassificationIcon } from '../chessboard/ClassificationIcon';

interface GameReviewPanelProps {
  game: ChessGame;
  summary: GameSummary | null;
  analyses: Record<number, MoveAnalysis>;
  analysisStatus: AnalysisGlobalStatus;
  onStartReview: () => void;
  onSelectMomentPly: (ply: number) => void;
  onOpenFullReport?: () => void;
}

const REVIEW_CLASSIFICATIONS = [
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

export const GameReviewPanel: React.FC<GameReviewPanelProps> = ({
  game,
  summary,
  analyses,
  analysisStatus,
  onStartReview,
  onSelectMomentPly,
  onOpenFullReport,
}) => {
  if (!summary || game.moves.length === 0) {
    return (
      <div
        style={{
          padding: '24px 16px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '12px',
          flex: 1,
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: '52px',
            height: '52px',
            borderRadius: '12px',
            backgroundColor: '#302e2b',
            border: '1px solid #3c3a37',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Award size={26} color="#81b64c" aria-hidden="true" />
        </div>
        <div style={{ fontSize: '16px', fontWeight: 800, color: '#ffffff' }}>
          {game.moves.length === 0 ? 'Position Analysis Mode' : 'Game Review Ready'}
        </div>
        <div style={{ fontSize: '13px', color: '#9e9c99', maxWidth: '300px', lineHeight: 1.5 }}>
          {game.moves.length === 0
            ? 'Load a game or play moves on the board to run a full move-by-move Stockfish 19 Game Review.'
            : 'Run Stockfish 19 Game Review to compute player accuracy, classify every move, and surface key turning points.'}
        </div>
        {analysisStatus === 'idle' && game.moves.length > 0 && (
          <button
            type="button"
            className="chesscom-btn-green"
            onClick={onStartReview}
            style={{
              padding: '10px 20px',
              fontSize: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginTop: '4px',
            }}
          >
            <Play size={15} fill="#ffffff" aria-hidden="true" />
            Start Game Review
          </button>
        )}
      </div>
    );
  }

  const fmtPhaseAcc = (val: number) => (val > 0 ? `${val}%` : '—');

  return (
    <div
      style={{
        flex: 1,
        overflowY: 'auto',
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      {/* Accuracy Tiles */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        <div
          style={{
            backgroundColor: '#302e2b',
            borderRadius: '6px',
            padding: '10px',
            textAlign: 'center',
            border: '1px solid #3c3a37',
          }}
        >
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#c3c2c0',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {game.white.name}
          </div>
          <div
            className="tabular-nums"
            style={{
              display: 'inline-block',
              marginTop: '6px',
              padding: '4px 12px',
              borderRadius: '4px',
              backgroundColor: '#ffffff',
              color: '#262421',
              fontSize: '20px',
              fontWeight: 900,
            }}
          >
            {summary.whiteAccuracy}%
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#302e2b',
            borderRadius: '6px',
            padding: '10px',
            textAlign: 'center',
            border: '1px solid #3c3a37',
          }}
        >
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#c3c2c0',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {game.black.name}
          </div>
          <div
            className="tabular-nums"
            style={{
              display: 'inline-block',
              marginTop: '6px',
              padding: '4px 12px',
              borderRadius: '4px',
              backgroundColor: '#1b1a17',
              color: '#ffffff',
              border: '1px solid #484541',
              fontSize: '20px',
              fontWeight: 900,
            }}
          >
            {summary.blackAccuracy}%
          </div>
        </div>
      </div>

      {/* Classification Breakdown */}
      <div
        style={{
          backgroundColor: '#21201d',
          borderRadius: '6px',
          padding: '8px',
          border: '1px solid #363431',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
          <tbody>
            {REVIEW_CLASSIFICATIONS.map((key, idx) => {
              const meta = CLASSIFICATION_META[key];
              const countW = summary.classificationCounts.w[key] || 0;
              const countB = summary.classificationCounts.b[key] || 0;
              return (
                <tr
                  key={key}
                  className="tabular-nums"
                  style={{ backgroundColor: idx % 2 === 0 ? '#262421' : '#2b2926' }}
                >
                  <td
                    style={{
                      padding: '5px 8px',
                      textAlign: 'center',
                      fontWeight: 700,
                      width: '44px',
                      color: countW > 0 ? '#ffffff' : '#62605d',
                    }}
                  >
                    {countW}
                  </td>
                  <td style={{ padding: '5px 8px', textAlign: 'center', fontWeight: 700, color: meta.color }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                      <ClassificationIcon classification={key} size={17} />
                      <span>{meta.name}</span>
                    </span>
                  </td>
                  <td
                    style={{
                      padding: '5px 8px',
                      textAlign: 'center',
                      fontWeight: 700,
                      width: '44px',
                      color: countB > 0 ? '#ffffff' : '#62605d',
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

      {/* Phase Accuracy Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '6px',
        }}
      >
        {[
          { label: 'Opening', val: summary.openingAccuracy },
          { label: 'Middlegame', val: summary.middlegameAccuracy },
          { label: 'Endgame', val: summary.endgameAccuracy },
        ].map((phase) => (
          <div
            key={phase.label}
            style={{
              backgroundColor: '#21201d',
              borderRadius: '5px',
              padding: '7px 6px',
              border: '1px solid #363431',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '10px', color: '#9e9c99', fontWeight: 600 }}>{phase.label}</div>
            <div className="tabular-nums" style={{ fontSize: '12px', fontWeight: 700, marginTop: '2px' }}>
              {fmtPhaseAcc(phase.val.w)} / {fmtPhaseAcc(phase.val.b)}
            </div>
          </div>
        ))}
      </div>

      {/* Key Turning Points */}
      {summary.criticalMoments.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: '#dad8d6',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <AlertTriangle size={14} color="#ffa459" aria-hidden="true" />
            Key Turning Points ({summary.criticalMoments.length})
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {summary.criticalMoments.slice(0, 10).map((ply) => {
              const a = analyses[ply];
              if (!a) return null;
              const meta = CLASSIFICATION_META[a.classification];
              return (
                <button
                  key={`inline_crit_${ply}`}
                  type="button"
                  onClick={() => onSelectMomentPly(ply)}
                  style={{
                    padding: '5px 9px',
                    backgroundColor: '#302e2b',
                    border: `1px solid ${meta.color}`,
                    borderRadius: '5px',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span style={{ color: '#9e9c99' }}>
                    {a.moveNumber}
                    {a.color === 'w' ? '.' : '…'}
                  </span>
                  <span>{a.san}</span>
                  <ClassificationIcon classification={a.classification} size={16} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {onOpenFullReport && (
        <button
          type="button"
          className="chesscom-btn-dark"
          onClick={onOpenFullReport}
          style={{
            width: '100%',
            padding: '8px 12px',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            marginTop: '2px',
          }}
        >
          <span>Open Detailed Report</span>
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
