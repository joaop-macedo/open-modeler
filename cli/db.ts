/**
 * Live PostgreSQL access for the command line. Uses the `pg` driver, which is loaded only when
 * a db-* command runs: every other command keeps working without it.
 */
import process from 'node:process';
import type { Query, Row } from '../src/core/pgcatalog';

export interface Db {
  query: Query;
  /** Runs a script of several statements in one transaction. Rolls back on the first error. */
  runScript(sql: string, searchPath?: string): Promise<void>;
  close(): Promise<void>;
}

export class DbError extends Error {}

export async function connect(url: string | undefined): Promise<Db> {
  const target = url ?? process.env.MODELER_DB_URL;
  if (!target && !process.env.PGHOST && !process.env.PGDATABASE) {
    throw new DbError('No database given. Set MODELER_DB_URL (or the PG* variables), or pass --url postgres://user@host:5432/dbname.');
  }
  let pg: typeof import('pg');
  try {
    const mod = await import('pg');
    pg = ((mod as unknown as { default?: typeof import('pg') }).default ?? mod) as typeof import('pg');
  } catch {
    throw new DbError('The PostgreSQL driver is not installed. Run "npm install pg" in the folder that holds open-modeler.mjs.');
  }
  const client = new pg.Client(target ? { connectionString: target } : {});
  try {
    await client.connect();
  } catch (err) {
    // The message of the driver never contains the password; the URL is not echoed.
    throw new DbError(`Cannot connect to PostgreSQL: ${(err as Error).message}`);
  }
  return {
    query: async (sql, params) => (await client.query(sql, params as unknown[])).rows as Row[],
    async runScript(sql, searchPath) {
      await client.query('BEGIN');
      try {
        if (searchPath) await client.query(`SET LOCAL search_path TO "${searchPath.replace(/"/g, '""')}"`);
        await client.query(sql);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw new DbError(`The script failed and was rolled back: ${(err as Error).message}`);
      }
    },
    close: () => client.end(),
  };
}
