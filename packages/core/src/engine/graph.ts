import { AnalyzedFile } from '../models/code';
import * as path from 'path';

interface GraphNode {
  id: string; // file path
  adjacents: Set<string>;
  incoming: Set<string>;
}

export class DependencyGraph {
  public nodes = new Map<string, GraphNode>();

  addNode(filePath: string): void {
    if (!this.nodes.has(filePath)) {
      this.nodes.set(filePath, { id: filePath, adjacents: new Set(), incoming: new Set() });
    }
  }

  addEdge(from: string, to: string): void {
    const fromNode = this.nodes.get(from);
    const toNode = this.nodes.get(to);
    if (fromNode && toNode) {
      fromNode.adjacents.add(to);
      toNode.incoming.add(from);
    }
  }

  getFanOut(filePath: string): number {
    return this.nodes.get(filePath)?.adjacents.size ?? 0;
  }

  getFanIn(filePath: string): number {
    return this.nodes.get(filePath)?.incoming.size ?? 0;
  }
}

export class GraphBuilder {
  build(files: AnalyzedFile[]): DependencyGraph {
    const graph = new DependencyGraph();
    const filePaths = files.map(f => f.path);
    const fileSet = new Set(filePaths);

    // Add all files as nodes first
    for (const file of files) {
      graph.addNode(file.path);
    }

    // Add edges based on imports
    for (const file of files) {
      const fromDir = path.dirname(file.path);

      for (const imp of file.imports) {
        // --- GO LOGIC ---
        if (file.path.endsWith('.go')) {
           // Go imports refer to packages (directories), not files.
           // If file A imports "foo/bar", A depends on ALL files in directory "foo/bar".
           // We need to find all files in our fileSet that reside in a directory matching the import suffix.
           
           // Normalize import to forward slashes for matching
           const normImp = imp.replace(/\\/g, '/');
           
           for (const targetPath of filePaths) {
              if (!targetPath.endsWith('.go')) continue;
              if (targetPath === file.path) continue; // Self import is impossible in Go logic here

              const targetDir = path.dirname(targetPath).replace(/\\/g, '/');
              
              // Check if the target directory ends with the import path
              // e.g. targetDir: ".../fixtures/go-basic/pkg_b"
              //      import:    "codegraph/fixtures/go-basic/pkg_b"
              // Match!
              if (targetDir.endsWith(normImp)) {
                 // Verify that we are matching a full path segment (to avoid partial matches like "kg_b")
                 const index = targetDir.indexOf(normImp);
                 const charBefore = index > 0 ? targetDir[index - 1] : '/';
                 
                 if (charBefore === '/' || index === 0) {
                     graph.addEdge(file.path, targetPath);
                 }
              }
           }
           continue;
        }

        // --- TS/JS/PYTHON LOGIC ---
        // This is a simplified resolution logic. A real implementation would need to handle
        // aliases (tsconfig paths), node_modules, and file extensions more robustly.
        let resolvedPath = path.resolve(fromDir, imp);
        
        // Try to resolve extensions
        if (!fileSet.has(resolvedPath)) {
            const extensions = ['.ts', '.js', '.py', '.go', '/index.ts', '/index.js'];
            let found = false;
            for (const ext of extensions) {
                if (fileSet.has(resolvedPath + ext)) {
                    resolvedPath = resolvedPath + ext;
                    found = true;
                    break;
                }
            }
            if (!found) continue;
        }

        if (fileSet.has(resolvedPath)) {
          graph.addEdge(file.path, resolvedPath);
        }
      }
    }

    return graph;
  }
}
