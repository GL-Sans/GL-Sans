import { Settings } from 'lucide-react-native';

import type { DefinizioneModulo } from '../tipi';
import { WidgetBackup } from './backup/WidgetBackup';

export const moduloImpostazioni: DefinizioneModulo = {
  id: 'impostazioni',
  nome: 'Impostazioni',
  descrizione: 'Tema, calendari, notifiche, backup e sicurezza',
  icona: Settings,
  colore: '#64748B',
  sezione: 'altro',
  rotta: '/impostazioni',
  pronto: true,
  widget: [{ id: 'backup', nome: 'Backup', componente: WidgetBackup }],
};
