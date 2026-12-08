import { create } from 'zustand';
import { EngineMode, ENGINE_PRESETS } from '../engine/stockfish/EngineTypes';
import { EngineManager } from '../engine/stockfish/EngineManager';

export type BoardTheme = 'tournament' | 'dark' | 'glass' | 'wood' | 'midnight';

interface SettingsState {
  engineMode: EngineMode;
  depth: number;
  hash: number;
  multiPv: number;
  soundEnabled: boolean;
  soundVolume: number;
  showArrows: boolean;
  boardTheme: BoardTheme;

  // Actions
  setEngineMode: (mode: EngineMode) => void;
  setDepth: (depth: number) => void;
  setMultiPv: (multiPv: number) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;
  setShowArrows: (show: boolean) => void;
  setBoardTheme: (theme: BoardTheme) => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  engineMode: 'max',
  depth: ENGINE_PRESETS.max.depth,
  hash: ENGINE_PRESETS.max.hash,
  multiPv: 3, // Top 3 interactive engine lines by default
  soundEnabled: true,
  soundVolume: 0.6,
  showArrows: true,
  boardTheme: 'tournament',

  setEngineMode: (mode: EngineMode) => {
    const preset = ENGINE_PRESETS[mode];
    const multiPv = get().multiPv;
    set({
      engineMode: mode,
      depth: preset.depth,
      hash: preset.hash,
    });
    void EngineManager.getInstance().setMode(mode, { multiPv });
  },

  setDepth: (depth: number) => {
    const multiPv = get().multiPv;
    set({ depth, engineMode: 'custom' });
    void EngineManager.getInstance().setMode('custom', { depth, multiPv });
  },

  setMultiPv: (multiPv: number) => {
    const clamped = Math.max(1, Math.min(5, multiPv));
    const { engineMode, depth } = get();
    set({ multiPv: clamped });
    void EngineManager.getInstance().setMode(engineMode, { depth, multiPv: clamped });
  },

  setSoundEnabled: (soundEnabled: boolean) => set({ soundEnabled }),
  setSoundVolume: (soundVolume: number) => set({ soundVolume }),
  setShowArrows: (showArrows: boolean) => set({ showArrows }),
  setBoardTheme: (boardTheme: BoardTheme) => set({ boardTheme }),
}));
