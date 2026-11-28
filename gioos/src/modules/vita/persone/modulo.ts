import { MessageCircle, Users } from 'lucide-react-native';

import { aGiornoISO } from '@/lib/date';
import { INFO_AREE } from '@/lib/aree';
import { daSentire, ordinaDaSentire, prossimoCompleanno } from '@/lib/persone';

import type { DefinizioneModulo } from '../../tipi';
import { cercaPersone, RELAZIONI, tuttePersone } from './dati';
import { notifichePersone } from './notifiche';
import { WidgetPersone } from './WidgetPersone';

export const moduloPersone: DefinizioneModulo = {
  id: 'persone',
  nome: 'Persone',
  descrizione: 'Amici, famiglia e chi sentire',
  icona: Users,
  colore: INFO_AREE.personale.colore,
  area: 'personale',
  sezione: 'schede',
  rotta: '/persone',
  pronto: true,
  azioniRapide: [
    {
      id: 'interazione',
      etichetta: 'Interazione',
      icona: MessageCircle,
      rotta: '/persone/interazione',
    },
  ],
  widget: [{ id: 'persone', nome: 'Persone da sentire', componente: WidgetPersone }],
  programmatoreNotifiche: notifichePersone,
  contributoRiepilogo: async (giorno) => {
    const nomi = ordinaDaSentire(await tuttePersone(), giorno)
      .filter((p) => daSentire(p, giorno))
      .map((p) => p.nome);
    if (nomi.length === 0) return null;
    return nomi.length === 1 ? `senti ${nomi[0]}` : `senti ${nomi[0]} e altri ${nomi.length - 1}`;
  },
  fornitoreScadenze: async (da, a) =>
    (await tuttePersone()).flatMap((p) => {
      const c = prossimoCompleanno(p.compleanno, da);
      if (!c || c.data >= a) return [];
      return [
        {
          chiave: `compleanno:${p.id}`,
          moduloId: 'persone',
          titolo: `Compleanno di ${p.nome}${c.anni !== null ? ` (${c.anni})` : ''}`,
          data: aGiornoISO(c.data),
          tuttoIlGiorno: true,
          colore: INFO_AREE.personale.colore,
          rotta: `/persone/${p.id}`,
        },
      ];
    }),
  cerca: async (testo) =>
    (await cercaPersone(testo)).map((p) => ({
      chiave: `persona:${p.id}`,
      titolo: p.nome,
      sottotitolo: RELAZIONI[p.relazione],
      rotta: `/persone/${p.id}`,
    })),
};
