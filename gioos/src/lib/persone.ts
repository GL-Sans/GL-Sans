import { addYears, differenceInCalendarDays, differenceInYears, startOfDay } from 'date-fns';

import { parseScadenza } from './scadenze';

export type PersonaBase = {
  id: string;
  nome: string;
  frequenzaGiorni: number;
  ultimoContatto: string | null;
  createdAt: string;
  compleanno: string | null;
};

/** Giorni dall'ultimo contatto (se mai sentita: dalla creazione della scheda). */
export function giorniSenzaContatto(p: PersonaBase, oggi: Date = new Date()): number {
  const rif = p.ultimoContatto ?? p.createdAt;
  return Math.max(
    0,
    differenceInCalendarDays(
      startOfDay(oggi),
      startOfDay(new Date(rif.length === 10 ? `${rif}T12:00:00` : rif)),
    ),
  );
}

/** Giorni di ritardo rispetto alla frequenza desiderata (negativo = ancora in tempo). */
export function ritardo(p: PersonaBase, oggi: Date = new Date()): number {
  return giorniSenzaContatto(p, oggi) - p.frequenzaGiorni;
}

export function daSentire(p: PersonaBase, oggi: Date = new Date()): boolean {
  return p.frequenzaGiorni > 0 && ritardo(p, oggi) >= 0;
}

/**
 * Ordinamento "da sentire": prima chi ha superato la frequenza (più ritardo in proporzione prima),
 * poi gli altri dal più vicino alla scadenza. A parità, per nome.
 */
export function ordinaDaSentire<T extends PersonaBase>(persone: T[], oggi: Date = new Date()): T[] {
  const punteggio = (p: T) =>
    p.frequenzaGiorni > 0 ? ritardo(p, oggi) / p.frequenzaGiorni : -Infinity;
  return [...persone].sort((a, b) => {
    const da = daSentire(a, oggi);
    const db = daSentire(b, oggi);
    if (da !== db) return da ? -1 : 1;
    const d = punteggio(b) - punteggio(a);
    if (d !== 0 && Number.isFinite(d)) return d;
    if (!Number.isFinite(punteggio(a)) && Number.isFinite(punteggio(b))) return 1;
    if (Number.isFinite(punteggio(a)) && !Number.isFinite(punteggio(b))) return -1;
    return a.nome.localeCompare(b.nome, 'it');
  });
}

/** "Non senti Marco da 12 giorni" */
export function fraseDaSentire(p: PersonaBase, oggi: Date = new Date()): string {
  if (!p.ultimoContatto) return `Non hai ancora registrato contatti con ${p.nome}`;
  const g = giorniSenzaContatto(p, oggi);
  return `Non senti ${p.nome} da ${g} ${g === 1 ? 'giorno' : 'giorni'}`;
}

/** Prossimo compleanno (oggi incluso) e giorni mancanti. */
export function prossimoCompleanno(
  compleanno: string | null,
  oggi: Date = new Date(),
): { data: Date; giorni: number; anni: number | null } | null {
  const info = parseScadenza(compleanno);
  if (!info) return null;
  const nascita = info.data;
  const base = startOfDay(oggi);
  let prossimo = new Date(base.getFullYear(), nascita.getMonth(), nascita.getDate());
  if (prossimo.getMonth() !== nascita.getMonth()) prossimo = new Date(base.getFullYear(), 2, 1); // 29 febbraio → 1 marzo
  if (prossimo < base) prossimo = addYears(prossimo, 1);
  const anni = nascita.getFullYear() > 1900 ? differenceInYears(prossimo, nascita) : null;
  return { data: prossimo, giorni: differenceInCalendarDays(prossimo, base), anni };
}
