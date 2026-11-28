import { ListChecks, SquareCheckBig } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';
import { componiScadenza } from '@/lib/scadenze';

import type { DefinizioneModulo } from '../tipi';
import { cercaTask, contaTaskDelGiorno, notificheTask, scadenzeTask } from './dati';
import { WidgetAttivita } from './WidgetAttivita';

export const moduloAttivita: DefinizioneModulo = {
  id: 'attivita',
  nome: 'Attività',
  descrizione: 'Task, scadenze e Kanban',
  icona: ListChecks,
  colore: '#6366F1',
  sezione: 'schede',
  rotta: '/attivita',
  pronto: true,
  azioniRapide: [
    { id: 'task', etichetta: 'Task', icona: SquareCheckBig, rotta: '/attivita/modifica' },
  ],
  widget: [{ id: 'attivita', nome: 'Attività', componente: WidgetAttivita }],
  fornitoreScadenze: async (da, a) =>
    (await scadenzeTask(da, a)).map(({ t, info }) => ({
      chiave: `attivita:${t.id}`,
      moduloId: 'attivita',
      titolo: t.titolo,
      data: info.conOrario ? info.data.toISOString() : componiScadenza(info.data, null),
      tuttoIlGiorno: !info.conOrario,
      colore: INFO_AREE[t.area].colore,
      rotta: `/attivita/${t.id}`,
    })),
  programmatoreNotifiche: notificheTask,
  contributoRiepilogo: async (giorno) => {
    const n = await contaTaskDelGiorno(giorno);
    return n === 0 ? null : n === 1 ? '1 task' : `${n} task`;
  },
  cerca: async (testo) =>
    (await cercaTask(testo)).map((t) => ({
      chiave: `task:${t.id}`,
      titolo: t.titolo,
      sottotitolo: t.stato === 'fatto' ? 'Task completato' : 'Task',
      rotta: `/attivita/${t.id}`,
    })),
};
