// packages/core/src/engine/__tests__/heuristics.test.ts
import { HeuristicsEngine } from '../heuristics';
import { GraphBuilder } from '../graph';
import { AnalyzedFile } from '../../models';
import { defaultConfig } from '../../config';

describe('HeuristicsEngine', () => {
  const engine = new HeuristicsEngine();
  const graphBuilder = new GraphBuilder();

  it('should detect a cyclic dependency', () => {
    const files: AnalyzedFile[] = [
      { path: '/project/a.ts', language: 'typescript', imports: ['./b.ts'], functions: [] },
      { path: '/project/b.ts', language: 'typescript', imports: ['./a.ts'], functions: [] },
    ];
    const graph = graphBuilder.build(files);
    const hotspots = engine.run(files, graph, defaultConfig);
    const cycle = hotspots.find(h => h.type === 'CYCLIC_DEP');
    expect(cycle).toBeDefined();
    expect(cycle!.evidence).toContain('Cyclic dependency detected');
  });

  it('should detect high fan-out', () => {
    const imports = Array.from({ length: 10 }, (_, i) => `/project/dep${i}.ts`);
    const files: AnalyzedFile[] = [
      { path: '/project/a.ts', language: 'typescript', imports, functions: [] },
      ...imports.map(imp => ({ path: imp, language: 'typescript' as const, imports: [], functions: [] })),
    ];
    const graph = graphBuilder.build(files);
    const hotspots = engine.run(files, graph, defaultConfig);
    const fanout = hotspots.find(h => h.type === 'HIGH_FAN_OUT');
    expect(fanout).toBeDefined();
    expect(fanout!.path).toBe('/project/a.ts');
  });

  it('should detect a God file', () => {
    const functions = Array.from({ length: 35 }, (_, i) => ({ name: `f${i}`, startLine: i, endLine: i, loc: 1, exported: true }));
    const files: AnalyzedFile[] = [
      { path: '/project/god.ts', language: 'typescript', imports: [], functions },
    ];
    const graph = graphBuilder.build(files);
    const hotspots = engine.run(files, graph, defaultConfig);
    const godFile = hotspots.find(h => h.type === 'GOD_FILE');
    expect(godFile).toBeDefined();
  });
});
