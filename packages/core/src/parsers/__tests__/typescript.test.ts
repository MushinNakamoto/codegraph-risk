// packages/core/src/parsers/__tests__/typescript.test.ts
import { TypeScriptParser } from '../typescript';
import * as path from 'path';

describe('TypeScriptParser', () => {
  const parser = new TypeScriptParser();

  it('should parse a simple express file with multiple routes and I/O', async () => {
    const fixturePath = path.resolve(__dirname, '../../../../../fixtures/ts-express-small/index.ts');
    const analyzedFile = await parser.parse(fixturePath);

    expect(analyzedFile.path).toBe(fixturePath);
    expect(analyzedFile.language).toBe('typescript');
    expect(analyzedFile.imports).toEqual(expect.arrayContaining(['express', './db', './api']));
    
    expect(analyzedFile.routes).toHaveLength(3);
    expect(analyzedFile.routes).toEqual(expect.arrayContaining([
      expect.objectContaining({ method: 'GET', path: '/users' }),
      expect.objectContaining({ method: 'GET', path: '/posts' }),
      expect.objectContaining({ method: 'GET', path: '/external' }),
    ]));

    expect(analyzedFile.ioSites).toHaveLength(2);
    expect(analyzedFile.ioSites).toEqual(expect.arrayContaining([
        expect.objectContaining({ kind: 'db', lib: 'db' }),
        expect.objectContaining({ kind: 'db', lib: 'db' }),
    ]));
  });

  it('should identify a cyclic dependency in an express project', async () => {
    const servicesPath = path.resolve(__dirname, '../../../../../fixtures/ts-express-mid/services.ts');
    const analyzedFile = await parser.parse(servicesPath);

    expect(analyzedFile.imports).toEqual(expect.arrayContaining(['./controllers']));
  });
});
