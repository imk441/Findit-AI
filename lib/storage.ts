import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

let connection: DatabaseSync | undefined;
export function database() {
  if (!connection) {
    const dir = process.env.FINDIT_DATA_DIR || join(process.cwd(), '.data');
    mkdirSync(dir, {recursive:true});
    const db = new DatabaseSync(join(dir, 'findit.sqlite'));
    db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS wishlist (id text PRIMARY KEY NOT NULL, owner text NOT NULL, product text NOT NULL, target integer NOT NULL, created integer NOT NULL, details text);
      CREATE UNIQUE INDEX IF NOT EXISTS wishlist_owner_product ON wishlist(owner,product);
      CREATE TABLE IF NOT EXISTS brand_sizes (url text PRIMARY KEY NOT NULL, labels text NOT NULL, checked integer NOT NULL);
    `);
    connection = db;
  }
  const db = connection;
  return {
    prepare(sql: string) {
      const statement = db.prepare(sql);
      return {
        bind(...args: SQLInputValue[]) {
          return {
            run: () => statement.run(...args),
            first: <T>() => statement.get(...args) as T | undefined,
            all: <T>() => ({results: statement.all(...args) as T[]})
          };
        }
      };
    }
  };
}
