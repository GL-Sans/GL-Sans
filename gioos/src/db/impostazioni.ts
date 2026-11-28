import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { adessoISO } from '@/lib/date';
import { TIMER_FERMO, type StatoTimer } from '@/lib/timer';
import { uuid } from '@/lib/uuid';

import { db } from './client';
import { settings } from './schema';

export type PreferenzaTema = 'scuro' | 'chiaro' | 'sistema';

/** Tutte le impostazioni dell'app con il loro tipo e valore predefinito. */
export type Impostazioni = {
  tema: PreferenzaTema;
  /** Percentuale imponibile della provvigione Folletto (78 = 78%). */
  follettoImponibilePct: number;
  /** Aliquota della ritenuta d'acconto Folletto (23 = 23%). */
  follettoRitenutaPct: number;
  obiettivoAllenamentiSettimanali: number;
  /** Id dei calendari del telefono nascosti nell'app (i nuovi calendari sono visibili). */
  calendariNascosti: string[];
  calendarioPredefinito: string | null;
  coloriCalendari: Record<string, string>;
  unisciDuplicatiCalendario: boolean;
  ultimoBackup: string | null;
  cartellaBackup: string | null;
  /** Errore dell'ultimo backup automatico (null se andato a buon fine). */
  erroreBackupAutomatico: string | null;
  bloccoAttivo: boolean;
  riepilogoMattutino: boolean;
  /** "HH:mm" */
  orarioRiepilogo: string;
  notificaPersoneSera: boolean;
  orarioSerale: string;
  /** Timer di studio in corso (sopravvive a background e chiusura). */
  timerStudio: StatoTimer;
  categorieEntrata: string[];
  categorieUscita: string[];
  conti: string[];
  /** Ordine e visibilità dei widget della Home. */
  widgetDashboard: { id: string; visibile: boolean }[];
  bloccoMinuti: number;
};

export const PREDEFINITE: Impostazioni = {
  tema: 'scuro',
  follettoImponibilePct: 78,
  follettoRitenutaPct: 23,
  obiettivoAllenamentiSettimanali: 3,
  calendariNascosti: [],
  calendarioPredefinito: null,
  coloriCalendari: {},
  unisciDuplicatiCalendario: true,
  ultimoBackup: null,
  cartellaBackup: null,
  erroreBackupAutomatico: null,
  bloccoAttivo: false,
  riepilogoMattutino: false,
  orarioRiepilogo: '07:30',
  notificaPersoneSera: false,
  orarioSerale: '20:30',
  timerStudio: TIMER_FERMO,
  categorieEntrata: ['Stipendio', 'Provvigioni', 'Rimborsi', 'Regali', 'Altro'],
  categorieUscita: [
    'Spesa',
    'Casa',
    'Bollette',
    'Trasporti',
    'Ristoranti',
    'Svago',
    'Salute',
    'Studio',
    'Abbigliamento',
    'Altro',
  ],
  conti: ['Conto corrente', 'Carta', 'Contanti'],
  widgetDashboard: [],
  bloccoMinuti: 5,
};

export type ChiaveImpostazione = keyof Impostazioni;

function decodifica<K extends ChiaveImpostazione>(
  chiave: K,
  grezzo: string | undefined,
): Impostazioni[K] {
  if (grezzo === undefined) return PREDEFINITE[chiave];
  try {
    return JSON.parse(grezzo) as Impostazioni[K];
  } catch {
    return PREDEFINITE[chiave];
  }
}

export async function leggiImpostazione<K extends ChiaveImpostazione>(
  chiave: K,
): Promise<Impostazioni[K]> {
  const righe = await db.select().from(settings).where(eq(settings.chiave, chiave)).limit(1);
  const riga = righe[0];
  return decodifica(chiave, riga && riga.deletedAt === null ? riga.valore : undefined);
}

export async function salvaImpostazione<K extends ChiaveImpostazione>(
  chiave: K,
  valore: Impostazioni[K],
): Promise<void> {
  const adesso = adessoISO();
  const testo = JSON.stringify(valore);
  await db
    .insert(settings)
    .values({ id: uuid(), chiave, valore: testo, createdAt: adesso, updatedAt: adesso })
    .onConflictDoUpdate({
      target: settings.chiave,
      set: { valore: testo, updatedAt: adesso, deletedAt: null },
    });
}

/** Hook reattivo con stato di caricamento: `pronto` è false finché la prima lettura non è finita. */
export function useImpostazioneStato<K extends ChiaveImpostazione>(
  chiave: K,
): { valore: Impostazioni[K]; pronto: boolean } {
  const { data, updatedAt, error } = useLiveQuery(
    db.select().from(settings).where(eq(settings.chiave, chiave)).limit(1),
    [chiave],
  );
  const riga = data[0];
  const grezzo = riga && riga.deletedAt === null ? riga.valore : undefined;
  // Decodifica solo quando il testo salvato cambia: così liste e oggetti restano lo stesso
  // riferimento tra un render e l'altro (evita ricaricamenti a catena negli hook che li usano).
  const valore = useMemo(() => decodifica(chiave, grezzo), [chiave, grezzo]);
  return { valore, pronto: updatedAt !== undefined || error !== undefined };
}

/** Hook reattivo: restituisce il valore corrente e si aggiorna quando cambia. */
export function useImpostazione<K extends ChiaveImpostazione>(chiave: K): Impostazioni[K] {
  return useImpostazioneStato(chiave).valore;
}
