import React from 'react';
import { Play, Pause, Award, AlertCircle, RotateCcw } from 'lucide-react';
import { ChessGame, GameSummary } from '../../chess/types';
import { AnalysisGlobalStatus } from '../../state/analysisStore';

interface AnalysisBannerProps {
  game: ChessGame;
  analysisStatus: AnalysisGlobalStatus;
  progressPercent: number;
  completedPlies: number;
  totalPlies: number;
  summary: GameSummary | null;
  error: string | null;
  onStartReview: () => void;
  onPauseReview: () => void;
  onResumeReview: () => void;
  onOpenSummary: () => void;
}

export const AnalysisBanner: React.FC<AnalysisBannerProps> = ({
  game,
  analysisStatus,
  progressPercent,
  completedPlies,
  totalPlies,
  summary,
  error,
  onStartReview,
  onPauseReview,
  onResumeReview,
  onOpenSummary,
}) => {
  if (analysisStatus === 'error') {
    return (
      <div
        role="alert"
        style={{
          padding: '12px 14px',
          backgroundColor: '#21201d',
          borderBottom: '1px solid #1b1a17',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            color: '#ffb4aa',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertCircle size={15} color="#fa412d" aria-hidden="true" />
            {error || 'Game Review encountered an engine error.'}
          </span>
          <button
            type="button"
            className="chesscom-btn-green"
            onClick={onStartReview}
            style={{
              padding: '5px 12px',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              flexShrink: 0,
            }}
          >
            <RotateCcw size={13} aria-hidden="true" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (analysisStatus === 'idle') {
    if (game.moves.length === 0) {
      return (
        <div
          style={{
            padding: '10px 14px',
            backgroundColor: '#21201d',
            borderBottom: '1px solid #1b1a17',
            fontSize: '12px',
            color: '#9e9c99',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>Live Position Analysis</span>
          <span style={{ color: '#81b64c', fontWeight: 700 }}>Stockfish 19 Active</span>
        </div>
      );
    }

    return (
      <div
        style={{
          padding: '12px 14px',
          backgroundColor: '#21201d',
          borderBottom: '1px solid #1b1a17',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <button
          type="button"
          className="chesscom-btn-green"
          onClick={onStartReview}
          style={{
            width: '100%',
            padding: '11px 16px',
            fontSize: '15px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <Play size={16} fill="#ffffff" aria-hidden="true" />
          <span>Start Game Review</span>
        </button>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: '#9e9c99',
            gap: '8px',
          }}
        >
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {game.opening || (game.eco ? `ECO ${game.eco}` : 'Loaded Game')}
          </span>
          <span className="tabular-nums" style={{ flexShrink: 0 }}>
            {Math.ceil(game.moves.length / 2)} moves
          </span>
        </div>
      </div>
    );
  }

  if (analysisStatus === 'analyzing' || analysisStatus === 'paused') {
    const isPass2 = progressPercent >= 70;
    return (
      <div
        style={{
          padding: '12px 14px',
          backgroundColor: '#21201d',
          borderBottom: '1px solid #1b1a17',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
            {analysisStatus === 'analyzing'
              ? isPass2
                ? 'Refining Key Moments…'
                : 'Scanning Positions…'
              : 'Review Paused'}
            <span className="tabular-nums" style={{ color: '#81b64c', marginLeft: '8px' }}>
              {progressPercent}%
            </span>
          </div>

          {analysisStatus === 'analyzing' ? (
            <button
              type="button"
              className="chesscom-btn-dark"
              onClick={onPauseReview}
              style={{
                padding: '5px 10px',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Pause size={13} aria-hidden="true" />
              Pause
            </button>
          ) : (
            <button
              type="button"
              className="chesscom-btn-green"
              onClick={onResumeReview}
              style={{
                padding: '5px 12px',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Play size={13} fill="#ffffff" aria-hidden="true" />
              Resume
            </button>
          )}
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          style={{
            width: '100%',
            height: '6px',
            backgroundColor: '#363431',
            borderRadius: '3px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${progressPercent}%`,
              height: '100%',
              backgroundColor: '#81b64c',
              transition: 'width 0.2s ease',
            }}
          />
        </div>

        <div className="tabular-nums" style={{ fontSize: '11px', color: '#9e9c99' }}>
          Evaluated {completedPlies} of {totalPlies} positions with Stockfish 19
        </div>
      </div>
    );
  }

  if (analysisStatus === 'complete' && summary) {
    return (
      <div
        style={{
          padding: '10px 14px',
          backgroundColor: '#21201d',
          borderBottom: '1px solid #1b1a17',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span
            className="tabular-nums"
            style={{
              padding: '3px 8px',
              borderRadius: '4px',
              backgroundColor: '#ffffff',
              color: '#262421',
              fontSize: '12px',
              fontWeight: 800,
            }}
          >
            {summary.whiteAccuracy}%
          </span>
          <span style={{ fontSize: '11px', color: '#9e9c99', fontWeight: 600 }}>vs</span>
          <span
            className="tabular-nums"
            style={{
              padding: '3px 8px',
              borderRadius: '4px',
              backgroundColor: '#363431',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 800,
            }}
          >
            {summary.blackAccuracy}%
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            className="chesscom-btn-dark"
            onClick={onStartReview}
            title="Re-run Game Review with current engine settings"
            aria-label="Re-run Game Review"
            style={{
              padding: '6px 8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RotateCcw size={13} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="chesscom-btn-green"
            onClick={onOpenSummary}
            style={{
              padding: '6px 12px',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <Award size={14} aria-hidden="true" />
            Full Report
          </button>
        </div>
      </div>
    );
  }

  return null;
};
