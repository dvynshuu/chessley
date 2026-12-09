import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  Award,
  Search,
  BarChart2,
  List,
  GitBranch,
  RotateCcw,
  Upload,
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
import { AnalysisBanner } from '../components/review/AnalysisBanner';
import { GameReviewPanel } from '../components/review/GameReviewPanel';
import { GameImportModal } from '../components/game-import/GameImportModal';
import { GameSummaryModal } from '../components/game-summary/GameSummaryModal';
import { ExportModal } from '../components/export/ExportModal';
import { SettingsModal } from '../components/settings/SettingsModal';
import { FEATURED_GAMES } from '../integrations/chesscom/GameResolver';
import {
  getMaterialInfoFromFen,
  normalizeToWhitePerspective,
} from '../chess/EvaluationUtils';
import { OpeningBook } from '../chess/OpeningBook';
import { AnalysisCache } from '../analysis/AnalysisCache';
import { SoundEngine } from '../utils/sound';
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
    error: analysisError,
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
    setEngineMode,
    setMultiPv,
    setSoundEnabled,
  } = useSettingsStore();

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);

  const [sidebarTab, setSidebarTab] = useState<'analysis' | 'review'>('analysis');
  const [mobileTab, setMobileTab] = useState<'moves' | 'engine' | 'review' | 'chart'>('moves');

  // Interactive "Retry Mistake" state
  const [retryState, setRetryState] = useState<{
    anchorPly: number; // currentPly - 1
    bestUci: string;
    bestSan: string;
    mistakeSan: string;
    tone: 'neutral' | 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (game.moves.length === 0 && !game.metadata?.['FEN']) {
      loadGame(FEATURED_GAMES[0].pgn, 'pgn');
    }
  }, [game.moves.length, game.metadata, loadGame]);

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

  const analysisStatusRef = useRef(analysisStatus);
  analysisStatusRef.current = analysisStatus;

  // Dedicated interactive engine evaluation (do not re-trigger on analysisStatus transitions)
  useEffect(() => {
    const syncHit = AnalysisCache.getInstance().getSync(currentFen, depth, multiPv);
    if (syncHit) {
      void evaluateCurrentPosition(currentFen, depth, multiPv, nextFenToPrefetch);
      return;
    }

    const delay = analysisStatusRef.current === 'analyzing' ? 180 : 110;
    const timer = setTimeout(() => {
      void evaluateCurrentPosition(currentFen, depth, multiPv, nextFenToPrefetch);
    }, delay);

    return () => clearTimeout(timer);
  }, [
    currentFen,
    depth,
    multiPv,
    nextFenToPrefetch,
    evaluateCurrentPosition,
  ]);

  // Single Autoplay Timer shared across desktop & mobile
  useEffect(() => {
    if (!isAutoPlaying) return;
    if (isExploring || currentPly >= game.moves.length) {
      setIsAutoPlaying(false);
      return;
    }
    const timer = setInterval(() => {
      nextMove();
    }, 850);
    return () => clearInterval(timer);
  }, [isAutoPlaying, isExploring, currentPly, game.moves.length, nextMove]);

  // Stop autoplay on game change
  useEffect(() => {
    setIsAutoPlaying(false);
    setRetryState(null);
  }, [game.id]);

  // Clear retry state if user navigates away from the anchor ply
  useEffect(() => {
    if (retryState && currentPly !== retryState.anchorPly && !isExploring) {
      setRetryState(null);
    }
  }, [currentPly, isExploring, retryState]);

  // Single centralized keyboard shortcut handler (never double-fires across viewports)
  const anyModalOpen = isImportOpen || isSummaryOpen || isExportOpen || isSettingsOpen;
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (anyModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsAutoPlaying(false);
        prevMove();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsAutoPlaying(false);
        nextMove();
      } else if (e.key === 'Home') {
        e.preventDefault();
        setIsAutoPlaying(false);
        firstMove();
      } else if (e.key === 'End') {
        e.preventDefault();
        setIsAutoPlaying(false);
        lastMove();
      } else if (e.key === ' ') {
        if (target?.tagName === 'BUTTON' || target?.getAttribute('role') === 'button') return;
        e.preventDefault();
        if (game.moves.length > 0 && !isExploring) {
          setIsAutoPlaying((p) => !p);
        }
      } else if (e.key === 'f' || e.key === 'F') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          flipBoard();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    anyModalOpen,
    game.moves.length,
    isExploring,
    prevMove,
    nextMove,
    firstMove,
    lastMove,
    flipBoard,
  ]);

  // Sound cues for board moves & single-step forward navigation
  const prevNavStateRef = useRef<{ gameId: string; ply: number; expLen: number }>({
    gameId: game.id,
    ply: currentPly,
    expLen: explorationMoves.length,
  });

  useEffect(() => {
    const prev = prevNavStateRef.current;
    prevNavStateRef.current = {
      gameId: game.id,
      ply: currentPly,
      expLen: explorationMoves.length,
    };

    if (!soundEnabled) return;
    if (prev.gameId !== game.id) return;

    const steppedForwardOne =
      (explorationMoves.length === 0 && prev.expLen === 0 && currentPly === prev.ply + 1) ||
      (explorationMoves.length === prev.expLen + 1 && currentPly === prev.ply);

    if (!steppedForwardOne || !currentMove) return;

    const vol = 0.6;
    const cls = !isExploring ? analyses[currentPly]?.classification : undefined;
    if (cls === 'brilliant') {
      SoundEngine.playBrilliant(vol);
    } else if (cls === 'blunder') {
      SoundEngine.playBlunder(vol);
    } else if (currentMove.san.includes('+') || currentMove.san.includes('#')) {
      SoundEngine.playCheck(vol);
    } else if (currentMove.san.startsWith('O-O')) {
      SoundEngine.playCastle(vol);
    } else if (currentMove.captured) {
      SoundEngine.playCapture(vol);
    } else {
      SoundEngine.playMove(vol);
    }
  }, [game.id, currentPly, explorationMoves.length, currentMove, isExploring, analyses, soundEnabled]);

  const topPlayer = orientation === 'w' ? game.black : game.white;
  const topColor: PieceColor = orientation === 'w' ? 'b' : 'w';
  const bottomPlayer = orientation === 'w' ? game.white : game.black;
  const bottomColor: PieceColor = orientation === 'w' ? 'w' : 'b';

  const sideToMove =
    (currentFen.split(' ')[1] as PieceColor) || (currentPly % 2 === 0 ? 'w' : 'b');
  const lastMoveCoords = currentMove ? { from: currentMove.from, to: currentMove.to } : null;

  const materialInfo = useMemo(() => getMaterialInfoFromFen(currentFen), [currentFen]);

  const playerClocks = useMemo(() => {
    if (isExploring) return { w: undefined, b: undefined };
    let wClock: string | undefined;
    let bClock: string | undefined;
    for (let i = currentPly - 1; i >= 0; i--) {
      const m = game.moves[i];
      if (!m?.clock) continue;
      if (m.color === 'w' && !wClock) wClock = m.clock;
      if (m.color === 'b' && !bClock) bClock = m.clock;
      if (wClock && bClock) break;
    }
    return { w: wClock, b: bClock };
  }, [game.moves, currentPly, isExploring]);

  const liveOpeningLabel = useMemo(() => {
    const posHit = OpeningBook.getOpeningForFen(currentFen);
    if (posHit) return `${posHit.eco} · ${posHit.name}`;
    if (!isExploring && currentPly > 0) {
      const deepest = OpeningBook.detectGameOpening(game.moves.slice(0, currentPly));
      if (deepest) return `${deepest.eco} · ${deepest.name}`;
    }
    if (game.eco && game.opening) return `${game.eco} · ${game.opening}`;
    return game.opening || (game.eco ? `ECO ${game.eco}` : null);
  }, [currentFen, isExploring, currentPly, game.moves, game.eco, game.opening]);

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

  const activeScore = useMemo(() => {
    const reviewedScore =
      !isExploring && currentPly === 0
        ? nextMoveAnalysis?.bestScoreBefore || null
        : currentMoveAnalysis?.playedScoreAfter || null;
    const reviewedDepth =
      !isExploring && currentPly === 0
        ? nextMoveAnalysis?.depth || 0
        : currentMoveAnalysis?.depth || 0;

    const liveDepth = currentInteractiveInfo?.depth || currentInteractiveResult?.depth || 0;

    // Anchor to Game Review score whenever live search hasn't exceeded its depth
    if (reviewedScore && reviewedDepth > 0 && liveDepth <= reviewedDepth) {
      return reviewedScore;
    }

    if (currentInteractiveInfo?.score) {
      return normalizeToWhitePerspective(currentInteractiveInfo.score, sideToMove);
    }
    if (currentInteractiveResult?.normalizedScore) {
      return currentInteractiveResult.normalizedScore;
    }

    const syncCached = AnalysisCache.getInstance().getBestAvailableSync(currentFen);
    if (syncCached?.normalizedScore) {
      return syncCached.normalizedScore;
    }

    return reviewedScore;
  }, [
    currentInteractiveInfo,
    currentInteractiveResult,
    currentFen,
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

  const handlePlayUciSequence = useCallback(
    (uciMoves: string[]) => {
      for (const uci of uciMoves) {
        if (!uci || uci.length < 4) break;
        const from = uci.slice(0, 2);
        const to = uci.slice(2, 4);
        const promo = uci.length > 4 ? uci[4] : undefined;
        playBoardMove(from, to, promo);
      }
    },
    [playBoardMove]
  );

  // Coach "Show Best" action: steps to fenBefore and plays the best move onto exploration line
  const handleShowCoachBest = useCallback(() => {
    if (!currentMoveAnalysis?.bestMove) return;
    const bestUci = currentMoveAnalysis.bestMove;
    setCurrentPly(currentMoveAnalysis.ply - 1);
    setTimeout(() => {
      handlePlayUciSequence([bestUci]);
    }, 0);
  }, [currentMoveAnalysis, setCurrentPly, handlePlayUciSequence]);

  // Coach "Retry Mistake" action: steps to fenBefore and lets user find the best move
  const handleRetryMistake = useCallback(
    (ply: number) => {
      const a = analyses[ply];
      if (!a || !a.bestMove) return;
      setIsAutoPlaying(false);
      setCurrentPly(ply - 1);
      setRetryState({
        anchorPly: ply - 1,
        bestUci: a.bestMove.toLowerCase(),
        bestSan: a.bestMoveSan || a.bestMove,
        mistakeSan: a.san,
        tone: 'neutral',
        message: `Find a better move instead of ${a.san}`,
      });
    },
    [analyses, setCurrentPly]
  );

  const handleBoardMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (retryState && retryState.tone !== 'success') {
        const playedUci = `${from}${to}${promotion || ''}`.toLowerCase();
        const matchesBest =
          playedUci === retryState.bestUci ||
          (retryState.bestUci.length === 4 && `${from}${to}`.toLowerCase() === retryState.bestUci);

        if (matchesBest) {
          playBoardMove(from, to, promotion);
          setRetryState({
            ...retryState,
            tone: 'success',
            message: `Correct! ${retryState.bestSan} was the best move ★`,
          });
          setTimeout(() => setRetryState(null), 2600);
          return;
        } else {
          setRetryState({
            ...retryState,
            tone: 'error',
            message: `Not quite — try finding ${retryState.bestSan[0] === retryState.bestSan[0].toUpperCase() ? 'a stronger piece move' : 'a stronger move'}!`,
          });
          if (soundEnabled) SoundEngine.playBlunder(0.45);
          return;
        }
      }

      playBoardMove(from, to, promotion);
    },
    [retryState, playBoardMove, soundEnabled]
  );

  const enginePanelProps = {
    currentFen,
    activeScore,
    interactiveResult: currentInteractiveResult,
    interactiveInfo: currentInteractiveInfo,
    interactiveMultiPvLines: currentMultiPvLines,
    isEvaluating: isInteractiveEvaluating || analysisStatus === 'analyzing',
    isMultiThreaded: isMultiThreadedEngine,
    currentMoveAnalysis,
    currentMovePiece: currentMove?.piece,
    openingName: game.opening,
    nextMoveAnalysis,
    engineMode,
    customDepth: depth,
    multiPvCount: multiPv,
    onShowCoachBest: handleShowCoachBest,
    onRetryMistake: handleRetryMistake,
    onSetEngineMode: setEngineMode,
    onSetMultiPv: setMultiPv,
    onPlayUciSequence: handlePlayUciSequence,
  };

  return (
    <div className="chesscom-shell">
      <a href="#main-board" className="sr-only">
        Skip to main chessboard
      </a>
      <h1 className="sr-only">Chessley — Chess.com Stockfish 19 Game Review &amp; Analyzer</h1>

      <Navbar
        analysisStatus={analysisStatus}
        progressPercent={progressPercent}
        hasAnalyses={Object.keys(analyses).length > 0}
        hasMoves={game.moves.length > 0}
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
            capturedPieces={
              topColor === 'w' ? materialInfo.capturedByWhite : materialInfo.capturedByBlack
            }
            materialAdvantage={
              topColor === 'w'
                ? Math.max(0, materialInfo.whiteAdvantage)
                : Math.max(0, -materialInfo.whiteAdvantage)
            }
            clock={topColor === 'w' ? playerClocks.w : playerClocks.b}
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
                bestMove={retryState?.tone === 'neutral' || retryState?.tone === 'error' ? null : bestMove}
                playedClassification={currentMoveAnalysis?.classification}
                showArrows={showArrows}
                retryPrompt={retryState}
                onMove={handleBoardMove}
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
            capturedPieces={
              bottomColor === 'w' ? materialInfo.capturedByWhite : materialInfo.capturedByBlack
            }
            materialAdvantage={
              bottomColor === 'w'
                ? Math.max(0, materialInfo.whiteAdvantage)
                : Math.max(0, -materialInfo.whiteAdvantage)
            }
            clock={bottomColor === 'w' ? playerClocks.w : playerClocks.b}
          />
        </div>

        {/* Mobile / Tablet Bay */}
        <div className="chesscom-mobile-panel">
          <BoardControls
            currentPly={currentPly}
            totalPlies={game.moves.length}
            isPlaying={isAutoPlaying}
            onTogglePlay={() => setIsAutoPlaying((p) => !p)}
            onFirst={() => {
              setIsAutoPlaying(false);
              firstMove();
            }}
            onPrev={() => {
              setIsAutoPlaying(false);
              prevMove();
            }}
            onNext={() => {
              setIsAutoPlaying(false);
              nextMove();
            }}
            onLast={() => {
              setIsAutoPlaying(false);
              lastMove();
            }}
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
                  openingLabel={liveOpeningLabel}
                  onSelectPly={setCurrentPly}
                />
              </div>
            )}

            {mobileTab === 'engine' && (
              <div style={{ padding: '12px' }}>
                <EnginePanel {...enginePanelProps} />
              </div>
            )}

            {mobileTab === 'review' && (
              <GameReviewPanel
                game={game}
                summary={summary}
                analyses={analyses}
                analysisStatus={analysisStatus}
                onStartReview={() => startWholeGameAnalysis(game, currentPly)}
                onSelectMomentPly={(ply) => {
                  setCurrentPly(ply);
                  setMobileTab('engine');
                }}
                onOpenFullReport={() => setIsSummaryOpen(true)}
              />
            )}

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

        <AnalysisBanner
          game={game}
          analysisStatus={analysisStatus}
          progressPercent={progressPercent}
          completedPlies={completedPlies}
          totalPlies={totalPlies}
          summary={summary}
          error={analysisError}
          onStartReview={() => startWholeGameAnalysis(game, currentPly)}
          onPauseReview={pauseAnalysis}
          onResumeReview={resumeAnalysis}
          onOpenSummary={() => setIsSummaryOpen(true)}
        />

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
              <EnginePanel {...enginePanelProps} />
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
              openingLabel={liveOpeningLabel}
              onSelectPly={setCurrentPly}
            />
          </div>
        ) : (
          <GameReviewPanel
            game={game}
            summary={summary}
            analyses={analyses}
            analysisStatus={analysisStatus}
            onStartReview={() => startWholeGameAnalysis(game, currentPly)}
            onSelectMomentPly={(ply) => {
              setCurrentPly(ply);
              setSidebarTab('analysis');
            }}
            onOpenFullReport={() => setIsSummaryOpen(true)}
          />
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
            {isExploring
              ? `Variation (+${explorationMoves.length})`
              : `Ply ${currentPly} / ${game.moves.length}`}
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
          isPlaying={isAutoPlaying}
          onTogglePlay={() => setIsAutoPlaying((p) => !p)}
          onFirst={() => {
            setIsAutoPlaying(false);
            firstMove();
          }}
          onPrev={() => {
            setIsAutoPlaying(false);
            prevMove();
          }}
          onNext={() => {
            setIsAutoPlaying(false);
            nextMove();
          }}
          onLast={() => {
            setIsAutoPlaying(false);
            lastMove();
          }}
          onFlipBoard={flipBoard}
          onOpenExport={() => setIsExportOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      </aside>

      {/* Modals */}
      <GameImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onLoadPgn={(pgn, source, preferredOrientation) => {
          clearAnalysis();
          loadGame(pgn, source, preferredOrientation);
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
