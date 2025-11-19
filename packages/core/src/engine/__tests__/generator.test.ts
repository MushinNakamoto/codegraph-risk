// packages/core/src/engine/__tests__/generator.test.ts
import { FixPlanGenerator } from '../generator';
import { HeuristicsEngine } from '../heuristics';
import { GraphBuilder } from '../graph';
import { FlowTracer } from '../flow';
import { TypeScriptParser } from '../../parsers/typescript';
import { AnalyzedFile } from '../../models';
import { defaultConfig } from '../../config';
import * as path from 'path';
import * as fs from 'fs/promises';

describe('FixPlanGenerator Golden Test', () => {
  it('should produce a deterministic fix plan for ts-express-mid fixture', async () => {
    // 1. Setup: Parse the fixture
    const parser = new TypeScriptParser();
    const basePath = path.resolve(__dirname, '../../../../../fixtures/ts-express-mid');
    const filesToParse = [
      path.join(basePath, 'index.ts'),
      path.join(basePath, 'controllers.ts'),
      path.join(basePath, 'services.ts'),
    ];
    const parsedFiles = await Promise.all(filesToParse.map(p => parser.parse(p)));

    // 2. Run the core engine
    const graphBuilder = new GraphBuilder();
    const graph = graphBuilder.build(parsedFiles);

    const heuristicsEngine = new HeuristicsEngine();
    const hotspots = heuristicsEngine.run(parsedFiles, graph, defaultConfig);

    const entryRoute = parsedFiles.flatMap(f => f.routes || [])[0];
    const flowTracer = new FlowTracer();
    const flow = flowTracer.trace(entryRoute, parsedFiles, graph);

    const generator = new FixPlanGenerator();
    const plan = generator.generate(flow, hotspots, 'medium');
    const allRoutes = parsedFiles.flatMap(f => f.routes || []).map(r => ({
      method: r.method,
      path: r.path,
      file: r.file,
      line: r.line,
    }));
    const markdownReport = generator.toMarkdown(plan, allRoutes, parsedFiles);

    // 3. Golden File Assertion
    const goldenFilePath = path.join(__dirname, 'ts-express-mid.golden.md');
    const goldenContent = await fs.readFile(goldenFilePath, 'utf-8');

    expect(markdownReport.trim()).toBe(goldenContent.trim());

    // 4. DoD Assertions
    const wordCount = markdownReport.split(/\s+/).length;
    expect(wordCount).toBeLessThanOrEqual(300);
    expect(markdownReport).toContain('### Flow');
    expect(markdownReport).toContain('### Top 3 Hotspots');
    expect(markdownReport).toContain('### Minimal Steps to Remediate');
    expect(markdownReport).toContain('### AI-Ready Prompts');
  });
});
