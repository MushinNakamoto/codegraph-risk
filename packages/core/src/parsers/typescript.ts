import * as ts from 'typescript';
import * as fs from 'fs/promises';
import { Parser } from './interface';
import { AnalyzedFile, FunctionDef, RouteDef, IOCallSite } from '../models/code';

const IO_LIBS = {
  http: ['axios', 'fetch'],
  db: ['pg', 'mongoose', 'mysql', 'mysql2', 'sequelize', 'typeorm', 'prisma'],
  cache: ['redis'],
  queue: ['amqplib', 'bull', 'bullmq'],
  fs: ['fs', 'fs/promises'],
};

const ALL_IO_LIBS = Object.values(IO_LIBS).flat();

const ROUTE_METHODS = ['get', 'post', 'put', 'delete', 'patch', 'all', 'use'];

export class TypeScriptParser implements Parser {
  canParse(path: string): boolean {
    return path.endsWith('.ts') || path.endsWith('.js');
  }

  async parse(filePath: string): Promise<AnalyzedFile> {
    const sourceCode = await fs.readFile(filePath, 'utf-8');
    const sourceFile = ts.createSourceFile(filePath, sourceCode, ts.ScriptTarget.ES2022, true);

    const imports: string[] = [];
    const functions: FunctionDef[] = [];
    const routes: RouteDef[] = [];
    const ioSites: IOCallSite[] = [];
    const importedIoLibs = new Set<string>();
    const dbImportedSymbols = new Set<string>();

    const delintNode = (node: ts.Node) => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        const lib = node.moduleSpecifier.text;
        imports.push(lib);
        if (ALL_IO_LIBS.includes(lib)) {
          importedIoLibs.add(lib);
        }
        // Track symbols imported from a 'db' module
        if (lib.includes('db') && node.importClause?.namedBindings && ts.isNamedImports(node.importClause.namedBindings)) {
            for (const element of node.importClause.namedBindings.elements) {
                dbImportedSymbols.add(element.name.getText(sourceFile));
            }
        }
      }

      if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
        const startLine = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
        const endLine = sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1;
        
        let functionName = '(anonymous)';
        if (ts.isFunctionDeclaration(node) && node.name) {
          functionName = node.name.getText(sourceFile);
        } else if (ts.isMethodDeclaration(node) && node.name) {
          functionName = node.name.getText(sourceFile);
        } else if (node.parent && ts.isVariableDeclaration(node.parent) && node.parent.name) {
          functionName = node.parent.name.getText(sourceFile);
        }

        functions.push({
          name: functionName,
          startLine,
          endLine,
          loc: endLine - startLine + 1,
          exported: node.modifiers?.some(mod => mod.kind === ts.SyntaxKind.ExportKeyword) || false,
          isMethod: ts.isMethodDeclaration(node),
        });
      }

      // Detect I/O calls
      if (ts.isCallExpression(node)) {
        const expression = node.expression;
        let lib: string | undefined;
        let kind: IOCallSite['kind'] = 'http';

        if (ts.isPropertyAccessExpression(expression)) {
            const objName = expression.expression.getText(sourceFile);
            if(importedIoLibs.has(objName)) {
                lib = objName;
            } else if (dbImportedSymbols.has(objName)) {
                lib = objName;
                kind = 'db';
            }
        } else if (ts.isIdentifier(expression)) {
            if(expression.text === 'fetch') {
                lib = 'fetch';
            }
        }

        if (lib) {
          kind = (Object.keys(IO_LIBS) as (keyof typeof IO_LIBS)[]).find(k => IO_LIBS[k].includes(lib!)) || kind;
          ioSites.push({
            kind,
            lib,
            file: filePath,
            line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
          });
        }


        // Detect Express/Koa-style routes: app.get('/path', ...)
        if (ts.isPropertyAccessExpression(node.expression)) {
          const methodName = node.expression.name.getText(sourceFile);
          if (ROUTE_METHODS.includes(methodName.toLowerCase())) {
            const firstArg = node.arguments[0];
            if (firstArg && ts.isStringLiteral(firstArg)) {
              const handlerArg = node.arguments.find(arg => ts.isFunctionExpression(arg) || ts.isArrowFunction(arg) || ts.isIdentifier(arg));
              routes.push({
                method: methodName.toUpperCase() as RouteDef['method'],
                path: firstArg.text,
                file: filePath,
                line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
                handlerSymbol: handlerArg?.getText(sourceFile),
              });
            }
          }
        }
      }
      
      // Detect NestJS-style routes: @Get('path')
      if (ts.isClassDeclaration(node) || ts.isPropertyDeclaration(node) || ts.isMethodDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node) || ts.isParameter(node)) {
        const decorators = ts.getDecorators(node);
        if (decorators && decorators.length > 0) {
          for (const decorator of decorators) {
            if (ts.isCallExpression(decorator.expression)) {
              const decoratorNameNode = decorator.expression.expression;
              const decoratorName = decoratorNameNode.getText(sourceFile);
              const method = decoratorName.toUpperCase();

              if (ROUTE_METHODS.map(m => m.toUpperCase()).includes(method)) {
                const firstArg = decorator.expression.arguments[0];
                let path = '/';
                if (firstArg && ts.isStringLiteral(firstArg)) {
                  path = firstArg.text;
                }
                
                let handlerSymbol: string | undefined;
                if (ts.isMethodDeclaration(node) && node.name) {
                  handlerSymbol = node.name.getText(sourceFile);
                }

                routes.push({
                  method: method as RouteDef['method'],
                  path,
                  file: filePath,
                  line: sourceFile.getLineAndCharacterOfPosition(decorator.getStart(sourceFile)).line + 1,
                  handlerSymbol,
                });
              }
            }
          }
        }
      }


      ts.forEachChild(node, delintNode);
    };

    delintNode(sourceFile);

    return {
      path: filePath,
      language: 'typescript',
      imports,
      functions,
      routes,
      ioSites,
    };
  }
}
