import express from 'express';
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

const app = express();
const apiRouter = express.Router();
const PORT = 3000;

app.use(express.json());

/**
 * Normalize paths from Windows (e.g., C:\Users\...) or relative paths
 * into absolute paths that work within WSL/Linux environment.
 */
function normalizePath(inputPath: string): string {
  if (!inputPath) {
    return process.cwd();
  }

  const trimmed = inputPath.trim();

  // Handle Windows-style paths (e.g., C:\Users\...)
  const windowsPathRegex = /^([a-zA-Z]):\\(.*)$/;
  const match = trimmed.match(windowsPathRegex);
  if (match) {
    const driveLetter = match[1].toLowerCase();
    const restOfPath = match[2].replace(/\\/g, '/');
    return `/mnt/${driveLetter}/${restOfPath}`;
  }

  // If already a WSL/Unix path, resolve normally
  return path.resolve(trimmed);
}

async function buildShortcuts() {
  const shortcuts = [
    { name: 'Linux Root', path: '/' },
    { name: 'Home', path: process.env.HOME || '/home' },
    { name: 'Current', path: process.cwd() }
  ];

  try {
    const mntEntries = await fs.readdir('/mnt', { withFileTypes: true });
    mntEntries
      .filter((entry) => entry.isDirectory())
      .forEach((entry) => {
        shortcuts.push({
          name: `Drive ${entry.name.toUpperCase()}:`,
          path: `/mnt/${entry.name}`
        });
      });
  } catch {
    // ignore if /mnt not accessible
  }

  return shortcuts;
}

// Directory listing endpoint for UI browser
apiRouter.get('/list', async (req, res) => {
  try {
    const directory = req.query.directory as string | undefined;
    let resolvedPath = directory ? normalizePath(directory) : process.cwd();

    // Special case for root shortcuts
    if (!directory || directory === 'root') {
      resolvedPath = '/';
    }

    await fs.access(resolvedPath);
    const entries = await fs.readdir(resolvedPath, { withFileTypes: true });

    const formattedEntries = entries
      .map((entry) => ({
        name: entry.name,
        path: path.join(resolvedPath, entry.name),
        isDirectory: entry.isDirectory(),
        isFile: entry.isFile()
      }))
      // Sort: directories first, then files
      .sort((a, b) => {
        if (a.isDirectory === b.isDirectory) {
          return a.name.localeCompare(b.name);
        }
        return a.isDirectory ? -1 : 1;
      });

    res.json({
      success: true,
      directory: resolvedPath,
      shortcuts: await buildShortcuts(),
      entries: formattedEntries
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to list directory contents'
    });
  }
});

// API endpoint for scanning
apiRouter.post('/scan', async (req, res) => {
  try {
    const { directory, maxRisk, ignore } = req.body;

    if (!directory) {
      return res.status(400).json({ error: 'Directory is required' });
    }

    const fullPath = normalizePath(directory);
    const config: CodeGraphConfig = { 
      ...defaultConfig,
      ignorePatterns: ignore || [] 
    };

    // 1. Discover files
    // Check if directory exists
    try {
      await fs.access(fullPath);
    } catch {
      return res.status(400).json({ error: `Directory not found: ${fullPath}` });
    }

    const filesToParse = await walk(fullPath, config.maxDepth, config.maxFiles, config.ignorePatterns);

    // 2. Parse files
    const tsParser = new TypeScriptParser();
    const pyParser = new PythonParser();
    const goParser = new GoParser();

    const parsedFiles: AnalyzedFile[] = [];
    for (const file of filesToParse) {
      try {
        let result: AnalyzedFile | null = null;
        if (tsParser.canParse(file)) {
          result = await tsParser.parse(file);
        } else if (pyParser.canParse(file)) {
          result = await pyParser.parse(file);
        } else if (goParser.canParse(file)) {
          result = await goParser.parse(file);
        }

        if (result) {
          parsedFiles.push(result);
        }
      } catch (error) {
        console.warn(`Failed to parse ${file}:`, error);
      }
    }

    // 3. Build graph
    const graphBuilder = new GraphBuilder();
    const graph = graphBuilder.build(parsedFiles);

    // 4. Run heuristics
    const heuristicsEngine = new HeuristicsEngine();
    const hotspots = heuristicsEngine.run(parsedFiles, graph, config);

    // 5. Calculate Risk
    const riskResult = calculateRiskScore(hotspots);

    // 6. Return results
    res.json({
      success: true,
      riskResult,
      stats: {
        filesScanned: parsedFiles.length,
        filesFound: filesToParse.length,
        hotspotsFound: hotspots.length
      }
    });
  } catch (error) {
    console.error('Scan error:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Mount API router before static assets to avoid conflicts
app.use('/api', apiRouter);

// Serve static assets
app.use(express.static(path.join(__dirname, '../public')));

// Root route
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀 CodeGraph Risk Scanner UI running at http://localhost:${PORT}`);
  console.log(`📁 Open your browser and navigate to http://localhost:${PORT}`);
});

