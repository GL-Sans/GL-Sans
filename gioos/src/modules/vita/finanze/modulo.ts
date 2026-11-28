import { ArrowLeftRight, Wallet } from 'lucide-react-native';

import type { DefinizioneModulo } from '../../tipi';

export const moduloFinanze: DefinizioneModulo = {
  id: 'finanze',
  nome: 'Finanze',
  descrizione: 'Movimenti, budget e risparmi',
  icona: Wallet,
  colore: '#84CC16',
  area: 'personale',
  sezione: 'schede',
  rotta: '/finanze',
  pronto: false,
  azioniRapide: [
    { id: 'movimento', etichetta: 'Movimento', icona: ArrowLeftRight, rotta: '/finanze/movimento' },
  ],
};
