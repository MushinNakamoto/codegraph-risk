import { HeuristicsEngine } from '../engine/heuristics';
import { DependencyGraph } from '../engine/graph';
import { CodeGraphConfig, defaultConfig } from '../config';

describe('HeuristicsEngine', () => {
  let engine: HeuristicsEngine;
  let config: CodeGraphConfig;

  beforeEach(() => {
    engine = new HeuristicsEngine();
    config = { ...defaultConfig };
  });

  it('should detect a simple cyclic dependency', () => {
    const graph = new DependencyGraph();
    graph.addNode('a.ts');
    graph.addNode('b.ts');
    graph.addEdge('a.ts', 'b.ts');
    graph.addEdge('b.ts', 'a.ts');

    const hotspots = engine.run([], graph, config);
    
    const cyclicDepHotspot = hotspots.find(h => h.type === 'CYCLIC_DEP');
    expect(cyclicDepHotspot).toBeDefined();
    // The order in the path can vary, so we check for both possibilities
    expect(
      cyclicDepHotspot?.path === 'a.ts -> b.ts' || 
      cyclicDepHotspot?.path === 'b.ts -> a.ts'
    ).toBeTruthy();
  });

  it('should not flag a non-cyclic graph', () => {
    const graph = new DependencyGraph();
    graph.addNode('a.ts');
    graph.addNode('b.ts');
    graph.addNode('c.ts');
    graph.addEdge('a.ts', 'b.ts');
    graph.addEdge('b.ts', 'c.ts');

    const hotspots = engine.run([], graph, config);
    const cyclicDepHotspot = hotspots.find(h => h.type === 'CYCLIC_DEP');
    expect(cyclicDepHotspot).toBeUndefined();
  });
});
