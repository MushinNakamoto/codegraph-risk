import { AnalyzedFile, FunctionDef, Language } from '../models/code';
import { Parser } from './interface';
import * as fs from 'fs/promises';

export class GoParser implements Parser {
  canParse(filePath: string): boolean {
    return filePath.endsWith('.go');
  }

  async parse(filePath: string): Promise<AnalyzedFile> {
    const content = await fs.readFile(filePath, 'utf-8');
    const lines = content.split('\n');
    const imports: string[] = [];
    const functions: FunctionDef[] = [];

    let inImportBlock = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Skip comments
      if (line.startsWith('//')) continue;

      // 1. Handle Imports
      if (line.startsWith('import (')) {
        inImportBlock = true;
        continue;
      }
      
      if (inImportBlock) {
        if (line === ')') {
          inImportBlock = false;
          continue;
        }
        // Extract import path from: "fmt" or alias "fmt"
        const match = line.match(/"([^"]+)"/);
        if (match) {
          imports.push(match[1]);
        }
      } else if (line.startsWith('import ')) {
        // Single line import: import "fmt"
        const match = line.match(/"([^"]+)"/);
        if (match) {
          imports.push(match[1]);
        }
      }

      // 2. Handle Functions
      // Matches: func Name(args) or func (r Receiver) Name(args)
      if (line.startsWith('func ')) {
        const funcDef = this.parseFunctionSignature(line, i + 1);
        if (funcDef) {
          // Simple heuristic for LOC: count lines until closing brace at start of line
          // This is not perfect but fast. A AST parser would be better for exactness.
          let endLine = i + 1;
          let braceCount = 0;
          
          // Scan forward to find end of function
          for (let j = i; j < lines.length; j++) {
            const l = lines[j];
            braceCount += (l.match(/{/g) || []).length;
            braceCount -= (l.match(/}/g) || []).length;
            
            if (braceCount === 0 && j > i) {
              endLine = j + 1;
              break;
            }
          }
          
          funcDef.endLine = endLine;
          funcDef.loc = endLine - funcDef.startLine + 1;
          functions.push(funcDef);
        }
      }
    }

    return {
      path: filePath,
      language: 'go',
      imports,
      functions
    };
  }

  private parseFunctionSignature(line: string, lineNumber: number): FunctionDef | null {
    // Case 1: Standard function -> func MyFunc(...)
    const standardMatch = line.match(/^func\s+(\w+)\s*\(/);
    if (standardMatch) {
      const name = standardMatch[1];
      return {
        name,
        startLine: lineNumber,
        endLine: lineNumber, // will be updated
        loc: 0,
        isMethod: false,
        exported: /^[A-Z]/.test(name) // Go convention: Capitalized is exported
      };
    }

    // Case 2: Method -> func (r *Receiver) MyMethod(...)
    const methodMatch = line.match(/^func\s+\([^)]+\)\s+(\w+)\s*\(/);
    if (methodMatch) {
      const name = methodMatch[1];
      return {
        name,
        startLine: lineNumber,
        endLine: lineNumber, // will be updated
        loc: 0,
        isMethod: true,
        exported: /^[A-Z]/.test(name)
      };
    }

    return null;
  }
}

