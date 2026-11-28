import { Store } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';

import type { DefinizioneModulo } from '../../tipi';
import { appuntamentiNelPeriodo, cercaClienti } from './dati';

export const moduloFolletto: DefinizioneModulo = {
  id: 'folletto',
  nome: 'Folletto',
  descrizione: 'Clienti, appuntamenti e provvigioni',
  icona: Store,
  colore: INFO_AREE.folletto.colore,
  area: 'folletto',
  sezione: 'schede',
  rotta: '/folletto',
  pronto: true,
  fornitoreScadenze: async (da, a) =>
    (await appuntamentiNelPeriodo(da, a))
      // Gli appuntamenti già nel calendario del telefono compaiono come eventi: niente doppioni.
      .filter((r) => !r.app.deviceEventId)
      .map((r) => ({
        chiave: `folletto:${r.app.id}`,
        moduloId: 'folletto',
        titolo: `Folletto · ${r.nome ?? 'Cliente'}`,
        data: r.app.dataOra,
        tuttoIlGiorno: false,
        colore: INFO_AREE.folletto.colore,
        rotta: `/folletto/appuntamento?id=${r.app.id}`,
      })),
  cerca: async (testo) =>
    (await cercaClienti(testo)).map((c) => ({
      chiave: `cliente:${c.id}`,
      titolo: c.nome,
      sottotitolo: ['Cliente Folletto', c.citta].filter(Boolean).join(' · '),
      rotta: `/folletto/cliente/${c.id}`,
    })),
};
