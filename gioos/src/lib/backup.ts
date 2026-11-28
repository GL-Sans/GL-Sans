import { format } from 'date-fns';
import { z } from 'zod';

import { SCHEMA_VERSION } from '@/db/migrations/migrations';

/** Versione del formato del file di backup (indipendente dalla versione dello schema). */
export const FORMATO_BACKUP = 1;

export type Riga = Record<string, unknown>;
export type Tabelle = Record<string, Riga[]>;
export type DocumentoBackup = { percorso: string; base64: string };

export type FileBackup = {
  app: 'GioOS';
  formato: number;
  schemaVersion: number;
  creatoIl: string;
  tabelle: Tabelle;
  documenti: DocumentoBackup[];
};

export const schemaBackup = z
  .object({
    app: z.literal('GioOS', { error: 'Non è un backup di GioOS' }),
    formato: z.number().int().min(1),
    schemaVersion: z.number().int().min(1),
    creatoIl: z.string(),
    tabelle: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
    documenti: z.array(
      z.object({
        percorso: z.string().regex(/^archivio\/[^/\\]+$/, 'Percorso documento non valido'),
        base64: z.string(),
      }),
    ),
  })
  .superRefine((b, ctx) => {
    if (b.formato > FORMATO_BACKUP)
      ctx.addIssue({
        code: 'custom',
        message: 'Formato del backup più recente di questa versione di GioOS: aggiorna l’app',
      });
    if (b.schemaVersion > SCHEMA_VERSION)
      ctx.addIssue({
        code: 'custom',
        message: 'Backup creato da una versione più recente di GioOS: aggiorna l’app',
      });
    for (const [tabella, righe] of Object.entries(b.tabelle)) {
      if (righe.some((r) => typeof r.id !== 'string' || r.id.length === 0))
        ctx.addIssue({ code: 'custom', message: `Righe senza id nella tabella ${tabella}` });
    }
  });

/**
 * Migrazioni dei dati di un backup: la chiave è la versione di partenza.
 * Ogni nuova migrazione dello schema che cambia i dati va aggiunta qui (c'è un test che lo verifica).
 * I valori sono quelli grezzi di SQLite (booleani come 0/1, JSON come testo).
 */
export const MIGRAZIONI_BACKUP: Record<number, (t: Tabelle) => Tabelle> = {
  // 1 → 2: tasks.notifica
  1: (t) => ({ ...t, tasks: (t.tasks ?? []).map((r) => ({ notifica: 0, ...r })) }),
  // 2 → 3: hirewave_items.fatto e .contatto
  2: (t) => ({
    ...t,
    hirewave_items: (t.hirewave_items ?? []).map((r) => ({ fatto: 0, contatto: '', ...r })),
  }),
};

export function migraBackup(b: FileBackup): FileBackup {
  let tabelle = b.tabelle;
  for (let v = b.schemaVersion; v < SCHEMA_VERSION; v++) {
    const m = MIGRAZIONI_BACKUP[v];
    if (!m) throw new Error(`Migrazione del backup dalla versione ${v} mancante`);
    tabelle = m(tabelle);
  }
  return { ...b, tabelle, schemaVersion: SCHEMA_VERSION };
}

/** Valida, eventualmente migra, e restituisce il backup pronto da importare. */
export function interpretaBackup(dati: unknown): FileBackup {
  const esito = schemaBackup.safeParse(dati);
  if (!esito.success)
    throw new Error(esito.error.issues[0]?.message ?? 'File di backup non valido');
  return migraBackup(esito.data as FileBackup);
}

export function nomeFileBackup(quando: Date, cifrato: boolean): string {
  return `gioos-backup-${format(quando, 'yyyy-MM-dd-HHmm')}.${cifrato ? 'gioos' : 'json'}`;
}

const RE_BACKUP = /^gioos-backup-\d{4}-\d{2}-\d{2}-\d{4}\.(json|gioos)$/;

/** Nomi dei backup da cancellare per tenere solo gli ultimi `tenere`. */
export function backupDaEliminare(nomi: string[], tenere = 5): string[] {
  return nomi
    .filter((n) => RE_BACKUP.test(n))
    .sort()
    .reverse()
    .slice(tenere);
}

export function backupNecessario(
  ultimo: string | null,
  adesso: Date = new Date(),
  giorni = 7,
): boolean {
  if (!ultimo) return true;
  return adesso.getTime() - new Date(ultimo).getTime() >= giorni * 86400000;
}

export function giorniDalBackup(ultimo: string | null, adesso: Date = new Date()): number | null {
  if (!ultimo) return null;
  return Math.floor((adesso.getTime() - new Date(ultimo).getTime()) / 86400000);
}
