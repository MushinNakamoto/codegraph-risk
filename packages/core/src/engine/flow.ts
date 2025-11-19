import { AnalyzedFile, RouteDef, FunctionDef } from '../models/code';
import { DependencyGraph } from './graph';

export class FlowTracer {
  trace(entryRoute: RouteDef, files: AnalyzedFile[], graph: DependencyGraph): string {
    const entryFile = files.find(f => f.path === entryRoute.file);
    if (!entryFile) {
      return `[Route] ${entryRoute.path}`;
    }

    const flow = [`[Route] ${entryRoute.method} ${entryRoute.path} (${entryFile.path}:${entryRoute.line})`];

    let handler: FunctionDef | undefined;
    if (entryRoute.handlerSymbol) {
        // Find the function definition that matches the handler symbol from the route
        handler = entryFile.functions.find(f => f.name === entryRoute.handlerSymbol);
    }

    if (handler) {
        flow.push(`[Handler] ${handler.name} (${entryFile.path}:${handler.startLine})`);
    }

    // Simplified: find the first I/O call in the same file or an immediate dependency.
    const fileWithIo = this.findIoInFileOrDeps(entryFile, files, graph);

    if (fileWithIo) {
        const ioSite = fileWithIo.ioSites![0];
        flow.push(`[I/O] ${ioSite.lib.toUpperCase()} Call (${fileWithIo.path}:${ioSite.line})`);
    }

    return flow.join(' → ');
  }

  private findIoInFileOrDeps(entryFile: AnalyzedFile, files: AnalyzedFile[], graph: DependencyGraph): AnalyzedFile | undefined {
    if (entryFile.ioSites && entryFile.ioSites.length > 0) {
      return entryFile;
    }

    const dependencies = graph.nodes.get(entryFile.path)?.adjacents ?? new Set();
    for (const depPath of dependencies) {
      const depFile = files.find(f => f.path === depPath);
      if (depFile && depFile.ioSites && depFile.ioSites.length > 0) {
        return depFile;
      }
    }

    return undefined;
  }
}
