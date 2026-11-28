import { Dumbbell, HeartPulse } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';

import type { DefinizioneModulo } from '../tipi';

export const moduloSalute: DefinizioneModulo = {
  id: 'salute',
  nome: 'Salute',
  descrizione: 'Allenamenti, test fisici, pasti, sonno e peso',
  icona: HeartPulse,
  colore: INFO_AREE.salute.colore,
  area: 'salute',
  sezione: 'schede',
  rotta: '/salute',
  pronto: false,
  azioniRapide: [
    { id: 'allenamento', etichetta: 'Allenamento', icona: Dumbbell, rotta: '/salute/allenamento' },
  ],
};
