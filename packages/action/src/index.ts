import * as core from '@actions/core';
import * as path from 'path';
import * as fs from 'fs/promises';
import { 
    walk, 
    TypeScriptParser, 
    PythonParser, 
    GraphBuilder, 
    HeuristicsEngine, 
    defaultConfig, 
    CodeGraphConfig, 
    AnalyzedFile,
    calculateRiskScore,
    generateRiskReport
} from '@codegraph/core';

async function run() {
  try {
    const directory = core.getInput('directory') || '.';
    const maxRiskInput = core.getInput('max-risk');
    const maxRisk = maxRiskInput ? parseInt(maxRiskInput, 10) : 100;
    const outFile = core.getInput('out') || 'codegraph-risk.json';

    const fullPath = path.resolve(process.cwd(), directory);
    core.info(`Scanning directory: ${fullPath}`);

    // Config
    const config: CodeGraphConfig = { ...defaultConfig };
    
    // 1. Discover files
    core.info('Discovering files...');
    const filesToParse = await walk(fullPath, config.maxDepth, config.maxFiles);
    core.info(`Found ${filesToParse.length} files.`);

    // 2. Parse files
    core.info('Parsing files...');
    const tsParser = new TypeScriptParser();
    const pyParser = new PythonParser();
    
    const parsedFiles: AnalyzedFile[] = [];
    for (const file of filesToParse) {
        try {
            let result: AnalyzedFile | null = null;
            if (tsParser.canParse(file)) {
                result = await tsParser.parse(file);
            } else if (pyParser.canParse(file)) {
                result = await pyParser.parse(file);
            }
            
            if (result) {
                parsedFiles.push(result);
            }
        } catch (error) {
            core.warning(`Failed to parse ${file}: ${error}`);
        }
    }
    core.info(`Successfully parsed ${parsedFiles.length} files.`);

    // 3. Build graph
    core.info('Building dependency graph...');
    const graphBuilder = new GraphBuilder();
    const graph = graphBuilder.build(parsedFiles);

    // 4. Run heuristics
    core.info('Running heuristics...');
    const heuristicsEngine = new HeuristicsEngine();
    const hotspots = heuristicsEngine.run(parsedFiles, graph, config);
    core.info(`Found ${hotspots.length} hotspots.`);

    // 5. Calculate Risk
    core.info('Calculating risk score...');
    const riskResult = calculateRiskScore(hotspots);
    core.info(`Risk Score: ${riskResult.riskScore} (${riskResult.riskLevel})`);

    // 6. Generate Report
    const jsonReport = generateRiskReport(riskResult);
    const outputPath = path.resolve(process.cwd(), outFile);
    await fs.writeFile(outputPath, jsonReport);
    core.info(`Report saved to ${outputPath}`);

    // 7. Set Outputs
    core.setOutput('risk-score', riskResult.riskScore);
    core.setOutput('risk-level', riskResult.riskLevel);
    core.setOutput('report-path', outputPath);

    // 8. Check Failure Condition
    if (riskResult.riskScore > maxRisk) {
        core.setFailed(`Risk score ${riskResult.riskScore} exceeds limit of ${maxRisk}`);
    }

  } catch (error) {
    if (error instanceof Error) {
        core.setFailed(error.message);
    } else {
        core.setFailed('Unknown error occurred');
    }
  }
}

run();

