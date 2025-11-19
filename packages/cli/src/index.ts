import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs/promises';
import { 
    walk, 
    TypeScriptParser, 
    PythonParser,
    GoParser, 
    GraphBuilder, 
    HeuristicsEngine, 
    defaultConfig, 
    CodeGraphConfig, 
    AnalyzedFile,
    calculateRiskScore,
    generateRiskReport
} from '@codegraph/core';

const program = new Command();

program
  .name('codegraph-cli')
  .description('Analyzes a codebase and generates a risk report.')
  .version('0.1.0');

program
  .command('scan')
  .alias('gate')
  .description('Scan a directory for structural risks')
  .argument('<directory>', 'The directory to scan')
  .allowExcessArguments(true)
  .option('--out <file>', 'Output file for the report', 'codegraph-risk.json')
  .option('--ignore <patterns...>', 'Glob patterns to ignore (e.g. "dist/**", "**/*.test.ts")', [])
  .option('--max-risk <number>', 'Fail if risk score exceeds this value', (val) => parseInt(val, 10))
  .option('--limit <number>', 'Maximum number of files to analyze', (val) => parseInt(val, 10))
  .option('--timeout <ms>', 'Timeout in milliseconds for the entire scan', (val) => parseInt(val, 10))
  .action(async (directory, options) => {
    const startTime = Date.now();
    console.log(`Scanning directory: ${directory}...`);

    const fullPath = path.resolve(directory);
    
    // TODO: Load config from codegraph.json
    const config: CodeGraphConfig = {
        ...defaultConfig,
        maxFiles: options.limit ?? defaultConfig.maxFiles,
        ignorePatterns: options.ignore ?? defaultConfig.ignorePatterns,
    };
    
    const timeoutMs = options.timeout ?? 300000; // Default 5 minutes
    const parseTimeoutMs = Math.min(timeoutMs * 0.6, 180000); // 60% of total or max 3 min
    let timedOut = false;
    
    // Overall timeout for the entire scan
    const overallTimeout = setTimeout(() => {
        timedOut = true;
        console.warn('\n⚠️  Overall timeout reached. Generating best-effort report with partial data...');
    }, timeoutMs);

    try {
        // 1. Walk filesystem
        console.log('Discovering files...');
        const filesToParse = await walk(fullPath, config.maxDepth, config.maxFiles, config.ignorePatterns);
        if (filesToParse.length >= config.maxFiles) {
            console.warn(`Warning: Reached file limit of ${config.maxFiles} files. Some files may not be analyzed.`);
        }
        console.log(`Analyzing ${filesToParse.length} files.`);

        // 2. Parse files with timeout
        console.log('Parsing files...');
        const tsParser = new TypeScriptParser();
        const pyParser = new PythonParser();
        const goParser = new GoParser();
        
        const parseWithTimeout = async (file: string): Promise<AnalyzedFile | null> => {
            if (timedOut) return null;
            
            const parsePromise = (() => {
                if (tsParser.canParse(file)) {
                    return tsParser.parse(file);
                }
                if (pyParser.canParse(file)) {
                    return pyParser.parse(file);
                }
                if (goParser.canParse(file)) {
                    return goParser.parse(file);
                }
                return Promise.resolve(null);
            })();
            
            const timeoutPromise = new Promise<null>((resolve) => {
                setTimeout(() => {
                    if (!timedOut) {
                        console.warn(`Timeout parsing ${file}`);
                    }
                    resolve(null);
                }, parseTimeoutMs);
            });
            
            try {
                return await Promise.race([parsePromise, timeoutPromise]);
            } catch (e) {
                if (!timedOut) {
                    console.error(`Error parsing ${file}:`, e);
                }
                return null;
            }
        };
        
        const parsedFilePromises = filesToParse.map(parseWithTimeout);
        const parsedFiles = (await Promise.all(parsedFilePromises)).filter((f): f is AnalyzedFile => f !== null);
        
        if (parsedFiles.length === 0 && !timedOut) {
            clearTimeout(overallTimeout);
            console.error('No files were successfully parsed. Check your timeout settings or file paths.');
            process.exit(1);
        }
        
        if (timedOut) {
            console.log(`⚠️  Partial parse: ${parsedFiles.length} out of ${filesToParse.length} files parsed before timeout.`);
        } else {
            console.log(`Successfully parsed ${parsedFiles.length} out of ${filesToParse.length} files.`);
        }

        // 3. Build graph
        console.log('Building dependency graph...');
        const graphBuilder = new GraphBuilder();
        const graph = graphBuilder.build(parsedFiles);

        // 4. Run heuristics
        console.log('Running heuristics...');
        const heuristicsEngine = new HeuristicsEngine();
        const hotspots = heuristicsEngine.run(parsedFiles, graph, config);
        console.log(`Found ${hotspots.length} hotspots.`);

        // 5. Calculate Risk Score
        console.log('Calculating risk score...');
        const riskResult = calculateRiskScore(hotspots);
        console.log(`Risk Score: ${riskResult.riskScore} (${riskResult.riskLevel})`);
        console.log('Signals:', JSON.stringify(riskResult.signals));

        // 6. Output report
        const jsonReport = generateRiskReport(riskResult);
        const outputPath = path.resolve(options.out);
        await fs.writeFile(outputPath, jsonReport);
        console.log(`Risk report saved to ${outputPath}`);

        const endTime = Date.now();
        clearTimeout(overallTimeout);
        console.log(`\nScan complete in ${(endTime - startTime) / 1000}s.`);
        
        if (timedOut) {
            console.log('⚠️  Note: Scan was interrupted by timeout. Report may be incomplete.');
        }

        // 7. Check max risk
        if (options.maxRisk !== undefined) {
            if (riskResult.riskScore > options.maxRisk) {
                console.error(`\n❌ Failure: Risk score ${riskResult.riskScore} exceeds limit of ${options.maxRisk}`);
                process.exit(1);
            } else {
                console.log(`\n✅ Success: Risk score ${riskResult.riskScore} is within limit of ${options.maxRisk}`);
            }
        }

    } catch (error) {
        clearTimeout(overallTimeout);
        console.error('Fatal error during scan:', error);
        process.exit(1);
    }
  });

program.parse(process.argv);
