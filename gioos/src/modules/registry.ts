import { moduloAttivita } from './attivita/modulo';
import { moduloCalendario } from './calendario/modulo';
import { moduloDashboard } from './dashboard/modulo';
import { moduloDocumenti } from './documenti/modulo';
import { moduloImpostazioni } from './impostazioni/modulo';
import { moduloFolletto } from './lavoro/folletto/modulo';
import { moduloHirewave } from './lavoro/hirewave/modulo';
import { moduloNote } from './note/modulo';
import { moduloSalute } from './salute/modulo';
import { moduloStudio } from './studio/modulo';
import type { AzioneRapida, DefinizioneModulo, Scadenza, SezioneModulo } from './tipi';
import { moduloAbitudini } from './vita/abitudini/modulo';
import { moduloFinanze } from './vita/finanze/modulo';
import { moduloObiettivi } from './vita/obiettivi/modulo';
import { moduloPersone } from './vita/persone/modulo';

/** Registro di tutti i moduli dell'app, nell'ordine in cui compaiono. */
export const MODULI: readonly DefinizioneModulo[] = [
  moduloDashboard,
  moduloCalendario,
  moduloAttivita,
  moduloFolletto,
  moduloHirewave,
  moduloStudio,
  moduloSalute,
  moduloFinanze,
  moduloPersone,
  moduloAbitudini,
  moduloObiettivi,
  moduloNote,
  moduloDocumenti,
  moduloImpostazioni,
];

export function moduliPerSezione(sezione: SezioneModulo): DefinizioneModulo[] {
  return MODULI.filter((m) => m.sezione === sezione);
}

export function trovaModulo(id: string): DefinizioneModulo | undefined {
  return MODULI.find((m) => m.id === id);
}

/** Ordine delle azioni del pulsante "+" (come da specifica). */
const ORDINE_AZIONI = [
  'evento',
  'task',
  'nota',
  'allenamento',
  'movimento',
  'interazione',
  'studio',
];

export type AzioneRapidaModulo = AzioneRapida & {
  moduloId: string;
  colore: string;
  pronta: boolean;
};

export function azioniRapide(): AzioneRapidaModulo[] {
  const tutte = MODULI.flatMap((m) =>
    (m.azioniRapide ?? []).map((a) => ({
      ...a,
      moduloId: m.id,
      colore: m.colore,
      pronta: m.pronto,
    })),
  );
  return tutte.sort((a, b) => ORDINE_AZIONI.indexOf(a.id) - ORDINE_AZIONI.indexOf(b.id));
}

/** Raccoglie le scadenze di tutti i moduli pronti nell'intervallo dato. */
export async function raccogliScadenze(da: Date, a: Date): Promise<Scadenza[]> {
  const fornitori = MODULI.filter((m) => m.pronto && m.fornitoreScadenze).map((m) =>
    m.fornitoreScadenze ? m.fornitoreScadenze(da, a) : Promise.resolve([]),
  );
  const risultati = await Promise.allSettled(fornitori);
  return risultati
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .sort((x, y) => x.data.localeCompare(y.data));
}
