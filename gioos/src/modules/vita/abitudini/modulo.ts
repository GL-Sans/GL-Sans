import { Repeat } from 'lucide-react-native';

import type { DefinizioneModulo } from '../../tipi';

export const moduloAbitudini: DefinizioneModulo = {
  id: 'abitudini',
  nome: 'Abitudini',
  descrizione: 'Tracker, streak e promemoria',
  icona: Repeat,
  colore: '#F97316',
  area: 'personale',
  sezione: 'schede',
  rotta: '/abitudini',
  pronto: false,
};
