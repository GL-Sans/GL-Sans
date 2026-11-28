import { ArrowLeftRight, Wallet } from 'lucide-react-native';

import { formatData } from '@/lib/date';
import { formatEuro } from '@/lib/valuta';

import type { DefinizioneModulo } from '../../tipi';
import { cercaMovimenti } from './dati';
import { WidgetSoldi } from './WidgetSoldi';

export const moduloFinanze: DefinizioneModulo = {
  id: 'finanze',
  nome: 'Finanze',
  descrizione: 'Movimenti, budget e risparmi',
  icona: Wallet,
  colore: '#84CC16',
  area: 'personale',
  sezione: 'schede',
  rotta: '/finanze',
  pronto: true,
  azioniRapide: [
    { id: 'movimento', etichetta: 'Movimento', icona: ArrowLeftRight, rotta: '/finanze/movimento' },
  ],
  widget: [{ id: 'soldi', nome: 'Soldi del mese', componente: WidgetSoldi }],
  cerca: async (testo) =>
    (await cercaMovimenti(testo)).map((m) => ({
      chiave: `movimento:${m.id}`,
      titolo: `${m.categoria} · ${m.tipo === 'entrata' ? '+' : '−'}${formatEuro(m.importo)}`,
      sottotitolo: [formatData(m.data), m.note].filter(Boolean).join(' · '),
      rotta: `/finanze/movimento?id=${m.id}`,
    })),
};
