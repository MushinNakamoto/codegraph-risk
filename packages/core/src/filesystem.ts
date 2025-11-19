import * as fs from 'fs/promises';
import * as path from 'path';
import ignore from 'ignore';

const DEFAULT_IGNORE_PATTERNS = ['node_modules', '.git', 'dist', 'build', '.venv', '__pycache__', 'coverage', 'out'];
const TARGET_EXTENSIONS = ['.ts', '.js', '.py', '.go'];

/**
 * Reads .gitignore file if it exists
 */
async function readGitignore(dirPath: string): Promise<string | null> {
  const gitignorePath = path.join(dirPath, '.gitignore');
  try {
    return await fs.readFile(gitignorePath, 'utf-8');
  } catch {
    return null;
  }
}

/**
 * Creates an ignore instance for a directory, combining:
 * - Default ignore patterns
 * - Root .gitignore (if exists)
 * - Parent directory .gitignore rules (inherited)
 * - Current directory .gitignore (if exists)
 */
async function createIgnoreForDir(
  dirPath: string,
  rootDir: string,
  parentIgnore?: ReturnType<typeof ignore>,
  additionalIgnorePatterns: string[] = []
): Promise<ReturnType<typeof ignore>> {
  const ig = ignore();
  
  // Always add default patterns
  ig.add(DEFAULT_IGNORE_PATTERNS);

  // Add user-provided ignore patterns
  if (additionalIgnorePatterns.length > 0) {
    ig.add(additionalIgnorePatterns);
  }
  
  // Add root .gitignore if this is the root
  if (dirPath === rootDir) {
    const rootGitignore = await readGitignore(rootDir);
    if (rootGitignore) {
      ig.add(rootGitignore);
    }
  } else {
    // Inherit parent ignore rules
    if (parentIgnore) {
      // Note: ignore library doesn't have a direct way to clone rules,
      // so we'll build up from root for each directory
      const rootGitignore = await readGitignore(rootDir);
      if (rootGitignore) {
        ig.add(rootGitignore);
      }
    }
    
    // Add current directory's .gitignore
    const currentGitignore = await readGitignore(dirPath);
    if (currentGitignore) {
      // For nested .gitignore, patterns are relative to the directory containing it
      // We need to adjust paths accordingly
      const relativeToRoot = path.relative(rootDir, dirPath);
      const adjustedRules = currentGitignore
        .split('\n')
        .map(line => {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) return trimmed;
          // If pattern doesn't start with /, it's relative to current dir
          // We need to make it relative to root
          if (!trimmed.startsWith('/') && relativeToRoot) {
            return path.join(relativeToRoot, trimmed).replace(/\\/g, '/');
          }
          return trimmed;
        })
        .join('\n');
      ig.add(adjustedRules);
    }
  }
  
  return ig;
}

export async function walk(directory: string, maxDepth: number, maxFiles?: number, ignorePatterns: string[] = []): Promise<string[]> {
  const result: string[] = [];
  const queue: [string, number, ReturnType<typeof ignore> | undefined][] = [[directory, 0, undefined]];
  const visited = new Set<string>();
  
  // Cache for ignore instances per directory
  const ignoreCache = new Map<string, ReturnType<typeof ignore>>();

  while (queue.length > 0) {
    // Early exit if we've reached maxFiles limit
    if (maxFiles !== undefined && result.length >= maxFiles) {
      break;
    }

    const [currentPath, depth, parentIgnore] = queue.shift()!;

    if (visited.has(currentPath)) {
      continue;
    }
    visited.add(currentPath);

    // Get or create ignore instance for this directory
    let ig = ignoreCache.get(currentPath);
    if (!ig) {
      ig = await createIgnoreForDir(currentPath, directory, parentIgnore, ignorePatterns);
      ignoreCache.set(currentPath, ig);
    }

    const relativePath = path.relative(directory, currentPath).replace(/\\/g, '/');
    if (relativePath && ig.ignores(relativePath)) {
      continue;
    }

    if (depth > maxDepth) {
      continue;
    }

    try {
      const dirents = await fs.readdir(currentPath, { withFileTypes: true });

      for (const dirent of dirents) {
        // Early exit check inside loop too
        if (maxFiles !== undefined && result.length >= maxFiles) {
          break;
        }

        const fullPath = path.join(currentPath, dirent.name);
        const direntRelativePath = path.relative(directory, fullPath).replace(/\\/g, '/');

        if (ig.ignores(direntRelativePath)) {
          continue;
        }

        if (dirent.isDirectory()) {
          queue.push([fullPath, depth + 1, ig]);
        } else if (dirent.isFile() && TARGET_EXTENSIONS.includes(path.extname(dirent.name))) {
          result.push(fullPath);
        }
      }
    } catch (error) {
      // Skip directories we can't read (permissions, etc.)
      continue;
    }
  }

  return result;
}
