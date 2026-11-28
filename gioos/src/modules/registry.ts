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
import type { NotificaPianificata } from '@/lib/notifiche';

import type {
  AzioneRapida,
  DefinizioneModulo,
  RisultatoRicerca,
  Scadenza,
  SezioneModulo,
  WidgetDashboard,
} from './tipi';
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

/** Notifiche locali di tutti i moduli pronti (per la riprogrammazione completa). */
export async function raccogliNotifiche(): Promise<NotificaPianificata[]> {
  const risultati = await Promise.allSettled(
    MODULI.filter((m) => m.pronto && m.programmatoreNotifiche).map((m) =>
      m.programmatoreNotifiche ? m.programmatoreNotifiche() : Promise.resolve([]),
    ),
  );
  return risultati.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

/** Frammenti del riepilogo mattutino di tutti i moduli, nell'ordine del registro. */
export async function raccogliRiepilogo(giorno: Date): Promise<string[]> {
  const risultati = await Promise.allSettled(
    MODULI.filter((m) => m.pronto && m.contributoRiepilogo).map((m) =>
      m.contributoRiepilogo ? m.contributoRiepilogo(giorno) : Promise.resolve(null),
    ),
  );
  return risultati.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []));
}

/** Widget disponibili per la Home (solo dei moduli pronti). */
export function widgetDisponibili(): WidgetDashboard[] {
  return MODULI.filter((m) => m.pronto).flatMap((m) => m.widget ?? []);
}

/** Ricerca su tutti i moduli pronti. */
export async function cercaOvunque(
  testo: string,
): Promise<{ modulo: DefinizioneModulo; risultati: RisultatoRicerca[] }[]> {
  const moduli = MODULI.filter((m) => m.pronto && m.cerca);
  const risultati = await Promise.allSettled(
    moduli.map((m) => (m.cerca ? m.cerca(testo) : Promise.resolve([]))),
  );
  return moduli
    .map((modulo, i) => {
      const r = risultati[i];
      return { modulo, risultati: r && r.status === 'fulfilled' ? r.value : [] };
    })
    .filter((g) => g.risultati.length > 0);
}
