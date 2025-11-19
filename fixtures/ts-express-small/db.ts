// fixtures/ts-express-small/db.ts
export const db = {
  query: (sql: string) => ({ result: `mock result for: ${sql}` })
};
