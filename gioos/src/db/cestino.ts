import { addDatabaseChangeListener } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { eliminaDallArchivio } from '@/lib/archivio';
import { adessoISO } from '@/lib/date';

import { sqlite } from './client';
import type { NomeTabella } from './schema';

/** Come descrivere nel cestino un record di ogni tabella. */
export const DESCRIZIONE_TABELLE: Record<NomeTabella, { nome: string; etichetta: string }> = {
  tasks: { nome: 'Attività', etichetta: 'titolo' },
  notes: { nome: 'Note', etichetta: 'titolo' },
  folders: { nome: 'Cartelle', etichetta: 'nome' },
  documents: { nome: 'Documenti', etichetta: 'nome' },
  folletto_clients: { nome: 'Clienti Folletto', etichetta: 'nome' },
  folletto_appointments: { nome: 'Appuntamenti Folletto', etichetta: 'dataOra' },
  hirewave_items: { nome: 'HireWave', etichetta: 'titolo' },
  exams: { nome: 'Concorsi', etichetta: 'nome' },
  study_sessions: { nome: 'Sessioni di studio', etichetta: 'materia' },
  quiz_results: { nome: 'Risultati quiz', etichetta: 'materia' },
  workouts: { nome: 'Allenamenti', etichetta: 'data' },
  workout_templates: { nome: 'Template allenamento', etichetta: 'nome' },
  physical_tests: { nome: 'Test fisici', etichetta: 'nome' },
  meals: { nome: 'Pasti', etichetta: 'descrizione' },
  sleep: { nome: 'Sonno', etichetta: 'data' },
  body: { nome: 'Peso', etichetta: 'data' },
  transactions: { nome: 'Movimenti', etichetta: 'categoria' },
  budgets: { nome: 'Budget', etichetta: 'categoria' },
  savings_goals: { nome: 'Obiettivi di risparmio', etichetta: 'nome' },
  people: { nome: 'Persone', etichetta: 'nome' },
  interactions: { nome: 'Interazioni', etichetta: 'data' },
  habits: { nome: 'Abitudini', etichetta: 'nome' },
  habit_logs: { nome: 'Registro abitudini', etichetta: 'data' },
  goals: { nome: 'Obiettivi', etichetta: 'titolo' },
  settings: { nome: 'Impostazioni', etichetta: 'chiave' },
};

const NOMI_TABELLE = Object.keys(DESCRIZIONE_TABELLE) as NomeTabella[];

export type ElementoCestino = {
  tabella: NomeTabella;
  id: string;
  etichetta: string;
  deletedAt: string;
};

/** Cancellazione logica: il record finisce nel cestino. */
export async function spostaNelCestino(tabella: NomeTabella, id: string): Promise<void> {
  const adesso = adessoISO();
  await sqlite.runAsync(`UPDATE ${tabella} SET deletedAt = ?, updatedAt = ? WHERE id = ?`, [
    adesso,
    adesso,
    id,
  ]);
}

export async function ripristina(tabella: NomeTabella, id: string): Promise<void> {
  await sqlite.runAsync(`UPDATE ${tabella} SET deletedAt = NULL, updatedAt = ? WHERE id = ?`, [
    adessoISO(),
    id,
  ]);
}

export async function eliminaDefinitivamente(tabella: NomeTabella, id: string): Promise<void> {
  const file =
    tabella === 'documents'
      ? await sqlite.getAllAsync<{ percorsoFile: string }>(
          'SELECT percorsoFile FROM documents WHERE id = ? AND deletedAt IS NOT NULL',
          [id],
        )
      : [];
  await sqlite.runAsync(`DELETE FROM ${tabella} WHERE id = ? AND deletedAt IS NOT NULL`, [id]);
  for (const f of file) eliminaDallArchivio(f.percorsoFile);
}

export async function svuotaCestino(): Promise<number> {
  let totale = 0;
  const file = await sqlite.getAllAsync<{ percorsoFile: string }>(
    'SELECT percorsoFile FROM documents WHERE deletedAt IS NOT NULL',
  );
  await sqlite.withTransactionAsync(async () => {
    for (const tabella of NOMI_TABELLE) {
      const r = await sqlite.runAsync(`DELETE FROM ${tabella} WHERE deletedAt IS NOT NULL`);
      totale += r.changes;
    }
  });
  for (const f of file) eliminaDallArchivio(f.percorsoFile);
  return totale;
}

export async function elencoCestino(): Promise<ElementoCestino[]> {
  const parti = NOMI_TABELLE.map(
    (t) =>
      `SELECT '${t}' AS tabella, id, CAST(${DESCRIZIONE_TABELLE[t].etichetta} AS TEXT) AS etichetta, deletedAt FROM ${t} WHERE deletedAt IS NOT NULL`,
  );
  return sqlite.getAllAsync<ElementoCestino>(
    `${parti.join(' UNION ALL ')} ORDER BY deletedAt DESC`,
  );
}

/** Conteggio dei record attivi (non cancellati) per tabella. */
export async function conteggiTabelle(): Promise<Record<NomeTabella, number>> {
  const parti = NOMI_TABELLE.map(
    (t) => `SELECT '${t}' AS tabella, COUNT(*) AS n FROM ${t} WHERE deletedAt IS NULL`,
  );
  const righe = await sqlite.getAllAsync<{ tabella: NomeTabella; n: number }>(
    parti.join(' UNION ALL '),
  );
  const risultato = Object.fromEntries(NOMI_TABELLE.map((t) => [t, 0])) as Record<
    NomeTabella,
    number
  >;
  for (const r of righe) risultato[r.tabella] = r.n;
  return risultato;
}

/** Esegue `carica` all'avvio e ogni volta che una qualsiasi tabella cambia. */
export function useDatiDb<T>(
  carica: () => Promise<T>,
  iniziale: T,
): { dati: T; errore: Error | null; ricarica: () => void } {
  const [dati, setDati] = useState<T>(iniziale);
  const [errore, setErrore] = useState<Error | null>(null);
  const ricarica = useCallback(() => {
    carica()
      .then((d) => {
        setDati(d);
        setErrore(null);
      })
      .catch((e: unknown) => setErrore(e instanceof Error ? e : new Error(String(e))));
  }, [carica]);
  useEffect(() => {
    ricarica();
    const sub = addDatabaseChangeListener(() => ricarica());
    return () => sub.remove();
  }, [ricarica]);
  return { dati, errore, ricarica };
}
