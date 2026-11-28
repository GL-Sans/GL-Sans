import { Store } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';

import type { DefinizioneModulo } from '../../tipi';

export const moduloFolletto: DefinizioneModulo = {
  id: 'folletto',
  nome: 'Folletto',
  descrizione: 'Clienti, appuntamenti e provvigioni',
  icona: Store,
  colore: INFO_AREE.folletto.colore,
  area: 'folletto',
  sezione: 'schede',
  rotta: '/folletto',
  pronto: false,
};
