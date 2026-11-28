import { NotebookPen, StickyNote } from 'lucide-react-native';

import type { DefinizioneModulo } from '../tipi';

export const moduloNote: DefinizioneModulo = {
  id: 'note',
  nome: 'Note',
  descrizione: 'Appunti in markdown con tag',
  icona: StickyNote,
  colore: '#EAB308',
  sezione: 'altro',
  rotta: '/note',
  pronto: false,
  azioniRapide: [{ id: 'nota', etichetta: 'Nota', icona: NotebookPen, rotta: '/note/nuova' }],
};
