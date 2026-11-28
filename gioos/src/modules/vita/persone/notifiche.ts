import { addDays } from 'date-fns';

import { leggiImpostazione } from '@/db/impostazioni';
import { aGiornoISO } from '@/lib/date';
import type { NotificaPianificata } from '@/lib/notifiche';
import { daSentire, ordinaDaSentire, prossimoCompleanno } from '@/lib/persone';

import { tuttePersone } from './dati';

/** Notifica serale con chi sentire (prossimi 7 giorni) e notifiche dei compleanni alle 9:00. */
export async function notifichePersone(): Promise<NotificaPianificata[]> {
  const [persone, serale, orario] = await Promise.all([
    tuttePersone(),
    leggiImpostazione('notificaPersoneSera'),
    leggiImpostazione('orarioSerale'),
  ]);
  const risultato: NotificaPianificata[] = [];
  const adesso = new Date();
  if (serale) {
    const [h, m] = orario.split(':').map(Number);
    for (let i = 0; i < 7; i++) {
      const quando = addDays(adesso, i);
      quando.setHours(h ?? 20, m ?? 30, 0, 0);
      if (quando <= adesso) continue;
      const nomi = ordinaDaSentire(persone, quando)
        .filter((p) => daSentire(p, quando))
        .map((p) => p.nome);
      if (nomi.length === 0) continue;
      risultato.push({
        id: `persone:${aGiornoISO(quando)}`,
        titolo: 'Persone da sentire',
        corpo:
          nomi.length <= 3
            ? `Fatti sentire con ${nomi.join(', ')}`
            : `Fatti sentire con ${nomi.slice(0, 3).join(', ')} e altri ${nomi.length - 3}`,
        data: quando,
        url: '/persone',
      });
    }
  }
  for (const p of persone) {
    const c = prossimoCompleanno(p.compleanno, adesso);
    if (!c || c.giorni > 30) continue;
    const quando = new Date(c.data);
    quando.setHours(9, 0, 0, 0);
    risultato.push({
      id: `compleanno:${p.id}`,
      titolo: `Oggi è il compleanno di ${p.nome}`,
      corpo: c.anni !== null ? `Compie ${c.anni} anni: fagli gli auguri!` : 'Fagli gli auguri!',
      data: quando,
      url: `/persone/${p.id}`,
    });
  }
  return risultato;
}
