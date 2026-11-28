import { CalendarDays, CalendarPlus } from 'lucide-react-native';

import type { DefinizioneModulo } from '../tipi';
import { cercaEventi, contaEventiDelGiorno } from './servizi';

export const moduloCalendario: DefinizioneModulo = {
  id: 'calendario',
  nome: 'Calendario',
  descrizione: 'Tutti i calendari del telefono in una vista',
  icona: CalendarDays,
  colore: '#6366F1',
  sezione: 'tab',
  rotta: '/calendario',
  pronto: true,
  contributoRiepilogo: async (giorno) => {
    const n = await contaEventiDelGiorno(giorno);
    return n === 0 ? null : n === 1 ? '1 evento' : `${n} eventi`;
  },
  cerca: cercaEventi,
  azioniRapide: [
    { id: 'evento', etichetta: 'Evento', icona: CalendarPlus, rotta: '/calendario/evento' },
  ],
};
