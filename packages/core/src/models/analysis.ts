export interface Hotspot {
  type: 'HIGH_FAN_OUT' | 'HIGH_FAN_IN' | 'CYCLIC_DEP' | 'LARGE_FN_IO' | 'GOD_FILE' | 'DUP_AUTH_SESSION';
  path: string; // file path
  line?: number;
  evidence: string; // human-readable reason
  score: number; // 0..100 normalized
}

export interface FixPlan {
  flow: string; // summarized chain
  hotspots: Hotspot[];
  minimalSteps: string[]; // 2–3 actions
  prompts: string[]; // 2 copy-ready prompts
  confidence: 'low' | 'medium' | 'high';
}

export type { RiskScore, SignalCounts } from '../engine/risk';

