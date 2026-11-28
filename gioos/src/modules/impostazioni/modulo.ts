import { Settings } from 'lucide-react-native';

import type { DefinizioneModulo } from '../tipi';

export const moduloImpostazioni: DefinizioneModulo = {
  id: 'impostazioni',
  nome: 'Impostazioni',
  descrizione: 'Tema, lavoro, cestino e informazioni',
  icona: Settings,
  colore: '#64748B',
  sezione: 'altro',
  rotta: '/impostazioni',
  pronto: true,
};
