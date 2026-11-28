import { addDays, startOfDay } from 'date-fns';

import { leggiImpostazione } from '@/db/impostazioni';
import {
  deduplicaEventi,
  leggiCalendari,
  leggiEventi,
  normalizzaTitolo,
  permessiCalendario,
  type EventoUnito,
} from '@/lib/calendario-device';
import { formatCon } from '@/lib/date';

import type { RisultatoRicerca } from '../tipi';

/** Eventi (deduplicati) dei calendari visibili, senza hook: per riepilogo e ricerca. */
export async function eventiVisibili(da: Date, a: Date): Promise<EventoUnito[]> {
  const permesso = await permessiCalendario.leggi();
  if (!permesso.granted) return [];
  const [calendari, nascosti, unisci] = await Promise.all([
    leggiCalendari(),
    leggiImpostazione('calendariNascosti'),
    leggiImpostazione('unisciDuplicatiCalendario'),
  ]);
  const visibili = calendari.filter((c) => !nascosti.includes(c.id));
  const eventi = await leggiEventi(
    visibili.map((c) => c.id),
    da,
    a,
  );
  return deduplicaEventi(
    eventi,
    new Set(visibili.filter((c) => c.modificabile).map((c) => c.id)),
    unisci,
  );
}

export async function contaEventiDelGiorno(giorno: Date): Promise<number> {
  const da = startOfDay(giorno);
  const a = addDays(da, 1);
  const eventi = await eventiVisibili(da, a);
  return eventi.filter((e) => e.inizio < a && (e.fine > da || e.inizio >= da)).length;
}

/** Ricerca negli eventi degli ultimi e dei prossimi 90 giorni. */
export async function cercaEventi(testo: string): Promise<RisultatoRicerca[]> {
  const q = normalizzaTitolo(testo);
  const oggi = startOfDay(new Date());
  const eventi = await eventiVisibili(addDays(oggi, -90), addDays(oggi, 91));
  return eventi
    .filter((e) => normalizzaTitolo(`${e.titolo} ${e.luogo} ${e.note}`).includes(q))
    .slice(0, 30)
    .map((e) => ({
      chiave: `evento:${e.chiave}`,
      titolo: e.titolo || '(senza titolo)',
      sottotitolo: formatCon(e.inizio, e.tuttoIlGiorno ? 'EEE d MMM yyyy' : 'EEE d MMM yyyy HH:mm'),
      rotta: `/calendario/evento?chiave=${encodeURIComponent(e.chiave)}`,
    }));
}
