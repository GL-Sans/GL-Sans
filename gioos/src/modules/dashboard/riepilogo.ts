import { addDays, isSameDay } from 'date-fns';

import { leggiImpostazione } from '@/db/impostazioni';
import { aGiornoISO, formatCon } from '@/lib/date';
import type { NotificaPianificata } from '@/lib/notifiche';
import { raccogliRiepilogo } from '@/modules/registry';

export const GIORNI_RIEPILOGO = 7;

/** Testo del riepilogo: "Oggi: 3 eventi, 2 task, senti Marco". */
export function testoRiepilogo(
  giorno: Date,
  frammenti: string[],
  adesso: Date = new Date(),
): string {
  const quando = isSameDay(giorno, adesso)
    ? 'Oggi'
    : isSameDay(giorno, addDays(adesso, 1))
      ? 'Domani'
      : formatCon(giorno, 'EEEE').replace(/^./, (c) => c.toUpperCase());
  return frammenti.length === 0
    ? `${quando}: nessun impegno in programma`
    : `${quando}: ${frammenti.join(', ')}`;
}

/** Notifiche del riepilogo mattutino per i prossimi giorni (ricalcolate a ogni apertura). */
export async function notificheRiepilogo(): Promise<NotificaPianificata[]> {
  const [attivo, orario] = await Promise.all([
    leggiImpostazione('riepilogoMattutino'),
    leggiImpostazione('orarioRiepilogo'),
  ]);
  if (!attivo) return [];
  const [h, m] = orario.split(':').map(Number);
  const risultato: NotificaPianificata[] = [];
  const adesso = new Date();
  for (let i = 0; i < GIORNI_RIEPILOGO; i++) {
    const giorno = addDays(adesso, i);
    const quando = new Date(giorno);
    quando.setHours(h ?? 7, m ?? 30, 0, 0);
    if (quando <= adesso) continue;
    const frammenti = await raccogliRiepilogo(quando);
    risultato.push({
      id: `riepilogo:${aGiornoISO(quando)}`,
      titolo: 'Buongiorno Giorgio',
      corpo: testoRiepilogo(quando, frammenti, quando),
      data: quando,
      url: '/',
    });
  }
  return risultato;
}
