# Chessley

> **Chess.com-style Game Review & Live Stockfish 19 Analyzer**

Chessley is a client-side chess game analyzer and reviewer powered by **Stockfish 19 WebAssembly**, a multi-worker analysis scheduler, ECO opening book detection, and a Chess.com dark-mode 3-column workstation interface.

---

## Key Capabilities

- **Stockfish 19 WebAssembly Engine**:
  - Dedicated interactive worker (multi-threaded WASM when `crossOriginIsolated` is active, with automatic single-threaded fallback) for responsive live exploration and MultiPV lines (`1L`–`3L`).
  - Parallel background worker pool (`AnalysisScheduler`) with 4-field FEN deduplication, priority ordering from the current ply, and two-pass refinement (rapid scan followed by MultiPV=2 deep refinement on blunders, mistakes, misses, and tactical turning points).
  - Two-tier caching via in-memory LRU and IndexedDB (`idb-keyval`).
- **Chess.com-Style Game Review**:
  - Sigmoid win-probability and CAPS accuracy scoring (`0%`–`100%`) plus phase accuracy (Opening, Middlegame, Endgame).
  - Move classifications: Brilliant (`!!`), Great (`!`), Best (`★`), Excellent (`✓`), Good (`✓`), Book, Inaccuracy (`?!`), Mistake (`?`), Blunder (`??`), and Miss (`✕`).
  - Coach commentary cards with **Show Best** variation preview and interactive **Retry** mistake drills.
  - Built-in ECO opening book (`OpeningBook`) with transposition-aware opening detection.
- **Interactive Chessboard & Workstation UI**:
  - Drag-and-drop and click-to-move, right-click square highlights and custom analysis arrows, promotion picker, and touch swipe navigation.
  - Vertical evaluation bar, Win-Probability advantage chart with key-moment markers, live captured-pieces & material advantage strips, and clock display (`[%clk]`).
  - Synthesized Web Audio feedback for moves, captures, checks, castling, brilliant moves, and blunders.
- **Import & Export**:
  - Load games from Chess.com username archives (auto-oriented to the searched player), Lichess game URLs, Chess.com member URLs, pasted PGN/FEN, or built-in classic games.
  - Copy or download Annotated PGN, Raw PGN, JSON analysis dumps, and FEN strings.

---

## Tech Stack

- **Framework**: React 18 + TypeScript + Vite
- **State Management**: Zustand
- **Chess Rules & PGN**: `chess.js`
- **Engine**: Stockfish 19 WebAssembly (`public/engine/`)
- **Persistence**: `idb-keyval` (IndexedDB analysis cache) + `localStorage` settings
- **Testing**: Vitest
- **Icons**: Lucide React

---

## Getting Started

```bash
npm install
npm run dev
```

### Tests & Production Build

```bash
npm test
npm run build
```

---

## License

MIT License. Stockfish is licensed under GPLv3.
