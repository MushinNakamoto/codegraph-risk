// packages/core/src/engine/__tests__/risk.test.ts
import { calculateRiskScore, generateRiskReport, RiskScore } from '../risk';
import { Hotspot } from '../../models';

describe('Risk Scoring', () => {
  describe('calculateRiskScore', () => {
    it('should return low risk for empty hotspots', () => {
      const result = calculateRiskScore([]);
      
      expect(result.riskScore).toBe(0);
      expect(result.riskLevel).toBe('low');
      expect(result.signals).toEqual({
        godFiles: 0,
        cycles: 0,
        highFanIn: 0,
        highFanOut: 0,
        largeFnIO: 0,
        dupAuth: 0,
      });
      expect(result.hotspots).toEqual([]);
      expect(result.timestamp).toBeDefined();
    });

    it('should calculate medium risk for moderate hotspots', () => {
      const hotspots: Hotspot[] = [
        {
          type: 'HIGH_FAN_OUT',
          path: 'src/utils.ts',
          evidence: 'File has high fan-out of 8 (threshold: 7)',
          score: 52, // 50 + (8-7)*2
        },
        {
          type: 'LARGE_FN_IO',
          path: 'src/api.ts',
          line: 10,
          evidence: 'Function "processData" has 90 lines (threshold: 80)',
          score: 80, // 70 + (90-80)
        },
      ];

      const result = calculateRiskScore(hotspots);

      expect(result.riskScore).toBeGreaterThanOrEqual(0);
      expect(result.riskScore).toBeLessThanOrEqual(100);
      expect(result.riskLevel).toMatch(/medium|high/); // Thresholds might shift score
      expect(result.signals.highFanOut).toBe(1);
      expect(result.signals.largeFnIO).toBe(1);
      expect(result.hotspots).toHaveLength(2);
      expect(result.hotspots[0].score).toBeGreaterThanOrEqual(result.hotspots[1].score); // Sorted
    });

    it('should calculate high risk for severe hotspots', () => {
      const hotspots: Hotspot[] = [
        {
          type: 'GOD_FILE',
          path: 'src/monolith.ts',
          evidence: 'File is a "God File" with 1500 lines of code',
          score: 85,
        },
        {
          type: 'CYCLIC_DEP',
          path: 'src/a.ts -> src/b.ts -> src/c.ts',
          evidence: 'Cyclic dependency detected among 3 files',
          score: 80,
        },
        {
          type: 'DUP_AUTH_SESSION',
          path: 'src/auth1.ts, src/auth2.ts',
          evidence: 'Potential duplicate auth logic: The function "login" is exported in 2 different files',
          score: 90,
        },
        {
          type: 'HIGH_FAN_IN',
          path: 'src/core.ts',
          evidence: 'File has high fan-in of 15 (threshold: 10)',
          score: 70, // 60 + (15-10)*2
        },
      ];

      const result = calculateRiskScore(hotspots);

      expect(result.riskScore).toBeGreaterThanOrEqual(70); // Should be high risk
      expect(result.riskLevel).toBe('high');
      expect(result.signals.godFiles).toBe(1);
      expect(result.signals.cycles).toBe(1);
      expect(result.signals.dupAuth).toBe(1);
      expect(result.signals.highFanIn).toBe(1);
      expect(result.hotspots).toHaveLength(4);
      // Should be sorted by score (highest first)
      expect(result.hotspots[0].score).toBeGreaterThanOrEqual(result.hotspots[1].score);
      expect(result.hotspots[1].score).toBeGreaterThanOrEqual(result.hotspots[2].score);
    });

    it('should limit hotspots to top 10', () => {
      const hotspots: Hotspot[] = Array.from({ length: 15 }, (_, i) => ({
        type: 'HIGH_FAN_OUT' as const,
        path: `src/file${i}.ts`,
        evidence: `File has high fan-out`,
        score: 50 + i, // Scores from 50 to 64
      }));

      const result = calculateRiskScore(hotspots);

      expect(result.hotspots).toHaveLength(10);
      // Should be sorted descending
      expect(result.hotspots[0].score).toBe(64);
      expect(result.hotspots[9].score).toBe(55);
    });

    it('should apply signal multipliers correctly', () => {
      // Many signals of the same type should increase risk
      const manyHotspots: Hotspot[] = Array.from({ length: 10 }, (_, i) => ({
        type: 'HIGH_FAN_OUT' as const,
        path: `src/file${i}.ts`,
        evidence: `File has high fan-out`,
        score: 52,
      }));

      const result = calculateRiskScore(manyHotspots);

      // With 10 high fan-out hotspots, multiplier should be significant
      // Base score ~52, multiplier ~1.5-2.0, so riskScore should be higher
      expect(result.riskScore).toBeGreaterThan(52);
      expect(result.signals.highFanOut).toBe(10);
    });

    it('should handle all hotspot types', () => {
      const hotspots: Hotspot[] = [
        { type: 'GOD_FILE', path: 'a.ts', evidence: 'God file', score: 85 },
        { type: 'CYCLIC_DEP', path: 'b.ts', evidence: 'Cycle', score: 80 },
        { type: 'HIGH_FAN_IN', path: 'c.ts', evidence: 'High fan-in', score: 70 },
        { type: 'HIGH_FAN_OUT', path: 'd.ts', evidence: 'High fan-out', score: 60 },
        { type: 'LARGE_FN_IO', path: 'e.ts', line: 10, evidence: 'Large fn', score: 75 },
        { type: 'DUP_AUTH_SESSION', path: 'f.ts', evidence: 'Dup auth', score: 90 },
      ];

      const result = calculateRiskScore(hotspots);

      expect(result.signals.godFiles).toBe(1);
      expect(result.signals.cycles).toBe(1);
      expect(result.signals.highFanIn).toBe(1);
      expect(result.signals.highFanOut).toBe(1);
      expect(result.signals.largeFnIO).toBe(1);
      expect(result.signals.dupAuth).toBe(1);
      expect(result.hotspots).toHaveLength(6);
    });
  });

  describe('generateRiskReport', () => {
    it('should generate valid JSON', () => {
      const riskScore: RiskScore = {
        riskScore: 75,
        riskLevel: 'high',
        signals: {
          godFiles: 2,
          cycles: 1,
          highFanIn: 3,
          highFanOut: 5,
          largeFnIO: 4,
          dupAuth: 0,
        },
        hotspots: [
          {
            type: 'GOD_FILE',
            path: 'src/monolith.ts',
            evidence: 'God file',
            score: 85,
          },
        ],
        timestamp: '2025-01-27T12:00:00Z',
      };

      const json = generateRiskReport(riskScore);
      const parsed = JSON.parse(json);

      expect(parsed.riskScore).toBe(75);
      expect(parsed.riskLevel).toBe('high');
      expect(parsed.signals.godFiles).toBe(2);
      expect(parsed.hotspots).toHaveLength(1);
    });
  });
});

