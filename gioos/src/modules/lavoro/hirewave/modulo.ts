import { Briefcase } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';

import type { DefinizioneModulo } from '../../tipi';
import { cercaHirewave, scadenzeHirewave, TIPI } from './dati';

export const moduloHirewave: DefinizioneModulo = {
  id: 'hirewave',
  nome: 'HireWave',
  descrizione: 'To-do, scadenze, contatti e KPI',
  icona: Briefcase,
  colore: INFO_AREE.hirewave.colore,
  area: 'hirewave',
  sezione: 'schede',
  rotta: '/hirewave',
  pronto: true,
  fornitoreScadenze: async (da, a) =>
    (await scadenzeHirewave(da, a)).map((v) => ({
      chiave: `hirewave:${v.id}`,
      moduloId: 'hirewave',
      titolo: `HireWave · ${v.titolo}`,
      data: (v.data ?? '').slice(0, 10),
      tuttoIlGiorno: true,
      colore: INFO_AREE.hirewave.colore,
      rotta: `/hirewave/modifica?id=${v.id}`,
    })),
  cerca: async (testo) =>
    (await cercaHirewave(testo)).map((v) => ({
      chiave: `hirewave:${v.id}`,
      titolo: v.titolo,
      sottotitolo: `HireWave · ${TIPI[v.tipo].singolare}`,
      rotta: `/hirewave/modifica?id=${v.id}`,
    })),
};
