import { House } from 'lucide-react-native';

import type { DefinizioneModulo } from '../tipi';
import { notificheRiepilogo } from './riepilogo';
import { WidgetOggi } from './widget/WidgetOggi';
import { WidgetScadenze } from './widget/WidgetScadenze';

export const moduloDashboard: DefinizioneModulo = {
  id: 'dashboard',
  nome: 'Home',
  descrizione: 'Il riepilogo della giornata',
  icona: House,
  colore: '#6366F1',
  sezione: 'tab',
  rotta: '/',
  pronto: true,
  widget: [
    { id: 'oggi', nome: 'Oggi e domani', componente: WidgetOggi },
    { id: 'scadenze', nome: 'Prossime scadenze', componente: WidgetScadenze },
  ],
  programmatoreNotifiche: notificheRiepilogo,
};
