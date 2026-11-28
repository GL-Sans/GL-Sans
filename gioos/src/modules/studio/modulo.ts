import { GraduationCap, Timer } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';

import type { DefinizioneModulo } from '../tipi';

export const moduloStudio: DefinizioneModulo = {
  id: 'studio',
  nome: 'Studio e concorsi',
  descrizione: 'Concorsi, sessioni di studio e quiz',
  icona: GraduationCap,
  colore: INFO_AREE.studio.colore,
  area: 'studio',
  sezione: 'schede',
  rotta: '/studio',
  pronto: false,
  azioniRapide: [
    { id: 'studio', etichetta: 'Sessione di studio', icona: Timer, rotta: '/studio/sessione' },
  ],
};
