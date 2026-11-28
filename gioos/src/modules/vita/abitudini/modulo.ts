import { addDays } from 'date-fns';
import { Repeat } from 'lucide-react-native';

import { fattiQuestaSettimana } from '@/lib/abitudini';
import { aGiornoISO } from '@/lib/date';
import type { NotificaPianificata } from '@/lib/notifiche';

import type { DefinizioneModulo } from '../../tipi';
import { abitudiniConRegistri } from './dati';
import { WidgetAbitudini } from './WidgetAbitudini';

/** Promemoria per i prossimi 7 giorni, saltando i giorni già fatti (e le settimane già completate). */
async function notificheAbitudini(): Promise<NotificaPianificata[]> {
  const { abitudini, giorni } = await abitudiniConRegistri();
  const adesso = new Date();
  const risultato: NotificaPianificata[] = [];
  for (const a of abitudini) {
    if (!a.attiva || !a.orarioPromemoria) continue;
    const [h, m] = a.orarioPromemoria.split(':').map(Number);
    const fatti = giorni.get(a.id) ?? [];
    for (let i = 0; i < 7; i++) {
      const quando = addDays(adesso, i);
      quando.setHours(h ?? 21, m ?? 0, 0, 0);
      const chiave = aGiornoISO(quando);
      if (quando <= adesso || fatti.includes(chiave)) continue;
      if (
        a.frequenza === 'settimanale' &&
        fattiQuestaSettimana(fatti, quando) >= (a.obiettivoSettimanale ?? 1)
      )
        continue;
      risultato.push({
        id: `abitudine:${a.id}:${chiave}`,
        titolo: a.nome,
        corpo: 'Ricordati la tua abitudine di oggi.',
        data: quando,
        url: `/abitudini/${a.id}`,
      });
    }
  }
  return risultato;
}

export const moduloAbitudini: DefinizioneModulo = {
  id: 'abitudini',
  nome: 'Abitudini',
  descrizione: 'Tracker, streak e promemoria',
  icona: Repeat,
  colore: '#F97316',
  area: 'personale',
  sezione: 'schede',
  rotta: '/abitudini',
  pronto: true,
  widget: [{ id: 'abitudini', nome: 'Abitudini di oggi', componente: WidgetAbitudini }],
  programmatoreNotifiche: notificheAbitudini,
};
