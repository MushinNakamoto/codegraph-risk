export type Language = 'typescript' | 'python' | 'go';

export interface FunctionDef {
  name: string;
  startLine: number;
  endLine: number;
  loc: number;
  isMethod?: boolean;
  exported?: boolean;
}

export interface IOCallSite {
  kind: 'http' | 'db' | 'cache' | 'fs' | 'queue';
  lib: string; // e.g., axios | fetch | pg | mongoose | requests | sqlalchemy
  file: string;
  line: number;
}

export interface RouteDef {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'ANY';
  path: string; // '/login', '/orders/:id'
  file: string;
  line: number;
  handlerSymbol?: string;
}

export interface AnalyzedFile {
  path: string;
  language: Language;
  imports: string[];
  functions: FunctionDef[];
  routes?: RouteDef[];
  ioSites?: IOCallSite[];
}

