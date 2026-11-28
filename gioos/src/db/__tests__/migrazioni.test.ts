/**
 * Verifica che le migrazioni generate creino davvero tutte le tabelle dello schema.
 * Usa il modulo SQLite integrato in Node (node:sqlite, Node 22+).
 */
import { getTableConfig } from 'drizzle-orm/sqlite-core';
import { DatabaseSync } from 'node:sqlite';

import migrations, { SCHEMA_VERSION } from '../migrations/migrations';
import { TABELLE } from '../schema';

function databaseMigrato(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  for (const voce of migrations.journal.entries) {
    const chiave = `m${String(voce.idx).padStart(4, '0')}` as keyof typeof migrations.migrations;
    const sqlText = migrations.migrations[chiave];
    for (const istruzione of sqlText.split('--> statement-breakpoint')) {
      if (istruzione.trim()) db.exec(istruzione);
    }
  }
  return db;
}

describe('migrazioni del database', () => {
  it('la versione dello schema corrisponde al numero di migrazioni', () => {
    expect(SCHEMA_VERSION).toBe(migrations.journal.entries.length);
  });

  it('crea tutte le tabelle con i campi comuni', () => {
    const db = databaseMigrato();
    for (const [nome, tabella] of Object.entries(TABELLE)) {
      expect(getTableConfig(tabella).name).toBe(nome);
      const colonne = (db.prepare(`PRAGMA table_info(${nome})`).all() as { name: string }[]).map(
        (c) => c.name,
      );
      expect(colonne).toEqual(
        expect.arrayContaining(['id', 'createdAt', 'updatedAt', 'deletedAt']),
      );
      const configurate = getTableConfig(tabella).columns.map((c) => c.name);
      expect(colonne.sort()).toEqual([...configurate].sort());
    }
  });

  it('imposta createdAt/updatedAt in ISO e i default JSON', () => {
    const db = databaseMigrato();
    db.prepare(`INSERT INTO tasks (id, titolo, area) VALUES ('a', 'Prova', 'personale')`).run();
    const riga = db.prepare(`SELECT * FROM tasks WHERE id = 'a'`).get() as Record<string, unknown>;
    expect(riga.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(riga.checklist).toBe('[]');
    expect(riga.stato).toBe('da_fare');
    expect(riga.priorita).toBe('media');
    expect(riga.deletedAt).toBeNull();
  });

  it('impedisce due registrazioni della stessa abitudine nello stesso giorno', () => {
    const db = databaseMigrato();
    db.prepare(`INSERT INTO habit_logs (id, habitId, data) VALUES ('1', 'h', '2026-11-28')`).run();
    expect(() =>
      db
        .prepare(`INSERT INTO habit_logs (id, habitId, data) VALUES ('2', 'h', '2026-11-28')`)
        .run(),
    ).toThrow(/UNIQUE/);
  });

  it('ha una sola riga per chiave nelle impostazioni', () => {
    const db = databaseMigrato();
    db.prepare(`INSERT INTO settings (id, chiave, valore) VALUES ('1', 'tema', '"scuro"')`).run();
    db.prepare(
      `INSERT INTO settings (id, chiave, valore) VALUES ('2', 'tema', '"chiaro"')
       ON CONFLICT(chiave) DO UPDATE SET valore = excluded.valore`,
    ).run();
    const righe = db.prepare(`SELECT valore FROM settings`).all() as { valore: string }[];
    expect(righe).toEqual([{ valore: '"chiaro"' }]);
  });
});
