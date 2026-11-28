import { House } from 'lucide-react-native';

import type { DefinizioneModulo } from '../tipi';

export const moduloDashboard: DefinizioneModulo = {
  id: 'dashboard',
  nome: 'Home',
  descrizione: 'Il riepilogo della giornata',
  icona: House,
  colore: '#6366F1',
  sezione: 'tab',
  rotta: '/',
  pronto: true,
};
