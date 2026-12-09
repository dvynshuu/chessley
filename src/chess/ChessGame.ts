import { Chess, Move } from 'chess.js';
import { ChessGame, ChessMove, GameResult, PieceColor, Player } from './types';
import { OpeningBook } from './OpeningBook';

function extractClockFromComment(comment?: string): string | undefined {
  if (!comment) return undefined;
  const match = comment.match(/\[%clk\s+([^\]]+)\]/);
  if (!match) return undefined;
  const raw = match[1].trim();
  // Format "0:09:58.4" -> "9:58" or "1:02:10" -> "1:02:10"
  const parts = raw.split(':');
  if (parts.length === 3) {
    const hrs = parseInt(parts[0], 10);
    const mins = parts[1];
    const secs = parts[2].split('.')[0].padStart(2, '0');
    if (hrs === 0) {
      return `${parseInt(mins, 10)}:${secs}`;
    }
    return `${hrs}:${mins.padStart(2, '0')}:${secs}`;
  }
  return raw;
}

export class ChessGameModel {
  public game: ChessGame;
  private chessInstances: Chess[] = [];

  constructor(pgnOrGame?: string | ChessGame) {
    if (typeof pgnOrGame === 'string') {
      this.game = ChessGameModel.parsePgn(pgnOrGame);
    } else if (pgnOrGame) {
      this.game = pgnOrGame;
    } else {
      this.game = ChessGameModel.createEmptyGame();
    }
    this.reconstructInstances();
  }

  public static createEmptyGame(): ChessGame {
    return {
      id: `game_${Date.now()}`,
      white: { name: 'White', rating: 1500 },
      black: { name: 'Black', rating: 1500 },
      result: '*',
      pgn: '',
      moves: [],
      source: 'manual',
      metadata: {},
    };
  }

  /**
   * Parses a PGN or FEN string into a normalized ChessGame model.
   * Throws an Error if the input cannot be parsed as valid chess notation or FEN.
   */
  public static parsePgn(rawPgn: string, source: 'chesscom' | 'pgn' | 'manual' = 'pgn'): ChessGame {
    const chess = new Chess();
    const cleanPgn = rawPgn.trim();
    if (!cleanPgn) {
      throw new Error('Please provide a valid PGN or FEN string.');
    }

    // Check if raw input is a pure FEN string
    const fenPattern =
      /^([rnbqkpRNBQKP1-8]+\/){7}[rnbqkpRNBQKP1-8]+(\s+[wb])(\s+[-KQkq]+)?(\s+[-a-h1-8]+)?(\s+\d+)?(\s+\d+)?$/;
    let pgnToLoad = cleanPgn;
    const isRawFen = fenPattern.test(cleanPgn);
    if (isRawFen) {
      pgnToLoad = `[SetUp "1"]\n[FEN "${cleanPgn}"]\n*`;
    }

    try {
      chess.loadPgn(pgnToLoad);
    } catch {
      // Strip non-standard bracketed annotations if initial parse fails
      const sanitized = pgnToLoad.replace(/\[%[^\]]+\]/g, '');
      chess.loadPgn(sanitized);
    }

    const headers = chess.header();
    const history = chess.history({ verbose: true }) as Move[];

    if (!isRawFen && history.length === 0 && !headers['FEN']) {
      throw new Error('No valid chess moves or FEN position found.');
    }

    // Map clock annotations by FEN queue (handles repeated positions in order)
    const commentQueues = new Map<string, string[]>();
    for (const c of chess.getComments()) {
      const list = commentQueues.get(c.fen) || [];
      list.push(c.comment);
      commentQueues.set(c.fen, list);
    }

    const whitePlayer: Player = {
      name: headers['White'] || 'White',
      rating: headers['WhiteElo'] ? parseInt(headers['WhiteElo'], 10) || undefined : undefined,
      title: headers['WhiteTitle'] || undefined,
    };

    const blackPlayer: Player = {
      name: headers['Black'] || 'Black',
      rating: headers['BlackElo'] ? parseInt(headers['BlackElo'], 10) || undefined : undefined,
      title: headers['BlackTitle'] || undefined,
    };

    let result: GameResult = '*';
    const rawResult = headers['Result'];
    if (rawResult === '1-0' || rawResult === '0-1' || rawResult === '1/2-1/2') {
      result = rawResult;
    }

    const moves: ChessMove[] = history.map((m, index) => {
      const ply = index + 1;
      let moveNumber = Math.floor(index / 2) + 1;
      if (m.before) {
        const parts = m.before.split(' ');
        if (parts.length >= 6) {
          const fn = parseInt(parts[5], 10);
          if (!isNaN(fn)) {
            moveNumber = fn;
          }
        }
      }
      const uci = `${m.from}${m.to}${m.promotion ? m.promotion.toLowerCase() : ''}`;
      const commentList = commentQueues.get(m.after);
      const comment = commentList && commentList.length > 0 ? commentList.shift() : undefined;
      const clock = extractClockFromComment(comment);

      return {
        ply,
        moveNumber,
        color: m.color as PieceColor,
        san: m.san,
        uci,
        from: m.from,
        to: m.to,
        piece: m.piece,
        captured: m.captured,
        promotion: m.promotion,
        fenBefore: m.before,
        fenAfter: m.after,
        ...(clock ? { clock } : {}),
      };
    });

    const detectedOpening = !headers['FEN'] ? OpeningBook.detectGameOpening(moves) : null;
    const eco = headers['ECO'] || detectedOpening?.eco || undefined;
    const opening =
      headers['Opening'] ||
      detectedOpening?.name ||
      (headers['ECO'] ? `ECO ${headers['ECO']}` : undefined);

    return {
      id:
        headers['Link'] ||
        headers['Site'] ||
        `game_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      white: whitePlayer,
      black: blackPlayer,
      result,
      date: headers['Date'] || headers['UTCDate'] || undefined,
      timeControl: headers['TimeControl'] || undefined,
      eco,
      opening,
      pgn: cleanPgn,
      moves,
      source,
      metadata: headers as Record<string, string>,
    };
  }

  private reconstructInstances(): void {
    this.chessInstances = [];
    const initialFen = this.game.metadata?.['FEN'] || undefined;
    const root = new Chess(initialFen);
    this.chessInstances.push(root);

    for (const move of this.game.moves) {
      const prev = this.chessInstances[this.chessInstances.length - 1];
      const next = new Chess(prev.fen());
      next.move({
        from: move.from as any,
        to: move.to as any,
        promotion: (move.promotion?.toLowerCase() as any) || undefined,
      });
      this.chessInstances.push(next);
    }
  }

  public get totalPlies(): number {
    return this.game.moves.length;
  }

  public getFenAtPly(ply: number): string {
    if (ply <= 0 || this.chessInstances.length === 0) {
      return this.chessInstances[0]?.fen() || this.game.metadata?.['FEN'] || new Chess().fen();
    }
    const idx = Math.min(ply, this.chessInstances.length - 1);
    return this.chessInstances[idx].fen();
  }

  public getMoveAtPly(ply: number): ChessMove | undefined {
    if (ply <= 0 || ply > this.game.moves.length) {
      return undefined;
    }
    return this.game.moves[ply - 1];
  }

  public getLegalMovesAtPly(ply: number): Array<{ from: string; to: string; promotion?: string }> {
    const idx = Math.min(Math.max(0, ply), this.chessInstances.length - 1);
    const inst = this.chessInstances[idx] || new Chess();
    return inst.moves({ verbose: true }).map((m) => ({
      from: m.from,
      to: m.to,
      promotion: m.promotion,
    }));
  }
}
