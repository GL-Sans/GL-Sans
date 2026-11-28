import { Dumbbell, HeartPulse } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';

import type { DefinizioneModulo } from '../tipi';
import { WidgetAllenamento } from './WidgetAllenamento';

export const moduloSalute: DefinizioneModulo = {
  id: 'salute',
  nome: 'Salute',
  descrizione: 'Allenamenti, test fisici, pasti, sonno e peso',
  icona: HeartPulse,
  colore: INFO_AREE.salute.colore,
  area: 'salute',
  sezione: 'schede',
  rotta: '/salute',
  pronto: true,
  azioniRapide: [
    { id: 'allenamento', etichetta: 'Allenamento', icona: Dumbbell, rotta: '/salute/allenamento' },
  ],
  widget: [{ id: 'allenamento', nome: 'Allenamento', componente: WidgetAllenamento }],
};
