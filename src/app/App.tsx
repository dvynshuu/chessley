import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  Award,
  Upload,
  Search,
  AlertTriangle,
  BarChart2,
  List,
  GitBranch,
  RotateCcw,
} from 'lucide-react';
import { useGameStore } from '../state/gameStore';
import { useAnalysisStore } from '../state/analysisStore';
import { useSettingsStore } from '../state/settingsStore';
import { Navbar } from '../components/ui/Navbar';
import { Chessboard } from '../components/chessboard/Chessboard';
import { EvaluationBar } from '../components/evaluation/EvaluationBar';
import { PlayerHeader } from '../components/chessboard/PlayerHeader';
import { BoardControls } from '../components/chessboard/BoardControls';
import { MoveList } from '../components/move-list/MoveList';
import { EnginePanel } from '../components/engine/EnginePanel';
import { EvaluationChart } from '../components/charts/EvaluationChart';
import { GameImportModal } from '../components/game-import/GameImportModal';
import { GameSummaryModal } from '../components/game-summary/GameSummaryModal';
import { ExportModal } from '../components/export/ExportModal';
import { SettingsModal } from '../components/settings/SettingsModal';
import { SplashScreen } from '../components/ui/SplashScreen';
import { FEATURED_GAMES } from '../integrations/chesscom/GameResolver';
import { CLASSIFICATION_META } from '../chess/Classification';
import { normalizeToWhitePerspective } from '../chess/EvaluationUtils';
import { AnalysisCache } from '../analysis/AnalysisCache';
import { PieceColor } from '../chess/types';

export const App: React.FC = () => {
  const {
    game,
    currentPly,
    orientation,
    model,
    explorationMoves,
    loadGame,
    setCurrentPly,
    nextMove,
    prevMove,
    firstMove,
    lastMove,
    flipBoard,
    playBoardMove,
    exitExploration,
  } = useGameStore();

  const {
    status: analysisStatus,
    progressPercent,
    completedPlies,
    totalPlies,
    analyses,
    summary,
    interactiveResult,
    interactiveInfo,
    interactiveInfoFen,
    interactiveMultiPvLines,
    isInteractiveEvaluating,
    isMultiThreadedEngine,
    startWholeGameAnalysis,
    pauseAnalysis,
    resumeAnalysis,
    evaluateCurrentPosition,
    clearAnalysis,
  } = useAnalysisStore();

  const {
    engineMode,
    depth,
    multiPv,
    boardTheme,
    showArrows,
    soundEnabled,
    soundVolume,
    setEngineMode,
    setMultiPv,
    setSoundEnabled,
  } = useSettingsStore();

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [sidebarTab, setSidebarTab] = useState<'analysis' | 'review'>('analysis');
  const [mobileTab, setMobileTab] = useState<'moves' | 'engine' | 'review' | 'chart'>('moves');

  useEffect(() => {
    if (game.moves.length === 0) {
      loadGame(FEATURED_GAMES[0].pgn, 'pgn');
    }
  }, [game.moves.length, loadGame]);

  const isExploring = explorationMoves.length > 0;

  const currentFen = useMemo(
    () =>
      isExploring
        ? explorationMoves[explorationMoves.length - 1].fenAfter
        : model.getFenAtPly(currentPly),
    [isExploring, explorationMoves, model, currentPly]
  );

  const currentMove = useMemo(
    () =>
      isExploring
        ? explorationMoves[explorationMoves.length - 1]
        : model.getMoveAtPly(currentPly),
    [isExploring, explorationMoves, model, currentPly]
  );

  const currentMoveAnalysis = useMemo(
    () => (!isExploring && currentPly > 0 ? analyses[currentPly] : null),
    [isExploring, analyses, currentPly]
  );

  const nextMoveAnalysis = useMemo(
    () =>
      !isExploring && currentPly < game.moves.length ? analyses[currentPly + 1] : null,
    [isExploring, analyses, currentPly, game.moves.length]
  );

  const nextFenToPrefetch = useMemo(() => {
    if (isExploring || analysisStatus === 'analyzing') return null;
    if (currentPly + 1 <= game.moves.length) {
      return model.getFenAtPly(currentPly + 1);
    }
    return null;
  }, [isExploring, analysisStatus, currentPly, game.moves.length, model]);

  // Dedicated interactive engine evaluation: 0ms on cache hits, ultra-responsive 40ms debounce otherwise
  useEffect(() => {
    const syncHit = AnalysisCache.getInstance().getSync(currentFen, depth, multiPv);
    if (syncHit) {
      void evaluateCurrentPosition(currentFen, depth, multiPv, nextFenToPrefetch);
      return;
    }

    const delay = analysisStatus === 'analyzing' ? 140 : 40;
    const timer = setTimeout(() => {
      void evaluateCurrentPosition(currentFen, depth, multiPv, nextFenToPrefetch);
    }, delay);

    return () => clearTimeout(timer);
  }, [
    currentFen,
    depth,
    multiPv,
    analysisStatus,
    nextFenToPrefetch,
    evaluateCurrentPosition,
  ]);

  const topPlayer = orientation === 'w' ? game.black : game.white;
  const topColor = orientation === 'w' ? 'b' : 'w';
  const bottomPlayer = orientation === 'w' ? game.white : game.black;
  const bottomColor = orientation === 'w' ? 'w' : 'b';

  const sideToMove =
    (currentFen.split(' ')[1] as PieceColor) || (currentPly % 2 === 0 ? 'w' : 'b');
  const lastMoveCoords = currentMove ? { from: currentMove.from, to: currentMove.to } : null;

  const isInteractiveMatchingFen = interactiveResult?.fen === currentFen;
  const currentInteractiveResult = isInteractiveMatchingFen ? interactiveResult : null;

  const isStreamingMatchingFen = interactiveInfoFen === currentFen;

  const currentInteractiveInfo = isStreamingMatchingFen ? interactiveInfo : null;
  const currentMultiPvLines = isStreamingMatchingFen ? interactiveMultiPvLines : [];

  const bestMove =
    currentInteractiveInfo?.pv?.[0] ||
    currentInteractiveResult?.bestMove ||
    nextMoveAnalysis?.bestMove ||
    null;

  // Live White-normalized score updates on every streaming depth!
  const activeScore = useMemo(() => {
    if (currentInteractiveInfo?.score) {
      return normalizeToWhitePerspective(currentInteractiveInfo.score, sideToMove);
    }
    if (currentInteractiveResult?.normalizedScore) {
      return currentInteractiveResult.normalizedScore;
    }
    if (currentPly === 0 && !isExploring) {
      return nextMoveAnalysis?.bestScoreBefore || null;
    }
    return currentMoveAnalysis?.playedScoreAfter || null;
  }, [
    currentInteractiveInfo,
    currentInteractiveResult,
    currentPly,
    isExploring,
    nextMoveAnalysis,
    currentMoveAnalysis,
    sideToMove,
  ]);

  const topAccuracy = summary
    ? topColor === 'w'
      ? summary.whiteAccuracy
      : summary.blackAccuracy
    : undefined;
  const bottomAccuracy = summary
    ? bottomColor === 'w'
      ? summary.whiteAccuracy
      : summary.blackAccuracy
    : undefined;

  const handlePlayUciMove = useCallback(
    (uci: string) => {
      if (!uci || uci.length < 4) return;
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promo = uci.length > 4 ? uci[4] : undefined;
      playBoardMove(from, to, promo);
    },
    [playBoardMove]
  );

  const renderAnalysisActionBanner = () => {
    if (analysisStatus === 'idle') {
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
            onClick={() => startWholeGameAnalysis(game, currentPly)}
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
            }}
          >
            <span>{game.opening || (game.eco ? `Opening ${game.eco}` : 'Loaded Game')}</span>
            <span className="tabular-nums">{game.moves.length} plies</span>
          </div>
        </div>
      );
    }

    if (analysisStatus === 'analyzing' || analysisStatus === 'paused') {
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
              {analysisStatus === 'analyzing' ? 'Reviewing Game…' : 'Review Paused'}
              <span className="tabular-nums" style={{ color: '#81b64c', marginLeft: '8px' }}>
                {progressPercent}%
              </span>
            </div>

            {analysisStatus === 'analyzing' ? (
              <button
                type="button"
                className="chesscom-btn-dark"
                onClick={pauseAnalysis}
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
                onClick={resumeAnalysis}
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
            Evaluated {completedPlies} of {totalPlies} tasks with Stockfish 19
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
            gap: '10px',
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

          <button
            type="button"
            className="chesscom-btn-green"
            onClick={() => setIsSummaryOpen(true)}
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
      );
    }

    return null;
  };

  const renderInlineReviewContent = () => {
    if (!summary) {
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
            Game Review Ready
          </div>
          <div style={{ fontSize: '13px', color: '#9e9c99', maxWidth: '300px', lineHeight: 1.5 }}>
            Run Stockfish 19 Game Review to compute player accuracy, classify every move, and surface key turning points.
          </div>
          {analysisStatus === 'idle' && (
            <button
              type="button"
              className="chesscom-btn-green"
              onClick={() => startWholeGameAnalysis(game, currentPly)}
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
              {classifications.map((key, idx) => {
                const meta = CLASSIFICATION_META[key];
                const countW = summary.classificationCounts.w[key] || 0;
                const countB = summary.classificationCounts.b[key] || 0;
                return (
                  <tr
                    key={key}
                    className="tabular-nums"
                    style={{ backgroundColor: idx % 2 === 0 ? '#262421' : '#2b2926' }}
                  >
                    <td style={{ padding: '5px 8px', textAlign: 'center', fontWeight: 700, width: '44px' }}>
                      {countW}
                    </td>
                    <td style={{ padding: '5px 8px', textAlign: 'center', fontWeight: 700, color: meta.color }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: '16px',
                            height: '16px',
                            borderRadius: '50%',
                            backgroundColor: meta.color,
                            color: '#ffffff',
                            fontSize: '9px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {meta.symbol}
                        </span>
                        {meta.name}
                      </span>
                    </td>
                    <td style={{ padding: '5px 8px', textAlign: 'center', fontWeight: 700, width: '44px' }}>
                      {countB}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {summary.criticalMoments.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: '#fa412d',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <AlertTriangle size={14} aria-hidden="true" />
              Key Moments
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {summary.criticalMoments.slice(0, 8).map((ply) => {
                const a = analyses[ply];
                if (!a) return null;
                const meta = CLASSIFICATION_META[a.classification];
                return (
                  <button
                    key={`inline_crit_${ply}`}
                    type="button"
                    onClick={() => {
                      setCurrentPly(ply);
                      setSidebarTab('analysis');
                    }}
                    style={{
                      padding: '5px 9px',
                      backgroundColor: '#302e2b',
                      border: `1px solid ${meta.color}`,
                      borderRadius: '4px',
                      color: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <span style={{ color: '#9e9c99' }}>
                      {a.moveNumber}
                      {a.color === 'w' ? '.' : '…'}
                    </span>
                    <span>{a.san}</span>
                    <span style={{ color: meta.color }}>{meta.symbol}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="chesscom-shell">
      <SplashScreen />

      <a href="#main-board" className="sr-only">
        Skip to main chessboard
      </a>
      <h1 className="sr-only">Chessley — Chess.com Style Stockfish 19 Game Review &amp; Analyzer</h1>

      <Navbar
        analysisStatus={analysisStatus}
        progressPercent={progressPercent}
        hasAnalyses={Object.keys(analyses).length > 0}
        soundEnabled={soundEnabled}
        activeSidebarTab={sidebarTab}
        onSelectSidebarTab={setSidebarTab}
        onStartAnalysis={() => startWholeGameAnalysis(game, currentPly)}
        onPauseAnalysis={pauseAnalysis}
        onResumeAnalysis={resumeAnalysis}
        onOpenImport={() => setIsImportOpen(true)}
        onOpenSummary={() => setIsSummaryOpen(true)}
        onOpenExport={() => setIsExportOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onFlipBoard={flipBoard}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
      />

      {/* Center Board Stage */}
      <main className="chesscom-stage">
        <div className="chesscom-board-stack">
          <PlayerHeader
            player={topPlayer}
            color={topColor}
            isTurn={sideToMove === topColor}
            accuracy={topAccuracy}
          />

          {isExploring && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 10px',
                borderRadius: '6px',
                backgroundColor: '#262421',
                border: '1px solid #81b64c',
                fontSize: '12px',
                color: '#ffffff',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                <GitBranch size={14} color="#81b64c" aria-hidden="true" />
                <span style={{ fontWeight: 700, color: '#96bc4b' }}>Analysis Line:</span>
                <span
                  style={{
                    color: '#dad8d6',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {explorationMoves.map((m) => m.san).join(' ')}
                </span>
              </div>
              <button
                type="button"
                className="chesscom-btn-dark"
                onClick={exitExploration}
                style={{
                  padding: '4px 10px',
                  fontSize: '11px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  flexShrink: 0,
                }}
              >
                <RotateCcw size={12} aria-hidden="true" />
                Return to game
              </button>
            </div>
          )}

          <div
            id="main-board"
            style={{
              display: 'flex',
              gap: '10px',
              width: '100%',
              alignItems: 'stretch',
            }}
          >
            <EvaluationBar
              score={activeScore}
              orientation={orientation}
              isAnalyzing={isInteractiveEvaluating || analysisStatus === 'analyzing'}
            />

            <div style={{ flex: 1, minWidth: 0 }}>
              <Chessboard
                fen={currentFen}
                orientation={orientation}
                theme={boardTheme}
                lastMove={lastMoveCoords}
                bestMove={bestMove}
                playedClassification={currentMoveAnalysis?.classification}
                showArrows={showArrows}
                soundEnabled={soundEnabled}
                soundVolume={soundVolume}
                onMove={playBoardMove}
                onSwipeLeft={nextMove}
                onSwipeRight={prevMove}
              />
            </div>
          </div>

          <PlayerHeader
            player={bottomPlayer}
            color={bottomColor}
            isTurn={sideToMove === bottomColor}
            accuracy={bottomAccuracy}
          />
        </div>

        {/* Mobile / Tablet Bay */}
        <div className="chesscom-mobile-panel">
          <BoardControls
            currentPly={currentPly}
            totalPlies={game.moves.length}
            onFirst={firstMove}
            onPrev={prevMove}
            onNext={nextMove}
            onLast={lastMove}
            onOpenExport={() => setIsExportOpen(true)}
            compact
          />

          <div
            role="tablist"
            aria-label="Mobile analysis views"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              backgroundColor: '#262421',
              borderRadius: '6px',
              border: '1px solid #1b1a17',
              overflow: 'hidden',
            }}
          >
            {[
              { id: 'moves' as const, label: 'Moves', icon: List },
              { id: 'engine' as const, label: 'Engine', icon: Search },
              { id: 'review' as const, label: 'Review', icon: Award },
              { id: 'chart' as const, label: 'Graph', icon: BarChart2 },
            ].map((t) => {
              const Icon = t.icon;
              const active = mobileTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMobileTab(t.id)}
                  style={{
                    padding: '9px 4px',
                    border: 'none',
                    borderBottom: active ? '3px solid #81b64c' : '3px solid transparent',
                    backgroundColor: active ? '#302e2b' : 'transparent',
                    color: active ? '#ffffff' : '#9e9c99',
                    fontSize: '12px',
                    fontWeight: active ? 700 : 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '5px',
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={14} color={active ? '#81b64c' : '#9e9c99'} aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div
            style={{
              backgroundColor: '#262421',
              borderRadius: '6px',
              border: '1px solid #1b1a17',
              overflow: 'hidden',
              minHeight: '220px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {mobileTab === 'moves' && (
              <div style={{ maxHeight: '280px', display: 'flex', flexDirection: 'column' }}>
                <MoveList
                  game={game}
                  analyses={analyses}
                  currentPly={currentPly}
                  onSelectPly={setCurrentPly}
                />
              </div>
            )}

            {mobileTab === 'engine' && (
              <div style={{ padding: '12px' }}>
                <EnginePanel
                  currentFen={currentFen}
                  interactiveResult={currentInteractiveResult}
                  interactiveInfo={currentInteractiveInfo}
                  interactiveMultiPvLines={currentMultiPvLines}
                  isEvaluating={isInteractiveEvaluating || analysisStatus === 'analyzing'}
                  isMultiThreaded={isMultiThreadedEngine}
                  currentMoveAnalysis={currentMoveAnalysis}
                  nextMoveAnalysis={nextMoveAnalysis}
                  engineMode={engineMode}
                  multiPvCount={multiPv}
                  onSetEngineMode={setEngineMode}
                  onSetMultiPv={setMultiPv}
                  onPlayUciMove={handlePlayUciMove}
                />
              </div>
            )}

            {mobileTab === 'review' && renderInlineReviewContent()}

            {mobileTab === 'chart' && (
              <div style={{ padding: '12px' }}>
                <EvaluationChart
                  game={game}
                  analyses={analyses}
                  currentPly={currentPly}
                  onSelectPly={setCurrentPly}
                  height={130}
                />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Desktop Right Analysis & Game Review Sidebar */}
      <aside className="chesscom-right-sidebar" aria-label="Game Analysis and Review">
        <div
          role="tablist"
          aria-label="Sidebar mode"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            backgroundColor: '#21201d',
            borderBottom: '1px solid #1b1a17',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={sidebarTab === 'analysis'}
            onClick={() => setSidebarTab('analysis')}
            style={{
              padding: '12px 10px',
              border: 'none',
              borderBottom: sidebarTab === 'analysis' ? '3px solid #81b64c' : '3px solid transparent',
              backgroundColor: sidebarTab === 'analysis' ? '#262421' : 'transparent',
              color: sidebarTab === 'analysis' ? '#ffffff' : '#9e9c99',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <Search size={15} color={sidebarTab === 'analysis' ? '#81b64c' : '#9e9c99'} aria-hidden="true" />
            <span>Analysis</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sidebarTab === 'review'}
            onClick={() => setSidebarTab('review')}
            style={{
              padding: '12px 10px',
              border: 'none',
              borderBottom: sidebarTab === 'review' ? '3px solid #81b64c' : '3px solid transparent',
              backgroundColor: sidebarTab === 'review' ? '#262421' : 'transparent',
              color: sidebarTab === 'review' ? '#ffffff' : '#9e9c99',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <Award size={15} color={sidebarTab === 'review' ? '#81b64c' : '#9e9c99'} aria-hidden="true" />
            <span>Review</span>
          </button>
        </div>

        {renderAnalysisActionBanner()}

        {sidebarTab === 'analysis' ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div
              style={{
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                borderBottom: '1px solid #1b1a17',
              }}
            >
              <EnginePanel
                currentFen={currentFen}
                interactiveResult={currentInteractiveResult}
                interactiveInfo={currentInteractiveInfo}
                interactiveMultiPvLines={currentMultiPvLines}
                isEvaluating={isInteractiveEvaluating || analysisStatus === 'analyzing'}
                isMultiThreaded={isMultiThreadedEngine}
                currentMoveAnalysis={currentMoveAnalysis}
                nextMoveAnalysis={nextMoveAnalysis}
                engineMode={engineMode}
                multiPvCount={multiPv}
                onSetEngineMode={setEngineMode}
                onSetMultiPv={setMultiPv}
                onPlayUciMove={handlePlayUciMove}
              />
              <EvaluationChart
                game={game}
                analyses={analyses}
                currentPly={currentPly}
                onSelectPly={setCurrentPly}
                height={76}
              />
            </div>

            <MoveList
              game={game}
              analyses={analyses}
              currentPly={currentPly}
              onSelectPly={setCurrentPly}
            />
          </div>
        ) : (
          renderInlineReviewContent()
        )}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '6px 14px',
            backgroundColor: '#21201d',
            borderTop: '1px solid #1b1a17',
            fontSize: '11px',
            color: '#9e9c99',
          }}
        >
          <span className="tabular-nums">
            {isExploring ? `Variation (+${explorationMoves.length})` : `Ply ${currentPly} / ${game.moves.length}`}
          </span>
          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
            style={{
              background: 'none',
              border: 'none',
              color: '#96bc4b',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <Upload size={12} aria-hidden="true" />
            Load Game
          </button>
        </div>

        <BoardControls
          currentPly={currentPly}
          totalPlies={game.moves.length}
          onFirst={firstMove}
          onPrev={prevMove}
          onNext={nextMove}
          onLast={lastMove}
          onFlipBoard={flipBoard}
          onOpenExport={() => setIsExportOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      </aside>

      {/* Modals */}
      <GameImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onLoadPgn={(pgn, source) => {
          clearAnalysis();
          loadGame(pgn, source);
        }}
      />

      {summary && (
        <GameSummaryModal
          game={game}
          summary={summary}
          analyses={analyses}
          isOpen={isSummaryOpen}
          onClose={() => setIsSummaryOpen(false)}
          onSelectPly={setCurrentPly}
          onOpenExport={() => {
            setIsSummaryOpen(false);
            setIsExportOpen(true);
          }}
        />
      )}

      <ExportModal
        game={game}
        analyses={analyses}
        currentFen={currentFen}
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
      />

      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </div>
  );
};
