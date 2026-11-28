import { ListChecks, SquareCheckBig } from 'lucide-react-native';

import type { DefinizioneModulo } from '../tipi';

export const moduloAttivita: DefinizioneModulo = {
  id: 'attivita',
  nome: 'Attività',
  descrizione: 'Task, scadenze e Kanban',
  icona: ListChecks,
  colore: '#6366F1',
  sezione: 'schede',
  rotta: '/attivita',
  pronto: false,
  azioniRapide: [
    { id: 'task', etichetta: 'Task', icona: SquareCheckBig, rotta: '/attivita/nuova' },
  ],
};
