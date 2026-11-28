import { FolderOpen } from 'lucide-react-native';

import { formatDimensione } from '@/lib/formati';

import type { DefinizioneModulo } from '../tipi';
import { cercaDocumenti } from './dati';

export const moduloDocumenti: DefinizioneModulo = {
  id: 'documenti',
  nome: 'Documenti',
  descrizione: 'Il tuo archivio di file sul telefono',
  icona: FolderOpen,
  colore: '#14B8A6',
  sezione: 'altro',
  rotta: '/documenti',
  pronto: true,
  cerca: async (testo) =>
    (await cercaDocumenti(testo)).map((d) => ({
      chiave: `doc:${d.id}`,
      titolo: d.nome,
      sottotitolo: `Documento · ${formatDimensione(d.dimensione)}`,
      rotta: `/documenti/${d.id}`,
    })),
};
