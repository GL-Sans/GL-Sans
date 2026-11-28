import { GraduationCap, Timer } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';

import type { DefinizioneModulo } from '../tipi';
import { cercaConcorsi, scadenzeFasi, STATI_CONCORSO } from './dati';

export const moduloStudio: DefinizioneModulo = {
  id: 'studio',
  nome: 'Studio e concorsi',
  descrizione: 'Concorsi, sessioni di studio e quiz',
  icona: GraduationCap,
  colore: INFO_AREE.studio.colore,
  area: 'studio',
  sezione: 'schede',
  rotta: '/studio',
  pronto: true,
  azioniRapide: [
    { id: 'studio', etichetta: 'Sessione di studio', icona: Timer, rotta: '/studio/sessione' },
  ],
  fornitoreScadenze: async (da, a) =>
    (await scadenzeFasi(da, a)).map(({ concorso, fase, info }) => ({
      chiave: `fase:${concorso.id}:${fase.id}`,
      moduloId: 'studio',
      titolo: `${concorso.nome} · ${fase.nome}`,
      data: info.conOrario ? info.data.toISOString() : (fase.data ?? '').slice(0, 10),
      tuttoIlGiorno: !info.conOrario,
      colore: INFO_AREE.studio.colore,
      rotta: `/studio/concorso/${concorso.id}`,
    })),
  cerca: async (testo) =>
    (await cercaConcorsi(testo)).map((c) => ({
      chiave: `concorso:${c.id}`,
      titolo: c.nome,
      sottotitolo: [c.ente, STATI_CONCORSO[c.stato].etichetta].filter(Boolean).join(' · '),
      rotta: `/studio/concorso/${c.id}`,
    })),
};
