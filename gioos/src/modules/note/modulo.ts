import { NotebookPen, StickyNote } from 'lucide-react-native';

import { testoSemplice } from '@/lib/markdown';

import type { DefinizioneModulo } from '../tipi';
import { cercaNote } from './dati';

export const moduloNote: DefinizioneModulo = {
  id: 'note',
  nome: 'Note',
  descrizione: 'Appunti in markdown con tag',
  icona: StickyNote,
  colore: '#EAB308',
  sezione: 'altro',
  rotta: '/note',
  pronto: true,
  azioniRapide: [{ id: 'nota', etichetta: 'Nota', icona: NotebookPen, rotta: '/note/nuova' }],
  cerca: async (testo) =>
    (await cercaNote(testo)).map((n) => ({
      chiave: `nota:${n.id}`,
      titolo: n.titolo || 'Senza titolo',
      sottotitolo: testoSemplice(n.corpo).slice(0, 80) || 'Nota',
      rotta: `/note/${n.id}`,
    })),
};
