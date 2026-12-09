import { Chess } from 'chess.js';
import { ChessMove } from './types';

export interface OpeningInfo {
  eco: string;
  name: string;
}

/**
 * Curated ECO opening tree covering classical, hypermodern, and modern mainlines.
 * Indexed lazily by normalized 4-field FEN to handle transpositions automatically.
 */
const ECO_LINES: Array<[string, string, string]> = [
  // First moves & general openings
  ['e4', 'B00', "King's Pawn Opening"],
  ['d4', 'A40', "Queen's Pawn Opening"],
  ['c4', 'A10', 'English Opening'],
  ['Nf3', 'A06', 'Réti Opening'],
  ['f4', 'A02', "Bird's Opening"],
  ['b3', 'A01', 'Nimzo-Larsen Attack'],
  ['g3', 'A00', "King's Fianchetto Opening"],
  ['Nc3', 'A00', 'Van Geet Opening'],
  ['c3', 'A00', 'Saragossa Opening'],

  // King's Pawn Responses (non-e5)
  ['e4 c5', 'B20', 'Sicilian Defense'],
  ['e4 c5 Nf3 d6', 'B50', 'Sicilian Defense'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'B90', 'Sicilian Defense: Najdorf'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'B70', 'Sicilian Defense: Dragon'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6', 'B56', 'Sicilian Defense: Classical'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6', 'B80', 'Sicilian Defense: Scheveningen'],
  ['e4 c5 Nf3 Nc6', 'B30', 'Sicilian Defense: Old Sicilian'],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', 'B33', 'Sicilian Defense: Sveshnikov'],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6', 'B34', 'Sicilian Defense: Accelerated Dragon'],
  ['e4 c5 Nf3 e6', 'B40', 'Sicilian Defense: French Variation'],
  ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6', 'B41', 'Sicilian Defense: Kan'],
  ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6', 'B44', 'Sicilian Defense: Taimanov'],
  ['e4 c5 c3', 'B22', 'Sicilian Defense: Alapin Variation'],
  ['e4 c5 Nc3', 'B23', 'Sicilian Defense: Closed'],
  ['e4 c5 d4 cxd4 c3', 'B21', 'Sicilian Defense: Smith-Morra Gambit'],

  ['e4 e6', 'C00', 'French Defense'],
  ['e4 e6 d4 d5', 'C00', 'French Defense'],
  ['e4 e6 d4 d5 e5', 'C02', 'French Defense: Advance Variation'],
  ['e4 e6 d4 d5 exd5 exd5', 'C01', 'French Defense: Exchange Variation'],
  ['e4 e6 d4 d5 Nd2', 'C03', 'French Defense: Tarrasch Variation'],
  ['e4 e6 d4 d5 Nc3 Bb4', 'C15', 'French Defense: Winawer Variation'],
  ['e4 e6 d4 d5 Nc3 Nf6', 'C11', 'French Defense: Classical Variation'],
  ['e4 e6 d4 d5 Nc3 dxe4', 'C10', 'French Defense: Rubinstein Variation'],

  ['e4 c6', 'B10', 'Caro-Kann Defense'],
  ['e4 c6 d4 d5', 'B12', 'Caro-Kann Defense'],
  ['e4 c6 d4 d5 e5', 'B12', 'Caro-Kann Defense: Advance Variation'],
  ['e4 c6 d4 d5 exd5 cxd5', 'B13', 'Caro-Kann Defense: Exchange Variation'],
  ['e4 c6 d4 d5 exd5 cxd5 c4', 'B14', 'Caro-Kann Defense: Panov Attack'],
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', 'B18', 'Caro-Kann Defense: Classical Variation'],
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7', 'B17', 'Caro-Kann Defense: Karpov Variation'],

  ['e4 d5', 'B01', 'Scandinavian Defense'],
  ['e4 d5 exd5 Qxd5', 'B01', 'Scandinavian Defense: Mieses-Kotroc'],
  ['e4 d5 exd5 Nf6', 'B01', 'Scandinavian Defense: Modern'],

  ['e4 Nf6', 'B02', "Alekhine's Defense"],
  ['e4 Nf6 e5 Nd5 d4 d6', 'B03', "Alekhine's Defense: Four Pawns / Modern"],

  ['e4 d6', 'B07', 'Pirc Defense'],
  ['e4 d6 d4 Nf6 Nc3', 'B07', 'Pirc Defense'],
  ['e4 d6 d4 Nf6 Nc3 g6', 'B07', 'Pirc Defense: Main Line'],
  ['e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2', 'B07', 'Pirc Defense: 150 Attack'],
  ['e4 d6 d4 Nf6 Nc3 g6 f4', 'B09', 'Pirc Defense: Austrian Attack'],

  ['e4 g6', 'B06', 'Modern Defense'],
  ['e4 b6', 'B00', "Owen's Defense"],

  // Open Games (1. e4 e5)
  ['e4 e5', 'C20', "King's Pawn Game"],
  ['e4 e5 f4', 'C30', "King's Gambit"],
  ['e4 e5 f4 exf4', 'C33', "King's Gambit Accepted"],
  ['e4 e5 Nc3', 'C25', 'Vienna Game'],
  ['e4 e5 Bc4', 'C23', "Bishop's Opening"],
  ['e4 e5 Nf3', 'C40', "King's Knight Opening"],
  ['e4 e5 Nf3 d6', 'C41', 'Philidor Defense'],
  ['e4 e5 Nf3 d6 d4 Bg4', 'C41', 'Philidor Defense: Morphy Variation'],
  ['e4 e5 Nf3 Nf6', 'C42', "Petrov's Defense"],
  ['e4 e5 Nf3 f5', 'C40', 'Latvian Gambit'],
  ['e4 e5 Nf3 d5', 'C40', 'Elephant Gambit'],
  ['e4 e5 Nf3 Nc6', 'C44', "King's Knight Opening"],
  ['e4 e5 Nf3 Nc6 c3', 'C44', 'Ponziani Opening'],
  ['e4 e5 Nf3 Nc6 d4', 'C44', 'Scotch Game'],
  ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4', 'C45', 'Scotch Game: Classical'],
  ['e4 e5 Nf3 Nc6 Nc3 Nf6', 'C47', 'Four Knights Game'],
  ['e4 e5 Nf3 Nc6 Bc4', 'C50', 'Italian Game'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'C50', 'Italian Game: Giuoco Piano'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'C51', 'Italian Game: Evans Gambit'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3', 'C53', 'Italian Game: Giuoco Piano Main Line'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'C55', 'Italian Game: Two Knights Defense'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', 'C57', 'Italian Game: Fried Liver / Traxler'],
  ['e4 e5 Nf3 Nc6 Bb5', 'C60', 'Ruy Lopez'],
  ['e4 e5 Nf3 Nc6 Bb5 a6', 'C70', 'Ruy Lopez: Morphy Defense'],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7', 'C84', 'Ruy Lopez: Closed'],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6', 'C88', 'Ruy Lopez: Closed'],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4', 'C80', 'Ruy Lopez: Open Variation'],
  ['e4 e5 Nf3 Nc6 Bb5 Nf6', 'C65', 'Ruy Lopez: Berlin Defense'],
  ['e4 e5 Nf3 Nc6 Bb5 f5', 'C63', 'Ruy Lopez: Schliemann Defense'],

  // Closed & Semi-Closed Games (1. d4)
  ['d4 d5', 'D00', "Queen's Pawn Game"],
  ['d4 d5 Bf4', 'D00', 'London System'],
  ['d4 d5 Nf3 Nf6 Bf4', 'D02', 'London System'],
  ['d4 d5 c4', 'D06', "Queen's Gambit"],
  ['d4 d5 c4 dxc4', 'D20', "Queen's Gambit Accepted"],
  ['d4 d5 c4 c6', 'D10', 'Slav Defense'],
  ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4', 'D15', 'Slav Defense: Main Line'],
  ['d4 d5 c4 c6 Nf3 Nf6 Nc3 e6', 'D43', 'Semi-Slav Defense'],
  ['d4 d5 c4 e6', 'D30', "Queen's Gambit Declined"],
  ['d4 d5 c4 e6 Nc3 Nf6 Bg5', 'D50', "Queen's Gambit Declined: Modern"],
  ['d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6', 'D59', "Queen's Gambit Declined: Tartakower"],
  ['d4 d5 c4 e6 cxd5 exd5', 'D35', "Queen's Gambit Declined: Exchange"],
  ['d4 d5 c4 e5', 'D08', 'Albin Countergambit'],
  ['d4 d5 c4 Nc6', 'D07', 'Chigorin Defense'],

  // Indian Defenses (1. d4 Nf6)
  ['d4 Nf6', 'A45', 'Indian Defense'],
  ['d4 Nf6 Bg5', 'A45', 'Trompowsky Attack'],
  ['d4 Nf6 Bf4', 'A45', 'London System'],
  ['d4 Nf6 c4', 'A50', 'Indian Defense'],
  ['d4 Nf6 c4 e5', 'A51', 'Budapest Gambit'],
  ['d4 Nf6 c4 d6', 'A53', 'Old Indian Defense'],
  ['d4 Nf6 c4 c5', 'A56', 'Benoni Defense'],
  ['d4 Nf6 c4 c5 d5 b5', 'A57', 'Benko Gambit'],
  ['d4 Nf6 c4 c5 d5 e6', 'A60', 'Modern Benoni'],
  ['d4 Nf6 c4 e6', 'E00', 'Indian Defense'],
  ['d4 Nf6 c4 e6 g3', 'E01', 'Catalan Opening'],
  ['d4 Nf6 c4 e6 g3 d5 Bg2', 'E06', 'Catalan Opening: Closed'],
  ['d4 Nf6 c4 e6 Nc3 Bb4', 'E20', 'Nimzo-Indian Defense'],
  ['d4 Nf6 c4 e6 Nc3 Bb4 e3', 'E40', 'Nimzo-Indian Defense: Rubinstein'],
  ['d4 Nf6 c4 e6 Nc3 Bb4 Qc2', 'E32', 'Nimzo-Indian Defense: Classical'],
  ['d4 Nf6 c4 e6 Nf3 b6', 'E12', "Queen's Indian Defense"],
  ['d4 Nf6 c4 e6 Nf3 Bb4+', 'E11', 'Bogo-Indian Defense'],
  ['d4 Nf6 c4 g6', 'E60', "King's Indian Defense"],
  ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6', 'E70', "King's Indian Defense"],
  ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2', 'E90', "King's Indian Defense: Classical"],
  ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3', 'E80', "King's Indian Defense: Sämisch"],
  ['d4 Nf6 c4 g6 Nc3 d5', 'D80', 'Grünfeld Defense'],
  ['d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4', 'D85', 'Grünfeld Defense: Exchange'],

  // Dutch & Other Flank
  ['d4 f5', 'A80', 'Dutch Defense'],
  ['d4 f5 c4 Nf6 g3 e6 Bg2', 'A90', 'Dutch Defense: Classical'],
  ['d4 f5 c4 Nf6 g3 g6 Bg2 Bg7 Nf3 O-O O-O d6', 'A87', 'Dutch Defense: Leningrad'],

  ['c4 e5', 'A20', 'English Opening: Reversed Sicilian'],
  ['c4 c5', 'A30', 'English Opening: Symmetrical'],
  ['c4 Nf6', 'A15', 'English Opening: Anglo-Indian'],
  ['c4 e6', 'A13', 'English Opening: Agincourt'],
  ['Nf3 d5', 'A06', 'Réti Opening'],
  ['Nf3 d5 c4', 'A09', 'Réti Opening: Advance'],
];

function normalizeFen4(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.length >= 4 ? parts.slice(0, 4).join(' ') : fen.trim();
}

let bookFensCache: Set<string> | null = null;
let openingMapCache: Map<string, OpeningInfo> | null = null;

function ensureInitialized(): void {
  if (bookFensCache && openingMapCache) return;

  const bookFens = new Set<string>();
  const openingMap = new Map<string, OpeningInfo>();

  for (const [line, eco, name] of ECO_LINES) {
    const chess = new Chess();
    const moves = line.split(/\s+/);
    let lastValidFen: string | null = null;

    for (const san of moves) {
      try {
        const res = chess.move(san);
        if (!res) break;
        const key = normalizeFen4(chess.fen());
        bookFens.add(key);
        lastValidFen = key;
        if (!openingMap.has(key)) {
          openingMap.set(key, { eco, name });
        }
      } catch {
        break;
      }
    }

    // Specific leaf line always sets the most specific opening name for that position
    if (lastValidFen) {
      openingMap.set(lastValidFen, { eco, name });
    }
  }

  bookFensCache = bookFens;
  openingMapCache = openingMap;
}

export class OpeningBook {
  /**
   * Returns true if the position (4-field FEN) belongs to established opening theory.
   */
  public static isBookPosition(fen: string): boolean {
    ensureInitialized();
    return bookFensCache!.has(normalizeFen4(fen));
  }

  /**
   * Looks up the ECO code and opening name for a single FEN position.
   */
  public static getOpeningForFen(fen: string): OpeningInfo | null {
    ensureInitialized();
    return openingMapCache!.get(normalizeFen4(fen)) || null;
  }

  /**
   * Scans the game moves up to maxPly and returns the deepest matched opening.
   */
  public static detectGameOpening(moves: ChessMove[], maxPly = 24): OpeningInfo | null {
    ensureInitialized();
    let best: OpeningInfo | null = null;
    const limit = Math.min(moves.length, maxPly);

    for (let i = 0; i < limit; i++) {
      const hit = openingMapCache!.get(normalizeFen4(moves[i].fenAfter));
      if (hit) {
        best = hit;
      }
    }
    return best;
  }
}
