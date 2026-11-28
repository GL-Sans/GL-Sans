import type { Area, PrioritaTask, StatoTask } from '@/db/schema';
import { classificaScadenza, parseScadenza } from '@/lib/scadenze';

/** Campi del task necessari a filtri e ordinamento. */
export type TaskBase = {
  id: string;
  titolo: string;
  area: Area;
  scadenza: string | null;
  priorita: PrioritaTask;
  stato: StatoTask;
  note: string;
};

export type FiltroScadenza = 'tutte' | 'scadute' | 'oggi' | 'settimana' | 'senza';

export type FiltriTask = {
  area: Area | null;
  stato: StatoTask | null;
  priorita: PrioritaTask | null;
  scadenza: FiltroScadenza;
  testo: string;
};

export const FILTRI_VUOTI: FiltriTask = {
  area: null,
  stato: null,
  priorita: null,
  scadenza: 'tutte',
  testo: '',
};

export function contaFiltriAttivi(f: FiltriTask): number {
  return (
    [f.area, f.stato, f.priorita].filter((v) => v !== null).length +
    (f.scadenza !== 'tutte' ? 1 : 0)
  );
}

const PESO_PRIORITA: Record<PrioritaTask, number> = { alta: 0, media: 1, bassa: 2 };

export function filtraTask<T extends TaskBase>(
  tasks: T[],
  f: FiltriTask,
  adesso: Date = new Date(),
): T[] {
  const testo = f.testo.trim().toLowerCase();
  return tasks.filter((t) => {
    if (f.area && t.area !== f.area) return false;
    if (f.stato && t.stato !== f.stato) return false;
    if (f.priorita && t.priorita !== f.priorita) return false;
    if (testo && !`${t.titolo} ${t.note}`.toLowerCase().includes(testo)) return false;
    const classe = classificaScadenza(t.scadenza, adesso);
    switch (f.scadenza) {
      case 'scadute':
        return classe === 'scaduta' && t.stato !== 'fatto';
      case 'oggi':
        return classe === 'oggi';
      case 'settimana':
        return (
          classe === 'oggi' ||
          classe === 'prossimi3' ||
          (classe === 'futura' &&
            (parseScadenza(t.scadenza)?.data.getTime() ?? Infinity) - adesso.getTime() <=
              7 * 86400000)
        );
      case 'senza':
        return classe === 'nessuna';
      default:
        return true;
    }
  });
}

/** Ordine: non fatti prima; poi scadenza (le senza scadenza in fondo), priorità, titolo. */
export function ordinaTask<T extends TaskBase>(tasks: T[]): T[] {
  return [...tasks].sort((a, b) => {
    if ((a.stato === 'fatto') !== (b.stato === 'fatto')) return a.stato === 'fatto' ? 1 : -1;
    const da = parseScadenza(a.scadenza)?.data.getTime() ?? Infinity;
    const db = parseScadenza(b.scadenza)?.data.getTime() ?? Infinity;
    if (da !== db) return da - db;
    const p = PESO_PRIORITA[a.priorita] - PESO_PRIORITA[b.priorita];
    if (p !== 0) return p;
    return a.titolo.localeCompare(b.titolo, 'it');
  });
}

/** Task da mostrare nella vista "Oggi": scaduti e in scadenza oggi, non completati. */
export function taskDiOggi<T extends TaskBase>(
  tasks: T[],
  adesso: Date = new Date(),
): { scaduti: T[]; oggi: T[] } {
  const aperti = ordinaTask(tasks.filter((t) => t.stato !== 'fatto'));
  return {
    scaduti: aperti.filter((t) => classificaScadenza(t.scadenza, adesso) === 'scaduta'),
    oggi: aperti.filter((t) => classificaScadenza(t.scadenza, adesso) === 'oggi'),
  };
}
