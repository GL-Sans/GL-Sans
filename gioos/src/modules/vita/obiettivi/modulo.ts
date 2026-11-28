import { Target } from 'lucide-react-native';

import type { DefinizioneModulo } from '../../tipi';

export const moduloObiettivi: DefinizioneModulo = {
  id: 'obiettivi',
  nome: 'Obiettivi',
  descrizione: 'Traguardi, milestone e il loro perché',
  icona: Target,
  colore: '#06B6D4',
  area: 'personale',
  sezione: 'schede',
  rotta: '/obiettivi',
  pronto: false,
};
