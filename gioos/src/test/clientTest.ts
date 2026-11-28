/**
 * Database SQLite reale per i test (node:sqlite in memoria), con la stessa interfaccia
 * di src/db/client.ts: `db` (drizzle) e `sqlite` (sottoinsieme dell'API di expo-sqlite).
 * Viene usato al posto di @/db/client tramite jest.setup.ts.
 */
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import migrations from '@/db/migrations/migrations';
import * as schema from '@/db/schema';

export const NOME_DATABASE = 'gioos-test.db';

let nativo = new DatabaseSync(':memory:');

function applicaMigrazioni(d: DatabaseSync): void {
  for (const voce of migrations.journal.entries) {
    const chiave = `m${String(voce.idx).padStart(4, '0')}` as keyof typeof migrations.migrations;
    for (const istruzione of migrations.migrations[chiave].split('--> statement-breakpoint')) {
      if (istruzione.trim()) d.exec(istruzione);
    }
  }
}
applicaMigrazioni(nativo);

/** Ricrea un database vuoto e migrato (da chiamare in beforeEach). */
export function azzeraDatabaseTest(): void {
  nativo.close();
  nativo = new DatabaseSync(':memory:');
  applicaMigrazioni(nativo);
}

type Parametri = SQLInputValue[];

const valori = (p: unknown[] | undefined): Parametri =>
  (p ?? []).map((v) => (typeof v === 'boolean' ? (v ? 1 : 0) : (v as SQLInputValue)));

export const db = drizzle(
  async (sql, params, method) => {
    const stmt = nativo.prepare(sql);
    const p = valori(params);
    if (method === 'run') {
      stmt.run(...p);
      return { rows: [] };
    }
    stmt.setReturnArrays(true);
    if (method === 'get') {
      const riga = stmt.get(...p) as unknown[] | undefined;
      return { rows: riga ?? [] } as { rows: unknown[] };
    }
    return { rows: stmt.all(...p) as unknown as unknown[][] };
  },
  { schema },
);

export const sqlite = {
  execSync(sql: string): void {
    nativo.exec(sql);
  },
  async execAsync(sql: string): Promise<void> {
    nativo.exec(sql);
  },
  async runAsync(
    sql: string,
    params: unknown[] = [],
  ): Promise<{ changes: number; lastInsertRowId: number }> {
    const r = nativo.prepare(sql).run(...valori(params));
    return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
  },
  async getAllAsync<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    return nativo.prepare(sql).all(...valori(params)) as T[];
  },
  async getFirstAsync<T>(sql: string, params: unknown[] = []): Promise<T | null> {
    return (nativo.prepare(sql).get(...valori(params)) as T | undefined) ?? null;
  },
  async withTransactionAsync(fn: () => Promise<void>): Promise<void> {
    nativo.exec('BEGIN');
    try {
      await fn();
      nativo.exec('COMMIT');
    } catch (e) {
      nativo.exec('ROLLBACK');
      throw e;
    }
  },
};
