import { AnalyzedFile } from '../models/code';
import { Hotspot } from '../models/analysis';
import { DependencyGraph } from './graph';
import { CodeGraphConfig } from '../config';

class Tarjan {
  private index = 0;
  private stack: string[] = [];
  private onStack: Set<string> = new Set();
  private indices: Map<string, number> = new Map();
  private lowlinks: Map<string, number> = new Map();
  private sccs: string[][] = [];

  constructor(private graph: DependencyGraph) {}

  public findSccs(): string[][] {
    for (const node of this.graph.nodes.keys()) {
      if (!this.indices.has(node)) {
        this.strongconnect(node);
      }
    }
    return this.sccs.filter(scc => scc.length > 1);
  }

  private strongconnect(v: string) {
    this.indices.set(v, this.index);
    this.lowlinks.set(v, this.index);
    this.index++;
    this.stack.push(v);
    this.onStack.add(v);

    const node = this.graph.nodes.get(v);
    if (node) {
      for (const w of node.adjacents) {
        if (!this.indices.has(w)) {
          this.strongconnect(w);
          this.lowlinks.set(v, Math.min(this.lowlinks.get(v)!, this.lowlinks.get(w)!));
        } else if (this.onStack.has(w)) {
          this.lowlinks.set(v, Math.min(this.lowlinks.get(v)!, this.indices.get(w)!));
        }
      }
    }

    if (this.lowlinks.get(v) === this.indices.get(v)) {
      const scc: string[] = [];
      let w: string;
      do {
        w = this.stack.pop()!;
        this.onStack.delete(w);
        scc.push(w);
      } while (w !== v);
      this.sccs.push(scc);
    }
  }
}

export class HeuristicsEngine {
  run(files: AnalyzedFile[], graph: DependencyGraph, config: CodeGraphConfig): Hotspot[] {
    const hotspots: Hotspot[] = [];

    // 1. Cyclic Dependencies
    const tarjan = new Tarjan(graph);
    const sccs = tarjan.findSccs();
    for (const scc of sccs) {
      hotspots.push({
        type: 'CYCLIC_DEP',
        path: scc.join(' -> '),
        evidence: `Cyclic dependency detected among ${scc.length} files.`,
        score: 80,
      });
    }

    for (const file of files) {
      // 2. High Fan-Out
      const fanOut = graph.getFanOut(file.path);
      if (fanOut > config.maxFanOut) {
        hotspots.push({
          type: 'HIGH_FAN_OUT',
          path: file.path,
          evidence: `File has high fan-out of ${fanOut} (threshold: ${config.maxFanOut}). It depends on too many other files.`,
          score: 50 + (fanOut - config.maxFanOut) * 2,
        });
      }

      // 3. High Fan-In
      const fanIn = graph.getFanIn(file.path);
      if (fanIn > config.maxFanIn) {
        hotspots.push({
          type: 'HIGH_FAN_IN',
          path: file.path,
          evidence: `File has high fan-in of ${fanIn} (threshold: ${config.maxFanIn}). Too many other files depend on it.`,
          score: 60 + (fanIn - config.maxFanIn) * 2,
        });
      }

      // 4. God File
      const totalLoc = file.functions.reduce((sum, func) => sum + func.loc, 0);
      const exportCount = file.functions.filter(f => f.exported).length;

      if (totalLoc > config.maxFileLines || exportCount > config.maxExports) {
        hotspots.push({
          type: 'GOD_FILE',
          path: file.path,
          evidence: `File is a "God File" with ${totalLoc} lines of code in functions (threshold: ${config.maxFileLines}) and ${exportCount} exports (threshold: ${config.maxExports}).`,
          score: 85,
        });
      }

      // 5. Large Functions near I/O
      const hasIO = file.ioSites && file.ioSites.length > 0;
      if (hasIO) {
        for (const func of file.functions) {
          if (func.loc > config.maxFunctionLines) {
            hotspots.push({
              type: 'LARGE_FN_IO',
              path: file.path,
              line: func.startLine,
              evidence: `Function "${func.name}" has ${func.loc} lines (threshold: ${config.maxFunctionLines}) and is in a file with I/O operations.`,
              score: 70 + (func.loc - config.maxFunctionLines),
            });
          }
        }
      }
    }
    
    // Post-loop analysis for cross-file heuristics
    const authFunctionExports = new Map<string, string[]>();
    const authKeywords = ['login', 'authenticate', 'session', 'auth', 'getuser'];

    for (const file of files) {
        for (const func of file.functions) {
            if (func.exported) {
                const funcNameLower = func.name.toLowerCase();
                if (authKeywords.some(keyword => funcNameLower.includes(keyword))) {
                    if (!authFunctionExports.has(func.name)) {
                        authFunctionExports.set(func.name, []);
                    }
                    authFunctionExports.get(func.name)!.push(file.path);
                }
            }
        }
    }

    for (const [funcName, filePaths] of authFunctionExports.entries()) {
        if (filePaths.length > 1) {
            hotspots.push({
                type: 'DUP_AUTH_SESSION',
                path: filePaths.join(', '),
                evidence: `Potential duplicate auth logic: The function "${funcName}" is exported in ${filePaths.length} different files.`,
                score: 90,
            });
        }
    }
    
    // Normalize scores to be 0-100
    return hotspots.map(h => ({ ...h, score: Math.min(100, Math.round(h.score)) }));
  }
}
