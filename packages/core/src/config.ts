export interface CodeGraphConfig {
  /**
   * Maximum number of lines for a function before it's considered "large",
   * especially when near I/O operations.
   * @default 80
   */
  maxFunctionLines: number;

  /**
   * Maximum number of outgoing dependencies (imports) for a file
   * before it's flagged for high fan-out.
   * @default 7
   */
  maxFanOut: number;

  /**
   * Maximum number of incoming dependencies (imports) for a file
   * before it's flagged for high fan-in.
   * @default 10
   */
  maxFanIn: number;

  /**
   * Maximum number of lines in a single file before it's considered a "God File".
   * @default 1000
   */
  maxFileLines: number;

  /**
   * Maximum number of exports from a single file before it's considered a "God File".
   * @default 30
   */
  maxExports: number;

  /**
   * Maximum number of files to analyze in a project.
   * @default 2000
   */
  maxFiles: number;

  /**
   * Maximum directory depth to scan.
   * @default 5
   */
  maxDepth: number;

  /**
   * Glob patterns to ignore during scanning.
   * @default []
   */
  ignorePatterns: string[];
}

export const defaultConfig: CodeGraphConfig = {
  maxFunctionLines: 80,
  maxFanOut: 7,
  maxFanIn: 10,
  maxFileLines: 1000,
  maxExports: 30,
  maxFiles: 2000,
  maxDepth: 5,
  ignorePatterns: [],
};

