import { addWeeks, startOfWeek } from 'date-fns';

import type { FaseConcorso } from '@/db/schema';

import { aGiornoISO, formatCon, INIZIO_SETTIMANA } from './date';
import { parseScadenza } from './scadenze';

type Sessione = { data: string; materia: string; durataMinuti: number };
type Quiz = { data: string; materia: string; corrette: number; totale: number };

/** Minuti studiati per ciascuna delle ultime `settimane` settimane (dalla più vecchia). */
export function minutiPerSettimana(
  sessioni: Sessione[],
  settimane: number,
  oggi: Date = new Date(),
) {
  const inizioCorrente = startOfWeek(oggi, { weekStartsOn: INIZIO_SETTIMANA });
  return Array.from({ length: settimane }, (_, i) => {
    const da = addWeeks(inizioCorrente, i - settimane + 1);
    const a = addWeeks(da, 1);
    const daIso = aGiornoISO(da);
    const aIso = aGiornoISO(a);
    const minuti = sessioni
      .filter((s) => s.data.slice(0, 10) >= daIso && s.data.slice(0, 10) < aIso)
      .reduce((t, s) => t + s.durataMinuti, 0);
    return { inizio: da, minuti, etichetta: formatCon(da, 'd/M') };
  });
}

/** Minuti per materia nell'intervallo [da, a), ordinati dal più alto. */
export function minutiPerMateria(sessioni: Sessione[], da: Date, a: Date) {
  const daIso = aGiornoISO(da);
  const aIso = aGiornoISO(a);
  const mappa = new Map<string, number>();
  for (const s of sessioni) {
    const g = s.data.slice(0, 10);
    if (g < daIso || g >= aIso) continue;
    const m = s.materia.trim() || 'Senza materia';
    mappa.set(m, (mappa.get(m) ?? 0) + s.durataMinuti);
  }
  return [...mappa.entries()]
    .map(([materia, minuti]) => ({ materia, minuti }))
    .sort((x, y) => y.minuti - x.minuti);
}

export function percentuale(corrette: number, totale: number): number {
  return totale > 0 ? Math.round((corrette / totale) * 1000) / 10 : 0;
}

/** Andamento dei quiz per materia (percentuale), in ordine di data. */
export function seriePerMateria(
  quiz: Quiz[],
): Map<string, { data: string; percentuale: number }[]> {
  const serie = new Map<string, { data: string; percentuale: number }[]>();
  for (const q of [...quiz].sort((a, b) => a.data.localeCompare(b.data))) {
    const m = q.materia.trim() || 'Senza materia';
    serie.set(m, [
      ...(serie.get(m) ?? []),
      { data: q.data, percentuale: percentuale(q.corrette, q.totale) },
    ]);
  }
  return serie;
}

export function mediaPerMateria(quiz: Quiz[]) {
  const mappa = new Map<string, { corrette: number; totale: number; numero: number }>();
  for (const q of quiz) {
    const m = q.materia.trim() || 'Senza materia';
    const v = mappa.get(m) ?? { corrette: 0, totale: 0, numero: 0 };
    mappa.set(m, {
      corrette: v.corrette + q.corrette,
      totale: v.totale + q.totale,
      numero: v.numero + 1,
    });
  }
  return [...mappa.entries()]
    .map(([materia, v]) => ({
      materia,
      numero: v.numero,
      percentuale: percentuale(v.corrette, v.totale),
    }))
    .sort((a, b) => b.percentuale - a.percentuale);
}

/** Prossima fase con data futura (o di oggi), se esiste. */
export function prossimaFase(
  fasi: FaseConcorso[],
  adesso: Date = new Date(),
): (FaseConcorso & { quando: Date }) | null {
  const oggi = new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate());
  const future = fasi
    .map((f) => ({ ...f, quando: parseScadenza(f.data)?.data ?? null }))
    .filter((f): f is FaseConcorso & { quando: Date } => f.quando !== null && f.quando >= oggi)
    .sort((a, b) => a.quando.getTime() - b.quando.getTime());
  return future[0] ?? null;
}

/** Fasi ordinate per data (quelle senza data in fondo). */
export function ordinaFasi(fasi: FaseConcorso[]): FaseConcorso[] {
  return [...fasi].sort((a, b) => (a.data ?? '9999').localeCompare(b.data ?? '9999'));
}
