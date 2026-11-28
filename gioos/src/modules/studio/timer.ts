import { useEffect, useState } from 'react';

import { salvaImpostazione, useImpostazione } from '@/db/impostazioni';
import { avvia, inCorso, pausa, TIMER_FERMO, trascorsoMs, type StatoTimer } from '@/lib/timer';

/** Stato del timer di studio salvato nel database + aggiornamento ogni secondo. */
export function useTimerStudio() {
  const timer = useImpostazione('timerStudio');
  const [adesso, setAdesso] = useState(() => Date.now());
  const correndo = inCorso(timer);

  useEffect(() => {
    if (!correndo) return;
    const aggiorna = () => setAdesso(Date.now());
    const primo = setTimeout(aggiorna, 0);
    const i = setInterval(aggiorna, 1000);
    return () => {
      clearTimeout(primo);
      clearInterval(i);
    };
  }, [correndo, timer.inizioMs]);

  const salva = (t: StatoTimer) => salvaImpostazione('timerStudio', t);
  return {
    timer,
    correndo,
    trascorso: trascorsoMs(timer, adesso),
    avvia: (dettagli?: Partial<Pick<StatoTimer, 'materia' | 'examId'>>) =>
      salva(avvia({ ...timer, ...dettagli })),
    pausa: () => salva(pausa(timer)),
    aggiornaDettagli: (d: Partial<Pick<StatoTimer, 'materia' | 'examId'>>) =>
      salva({ ...timer, ...d }),
    azzera: () => salva(TIMER_FERMO),
  };
}
