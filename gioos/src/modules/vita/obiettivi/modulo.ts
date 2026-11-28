import { Target } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';
import { parseScadenza } from '@/lib/scadenze';

import type { DefinizioneModulo } from '../../tipi';
import { cercaObiettivi, obiettiviAttivi, STATI_OBIETTIVO } from './dati';
import { WidgetObiettivi } from './WidgetObiettivi';

export const moduloObiettivi: DefinizioneModulo = {
  id: 'obiettivi',
  nome: 'Obiettivi',
  descrizione: 'Traguardi, milestone e il loro perché',
  icona: Target,
  colore: '#06B6D4',
  area: 'personale',
  sezione: 'schede',
  rotta: '/obiettivi',
  pronto: true,
  widget: [{ id: 'obiettivi', nome: 'Obiettivi attivi', componente: WidgetObiettivi }],
  fornitoreScadenze: async (da, a) =>
    (await obiettiviAttivi()).flatMap((o) => {
      const info = parseScadenza(o.scadenza);
      const inizio = new Date(da.getFullYear(), da.getMonth(), da.getDate());
      if (!info || info.data < inizio || info.data >= a) return [];
      return [
        {
          chiave: `obiettivo:${o.id}`,
          moduloId: 'obiettivi',
          titolo: `Obiettivo: ${o.titolo}`,
          data: (o.scadenza ?? '').slice(0, 10),
          tuttoIlGiorno: true,
          colore: INFO_AREE[o.area].colore,
          rotta: `/obiettivi/${o.id}`,
        },
      ];
    }),
  cerca: async (testo) =>
    (await cercaObiettivi(testo)).map((o) => ({
      chiave: `obiettivo:${o.id}`,
      titolo: o.titolo,
      sottotitolo: `Obiettivo · ${STATI_OBIETTIVO[o.stato].etichetta}`,
      rotta: `/obiettivi/${o.id}`,
    })),
};
