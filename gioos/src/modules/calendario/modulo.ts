import { CalendarDays, CalendarPlus } from 'lucide-react-native';

import type { DefinizioneModulo } from '../tipi';

export const moduloCalendario: DefinizioneModulo = {
  id: 'calendario',
  nome: 'Calendario',
  descrizione: 'Tutti i calendari del telefono in una vista',
  icona: CalendarDays,
  colore: '#6366F1',
  sezione: 'tab',
  rotta: '/calendario',
  pronto: false,
  azioniRapide: [
    { id: 'evento', etichetta: 'Evento', icona: CalendarPlus, rotta: '/calendario/evento' },
  ],
};
