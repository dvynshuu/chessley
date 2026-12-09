import { create } from 'zustand';
import { EngineMode, ENGINE_PRESETS } from '../engine/stockfish/EngineTypes';
import { EngineManager } from '../engine/stockfish/EngineManager';

export type BoardTheme = 'tournament' | 'dark' | 'glass' | 'wood' | 'midnight';

interface PersistedSettings {
  engineMode: EngineMode;
  depth: number;
  multiPv: number;
  soundEnabled: boolean;
  showArrows: boolean;
  boardTheme: BoardTheme;
}

const STORAGE_KEY = 'chessley_settings_v1';

const DEFAULT_SETTINGS: PersistedSettings = {
  engineMode: 'max',
  depth: ENGINE_PRESETS.max.depth,
  multiPv: 3,
  soundEnabled: true,
  showArrows: true,
  boardTheme: 'tournament',
};

function loadPersistedSettings(): PersistedSettings {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_SETTINGS;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PersistedSettings>;
    const validThemes: BoardTheme[] = ['tournament', 'dark', 'glass', 'wood', 'midnight'];
    const validModes: EngineMode[] = ['fast', 'balanced', 'deep', 'max', 'custom'];

    return {
      engineMode: validModes.includes(parsed.engineMode as EngineMode)
        ? (parsed.engineMode as EngineMode)
        : DEFAULT_SETTINGS.engineMode,
      depth:
        typeof parsed.depth === 'number' && parsed.depth >= 10 && parsed.depth <= 30
          ? parsed.depth
          : DEFAULT_SETTINGS.depth,
      multiPv:
        typeof parsed.multiPv === 'number' && parsed.multiPv >= 1 && parsed.multiPv <= 5
          ? parsed.multiPv
          : DEFAULT_SETTINGS.multiPv,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
      showArrows:
        typeof parsed.showArrows === 'boolean' ? parsed.showArrows : DEFAULT_SETTINGS.showArrows,
      boardTheme: validThemes.includes(parsed.boardTheme as BoardTheme)
        ? (parsed.boardTheme as BoardTheme)
        : DEFAULT_SETTINGS.boardTheme,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function savePersistedSettings(state: PersistedSettings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

interface SettingsState extends PersistedSettings {
  setEngineMode: (mode: EngineMode) => void;
  setDepth: (depth: number) => void;
  setMultiPv: (multiPv: number) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setShowArrows: (show: boolean) => void;
  setBoardTheme: (theme: BoardTheme) => void;
}

const initial = loadPersistedSettings();

// Synchronize EngineManager immediately with restored preferences
if (initial.engineMode !== 'max' || initial.depth !== ENGINE_PRESETS.max.depth || initial.multiPv !== 3) {
  void EngineManager.getInstance().setMode(initial.engineMode, {
    depth: initial.depth,
    multiPv: initial.multiPv,
    hash: 128,
    timeLimitMs: initial.depth >= 24 ? 3200 : initial.depth >= 20 ? 1800 : 1200,
  });
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...initial,

  setEngineMode: (mode: EngineMode) => {
    const preset = ENGINE_PRESETS[mode];
    const next: PersistedSettings = {
      ...get(),
      engineMode: mode,
      depth: preset.depth,
    };
    set({ engineMode: mode, depth: preset.depth });
    savePersistedSettings(next);
    void EngineManager.getInstance().setMode(mode, { multiPv: next.multiPv });
  },

  setDepth: (depth: number) => {
    const clampedDepth = Math.max(10, Math.min(30, depth));
    const timeLimitMs = clampedDepth >= 24 ? 3200 : clampedDepth >= 20 ? 1800 : 1200;
    const next: PersistedSettings = {
      ...get(),
      depth: clampedDepth,
      engineMode: 'custom',
    };
    set({ depth: clampedDepth, engineMode: 'custom' });
    savePersistedSettings(next);
    void EngineManager.getInstance().setMode('custom', {
      depth: clampedDepth,
      multiPv: next.multiPv,
      hash: 128,
      timeLimitMs,
    });
  },

  setMultiPv: (multiPv: number) => {
    const clamped = Math.max(1, Math.min(5, multiPv));
    const cur = get();
    const next: PersistedSettings = { ...cur, multiPv: clamped };
    set({ multiPv: clamped });
    savePersistedSettings(next);
    void EngineManager.getInstance().setMode(cur.engineMode, {
      depth: cur.depth,
      multiPv: clamped,
    });
  },

  setSoundEnabled: (soundEnabled: boolean) => {
    const next: PersistedSettings = { ...get(), soundEnabled };
    set({ soundEnabled });
    savePersistedSettings(next);
  },

  setShowArrows: (showArrows: boolean) => {
    const next: PersistedSettings = { ...get(), showArrows };
    set({ showArrows });
    savePersistedSettings(next);
  },

  setBoardTheme: (boardTheme: BoardTheme) => {
    const next: PersistedSettings = { ...get(), boardTheme };
    set({ boardTheme });
    savePersistedSettings(next);
  },
}));
