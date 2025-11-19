import { spawn } from 'child_process';
import { Parser } from './interface';
import { AnalyzedFile } from '../models/code';
import * as path from 'path';
import * as fs from 'fs';

/**
 * Resolves the path to the Python parser script.
 * Works in both development (src/) and compiled (dist/) environments.
 */
function resolvePythonParserPath(): string {
  // Try multiple possible locations
  const possiblePaths = [
    // Development: src/parsers/python_helper/parse_py.py
    path.join(__dirname, 'python_helper', 'parse_py.py'),
    // Compiled: dist/parsers/python_helper/parse_py.py (if copied)
    path.join(__dirname, 'python_helper', 'parse_py.py'),
    // Alternative: relative to package root
    path.resolve(__dirname, '../../src/parsers/python_helper/parse_py.py'),
    path.resolve(__dirname, '../../../src/parsers/python_helper/parse_py.py'),
  ];

  for (const possiblePath of possiblePaths) {
    try {
      if (fs.existsSync(possiblePath)) {
        return possiblePath;
      }
    } catch {
      // Continue to next path
    }
  }

  // Fallback: return the most likely path and let the error bubble up
  return path.join(__dirname, 'python_helper', 'parse_py.py');
}

export class PythonParser implements Parser {
  private pythonPath: string;
  private parserScriptPath: string;

  constructor(pythonPath: string = 'python3') {
    this.pythonPath = pythonPath;
    this.parserScriptPath = resolvePythonParserPath();
  }

  canParse(filePath: string): boolean {
    return filePath.endsWith('.py');
  }

  async parse(filePath: string): Promise<AnalyzedFile> {
    const parserScriptPath = this.parserScriptPath;
    
    return new Promise((resolve, reject) => {
      const process = spawn(this.pythonPath, [parserScriptPath, filePath]);
      
      let stdout = '';
      let stderr = '';

      process.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      process.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      process.on('close', (code) => {
        if (code === 0) {
          try {
            const result = JSON.parse(stdout);
            resolve(result);
          } catch (e) {
            reject(new Error(`Failed to parse JSON output from Python script for file: ${filePath}`));
          }
        } else {
          reject(new Error(`Python script exited with code ${code} for file ${filePath}: ${stderr}`));
        }
      });

      process.on('error', (err) => {
        reject(new Error(`Failed to spawn Python process for file ${filePath}: ${err.message}`));
      });
    });
  }
}
