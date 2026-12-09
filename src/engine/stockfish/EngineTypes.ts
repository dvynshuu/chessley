import { EngineScore, PieceColor } from '../../chess/types';
export type { EngineScore };

export type EngineMode = 'fast' | 'balanced' | 'deep' | 'max' | 'custom';

export interface EngineConfig {
  mode: EngineMode;
  depth: number;
  timeLimitMs?: number;
  multiPv: number;
  hash: number;
  threads?: number;
  skillLevel?: number;
}

export const ENGINE_PRESETS: Record<EngineMode, EngineConfig> = {
  fast: {
    mode: 'fast',
    depth: 12,
    timeLimitMs: 300,
    multiPv: 1,
    hash: 16,
    skillLevel: 20,
  },
  balanced: {
    mode: 'balanced',
    depth: 16,
    timeLimitMs: 700,
    multiPv: 1,
    hash: 32,
    skillLevel: 20,
  },
  deep: {
    mode: 'deep',
    depth: 20,
    timeLimitMs: 1500,
    multiPv: 1,
    hash: 64,
    skillLevel: 20,
  },
  max: {
    mode: 'max',
    depth: 24,
    timeLimitMs: 3000,
    multiPv: 1,
    hash: 128,
    skillLevel: 20,
  },
  custom: {
    mode: 'custom',
    depth: 24,
    timeLimitMs: 2800,
    multiPv: 1,
    hash: 128,
    skillLevel: 20,
  },
};

export interface EngineInfo {
  depth: number;
  seldepth?: number;
  multipv: number;
  score: EngineScore;
  nodes?: number;
  nps?: number;
  hashfull?: number;
  time?: number;
  pv: string[];
  isBound?: boolean;
}

export interface EngineAnalysisResult {
  fen: string;
  sideToMove: PieceColor;
  bestMove: string; // UCI format e.g. "e2e4"
  ponder?: string;
  score: EngineScore; // Raw score from engine (perspective of side to move)
  normalizedScore: EngineScore; // White's perspective
  depth: number;
  requestedDepth?: number;
  requestedMultiPv?: number;
  nodes?: number;
  nps?: number;
  timeMs?: number;
  principalVariation: string[];
  multiPvLines: EngineInfo[];
}
