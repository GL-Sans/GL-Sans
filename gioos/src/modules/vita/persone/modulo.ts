import { MessageCircle, Users } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';

import type { DefinizioneModulo } from '../../tipi';

export const moduloPersone: DefinizioneModulo = {
  id: 'persone',
  nome: 'Persone',
  descrizione: 'Amici, famiglia e chi sentire',
  icona: Users,
  colore: INFO_AREE.personale.colore,
  area: 'personale',
  sezione: 'schede',
  rotta: '/persone',
  pronto: false,
  azioniRapide: [
    {
      id: 'interazione',
      etichetta: 'Interazione',
      icona: MessageCircle,
      rotta: '/persone/interazione',
    },
  ],
};
