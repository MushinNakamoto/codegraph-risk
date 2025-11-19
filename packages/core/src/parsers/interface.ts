import { AnalyzedFile } from '../models/code';

export interface Parser {
  canParse(path: string): boolean;
  parse(filePath: string): Promise<AnalyzedFile>;
}
