import { FolderOpen } from 'lucide-react-native';

import type { DefinizioneModulo } from '../tipi';

export const moduloDocumenti: DefinizioneModulo = {
  id: 'documenti',
  nome: 'Documenti',
  descrizione: 'Il tuo archivio di file sul telefono',
  icona: FolderOpen,
  colore: '#14B8A6',
  sezione: 'altro',
  rotta: '/documenti',
  pronto: false,
};
