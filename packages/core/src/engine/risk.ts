import { Hotspot } from '../models/analysis';

/**
 * Signal counts for each hotspot type
 */
export interface SignalCounts {
  godFiles: number;
  cycles: number;
  highFanIn: number;
  highFanOut: number;
  largeFnIO: number;
  dupAuth: number;
}

/**
 * Risk score result
 */
export interface RiskScore {
  riskScore: number; // 0-100
  riskLevel: 'low' | 'medium' | 'high';
  signals: SignalCounts;
  hotspots: Hotspot[]; // Top hotspots
  timestamp: string;
}

/**
 * Calculate risk score from hotspots
 * 
 * Algorithm:
 * 1. Count signals by type
 * 2. Calculate base score from hotspot scores (weighted average)
 * 3. Apply signal multipliers (more signals = higher risk)
 * 4. Normalize to 0-100 range
 * 
 * @param hotspots - Array of detected hotspots
 * @returns RiskScore with riskScore (0-100), riskLevel, signals, and top hotspots
 */
export function calculateRiskScore(hotspots: Hotspot[]): RiskScore {
  // 1. Count signals by type
  const signals: SignalCounts = {
    godFiles: 0,
    cycles: 0,
    highFanIn: 0,
    highFanOut: 0,
    largeFnIO: 0,
    dupAuth: 0,
  };

  for (const hotspot of hotspots) {
    switch (hotspot.type) {
      case 'GOD_FILE':
        signals.godFiles++;
        break;
      case 'CYCLIC_DEP':
        signals.cycles++;
        break;
      case 'HIGH_FAN_IN':
        signals.highFanIn++;
        break;
      case 'HIGH_FAN_OUT':
        signals.highFanOut++;
        break;
      case 'LARGE_FN_IO':
        signals.largeFnIO++;
        break;
      case 'DUP_AUTH_SESSION':
        signals.dupAuth++;
        break;
    }
  }

  // 2. Calculate base score from hotspot scores (weighted average)
  // Higher severity hotspots contribute more to the score
  let baseScore = 0;
  if (hotspots.length > 0) {
    const totalScore = hotspots.reduce((sum, h) => sum + h.score, 0);
    baseScore = totalScore / hotspots.length;
  }

  // 3. Apply signal multipliers
  // More signals of the same type indicate higher risk
  const signalMultiplier = calculateSignalMultiplier(signals);
  
  // 4. Combine base score with signal multiplier
  let riskScore = baseScore * signalMultiplier;

  // 5. Normalize to 0-100 range
  riskScore = Math.min(100, Math.max(0, Math.round(riskScore)));

  // 6. Determine risk level
  const riskLevel: 'low' | 'medium' | 'high' =
    riskScore <= 40 ? 'low' :
    riskScore <= 70 ? 'medium' :
    'high';

  // 7. Sort hotspots by score (highest first) and take top 10
  const topHotspots = [...hotspots]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  return {
    riskScore,
    riskLevel,
    signals,
    hotspots: topHotspots,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Calculate signal multiplier based on signal counts
 * 
 * Formula:
 * - Base multiplier: 1.0
 * - Each signal type adds: min(0.1 * count, 0.5) to multiplier
 * - Max multiplier: 2.0
 * 
 * This means:
 * - 1-5 signals of a type: +0.1 to +0.5
 * - 6+ signals of a type: +0.5 (capped)
 * - Multiple signal types compound
 * 
 * @param signals - Signal counts
 * @returns Multiplier (1.0 to 2.0)
 */
function calculateSignalMultiplier(signals: SignalCounts): number {
  let multiplier = 1.0;

  // Each signal type contributes to multiplier
  // More signals = higher multiplier, but with diminishing returns
  const signalTypes = [
    signals.godFiles,
    signals.cycles,
    signals.highFanIn,
    signals.highFanOut,
    signals.largeFnIO,
    signals.dupAuth,
  ];

  for (const count of signalTypes) {
    if (count > 0) {
      // Each signal adds up to 0.1 per count, capped at 0.5 per type
      const contribution = Math.min(0.1 * count, 0.5);
      multiplier += contribution;
    }
  }

  // Cap multiplier at 2.0
  return Math.min(2.0, multiplier);
}

/**
 * Generate risk report as JSON string
 * 
 * @param riskScore - Risk score result
 * @returns JSON string
 */
export function generateRiskReport(riskScore: RiskScore): string {
  return JSON.stringify(riskScore, null, 2);
}

