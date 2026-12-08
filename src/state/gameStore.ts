import { create } from 'zustand';
import { Chess } from 'chess.js';
import { ChessGame, ChessMove, PieceColor } from '../chess/types';
import { ChessGameModel } from '../chess/ChessGame';

interface GameState {
  game: ChessGame;
  currentPly: number;
  orientation: PieceColor;
  model: ChessGameModel;

  // Lightweight non-destructive exploration branch ("what-if" lines on board)
  explorationMoves: ChessMove[];
  explorationAnchorPly: number | null;

  // Actions
  loadGame: (pgnOrGame: string | ChessGame, source?: 'chesscom' | 'pgn' | 'manual') => void;
  setCurrentPly: (ply: number) => void;
  nextMove: () => void;
  prevMove: () => void;
  firstMove: () => void;
  lastMove: () => void;
  flipBoard: () => void;
  setOrientation: (color: PieceColor) => void;
  playBoardMove: (from: string, to: string, promotion?: string) => void;
  exitExploration: () => void;
}

const defaultModel = new ChessGameModel();

export const useGameStore = create<GameState>((set, get) => ({
  game: defaultModel.game,
  currentPly: 0,
  orientation: 'w',
  model: defaultModel,
  explorationMoves: [],
  explorationAnchorPly: null,

  loadGame: (pgnOrGame, source = 'pgn') => {
    const model = new ChessGameModel(
      typeof pgnOrGame === 'string'
        ? ChessGameModel.parsePgn(pgnOrGame, source)
        : pgnOrGame
    );
    set({
      game: model.game,
      model,
      currentPly: 0,
      orientation: 'w',
      explorationMoves: [],
      explorationAnchorPly: null,
    });
  },

  setCurrentPly: (ply: number) => {
    const total = get().game.moves.length;
    const clamped = Math.max(0, Math.min(ply, total));
    set({
      currentPly: clamped,
      explorationMoves: [],
      explorationAnchorPly: null,
    });
  },

  nextMove: () => {
    const { currentPly, game, explorationMoves } = get();
    if (explorationMoves.length > 0) return;
    if (currentPly < game.moves.length) {
      set({ currentPly: currentPly + 1 });
    }
  },

  prevMove: () => {
    const { currentPly, explorationMoves } = get();
    if (explorationMoves.length > 0) {
      // Step back one exploratory move, or exit exploration cleanly
      if (explorationMoves.length === 1) {
        set({ explorationMoves: [], explorationAnchorPly: null });
      } else {
        set({ explorationMoves: explorationMoves.slice(0, -1) });
      }
      return;
    }
    if (currentPly > 0) {
      set({ currentPly: currentPly - 1 });
    }
  },

  firstMove: () => {
    set({ currentPly: 0, explorationMoves: [], explorationAnchorPly: null });
  },

  lastMove: () => {
    const total = get().game.moves.length;
    set({ currentPly: total, explorationMoves: [], explorationAnchorPly: null });
  },

  flipBoard: () => {
    set((state) => ({ orientation: state.orientation === 'w' ? 'b' : 'w' }));
  },

  setOrientation: (orientation: PieceColor) => {
    set({ orientation });
  },

  playBoardMove: (from: string, to: string, promotion?: string) => {
    const { currentPly, game, model, explorationMoves, explorationAnchorPly } = get();

    // If not exploring and move matches the next actual game move, advance along main line
    if (explorationMoves.length === 0) {
      const nextGameMove = game.moves[currentPly];
      if (nextGameMove) {
        const playedUci = `${from}${to}${promotion || ''}`.toLowerCase();
        const expectedUci = nextGameMove.uci.toLowerCase();
        if (playedUci === expectedUci || `${from}${to}` === expectedUci.slice(0, 4)) {
          set({ currentPly: currentPly + 1 });
          return;
        }
      }
    }

    // Otherwise execute move on exploration branch
    const baseFen =
      explorationMoves.length > 0
        ? explorationMoves[explorationMoves.length - 1].fenAfter
        : model.getFenAtPly(currentPly);

    try {
      const chess = new Chess(baseFen);
      const m = chess.move({
        from: from as any,
        to: to as any,
        promotion: promotion as any,
      });
      if (!m) return;

      const anchor = explorationAnchorPly ?? currentPly;
      const ply = anchor + explorationMoves.length + 1;
      const moveNum = Math.floor((ply - 1) / 2) + 1;

      const exploredMove: ChessMove = {
        ply,
        moveNumber: moveNum,
        color: m.color as PieceColor,
        san: m.san,
        uci: `${m.from}${m.to}${m.promotion ? m.promotion.toLowerCase() : ''}`,
        from: m.from,
        to: m.to,
        piece: m.piece,
        captured: m.captured,
        promotion: m.promotion,
        fenBefore: baseFen,
        fenAfter: chess.fen(),
      };

      set({
        explorationAnchorPly: anchor,
        explorationMoves: [...explorationMoves, exploredMove],
      });
    } catch {
      // Ignore illegal moves
    }
  },

  exitExploration: () => {
    set({ explorationMoves: [], explorationAnchorPly: null });
  },
}));
