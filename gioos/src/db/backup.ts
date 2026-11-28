/**
 * Lettura e sostituzione completa del database per il backup.
 * Usa l'API SQL di base (`sqlite`) e lavora sui valori grezzi delle righe.
 */
import { SCHEMA_VERSION } from './migrations/migrations';
import { sqlite } from './client';
import { TABELLE, type NomeTabella } from './schema';

import {
  FORMATO_BACKUP,
  type DocumentoBackup,
  type FileBackup,
  type Riga,
  type Tabelle,
} from '@/lib/backup';

const NOMI = Object.keys(TABELLE) as NomeTabella[];

/** Impostazioni legate a questo telefono: non vengono sovrascritte da un import. */
export const CHIAVI_DEL_DISPOSITIVO = [
  'cartellaBackup',
  'bloccoAttivo',
  'bloccoMinuti',
  'ultimoBackup',
  'timerStudio',
];

/** Tutte le tabelle, compresi i record cancellati logicamente. */
export async function leggiTutteLeTabelle(): Promise<Tabelle> {
  const tabelle: Tabelle = {};
  for (const t of NOMI) tabelle[t] = await sqlite.getAllAsync<Riga>(`SELECT * FROM ${t}`);
  return tabelle;
}

export async function creaBackup(
  leggiDocumento: (percorso: string) => Promise<string | null>,
): Promise<FileBackup> {
  const tabelle = await leggiTutteLeTabelle();
  const documenti: DocumentoBackup[] = [];
  for (const d of tabelle.documents ?? []) {
    const percorso = typeof d.percorsoFile === 'string' ? d.percorsoFile : null;
    if (!percorso) continue;
    const base64 = await leggiDocumento(percorso);
    if (base64 !== null) documenti.push({ percorso, base64 });
  }
  return {
    app: 'GioOS',
    formato: FORMATO_BACKUP,
    schemaVersion: SCHEMA_VERSION,
    creatoIl: new Date().toISOString(),
    tabelle,
    documenti,
  };
}

type ValoreSql = string | number | null;

function inSql(v: unknown): ValoreSql {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number' || typeof v === 'string') return v;
  return JSON.stringify(v);
}

async function colonne(tabella: string): Promise<Set<string>> {
  const info = await sqlite.getAllAsync<{ name: string }>(`PRAGMA table_info(${tabella})`);
  return new Set(info.map((c) => c.name));
}

/** Sostituisce l'intero contenuto del database con quello del backup (già validato e migrato). */
export async function sostituisciDatabase(backup: FileBackup): Promise<void> {
  const daMantenere = await sqlite.getAllAsync<Riga>(
    `SELECT * FROM settings WHERE chiave IN (${CHIAVI_DEL_DISPOSITIVO.map(() => '?').join(',')})`,
    CHIAVI_DEL_DISPOSITIVO,
  );
  const colonnePer = new Map<string, Set<string>>();
  for (const t of NOMI) colonnePer.set(t, await colonne(t));

  await sqlite.withTransactionAsync(async () => {
    for (const t of NOMI) await sqlite.runAsync(`DELETE FROM ${t}`);
    for (const t of NOMI) {
      const ammesse = colonnePer.get(t) ?? new Set<string>();
      let righe = backup.tabelle[t] ?? [];
      if (t === 'settings')
        righe = righe.filter((r) => !CHIAVI_DEL_DISPOSITIVO.includes(String(r.chiave)));
      for (const r of righe) {
        const chiavi = Object.keys(r).filter((k) => ammesse.has(k) && r[k] !== undefined);
        if (chiavi.length === 0) continue;
        await sqlite.runAsync(
          `INSERT INTO ${t} (${chiavi.map((k) => `"${k}"`).join(', ')}) VALUES (${chiavi.map(() => '?').join(', ')})`,
          chiavi.map((k) => inSql(r[k])),
        );
      }
    }
    for (const r of daMantenere) {
      const chiavi = Object.keys(r);
      await sqlite.runAsync(
        `INSERT INTO settings (${chiavi.map((k) => `"${k}"`).join(', ')}) VALUES (${chiavi.map(() => '?').join(', ')})`,
        chiavi.map((k) => inSql(r[k])),
      );
    }
  });
}

/** Numero di righe per tabella (per l'anteprima prima dell'import). */
export function conteggiBackup(
  b: FileBackup,
): { tabella: string; righe: number; cancellate: number }[] {
  return Object.entries(b.tabelle)
    .filter(([t]) => NOMI.includes(t as NomeTabella))
    .map(([tabella, righe]) => ({
      tabella,
      righe: righe.length,
      cancellate: righe.filter((r) => r.deletedAt !== null && r.deletedAt !== undefined).length,
    }));
}
