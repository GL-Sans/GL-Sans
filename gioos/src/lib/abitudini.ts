import { addDays, addWeeks, startOfDay, startOfWeek } from 'date-fns';

import { aGiornoISO, INIZIO_SETTIMANA } from './date';

export type AbitudineBase = {
  frequenza: 'giornaliera' | 'settimanale';
  obiettivoSettimanale: number | null;
};

const opz = { weekStartsOn: INIZIO_SETTIMANA } as const;

/**
 * Serie consecutiva attuale.
 * - Giornaliera: giorni consecutivi fatti fino a oggi; se oggi non è ancora fatto, conta fino a ieri.
 * - Settimanale: settimane consecutive con almeno `obiettivoSettimanale` registrazioni
 *   (la settimana in corso conta solo se l'obiettivo è già raggiunto).
 */
export function streak(
  abitudine: AbitudineBase,
  giorniFatti: Iterable<string>,
  oggi: Date = new Date(),
): number {
  const fatti = new Set(giorniFatti);
  if (abitudine.frequenza === 'giornaliera') {
    let g = startOfDay(oggi);
    if (!fatti.has(aGiornoISO(g))) g = addDays(g, -1);
    let n = 0;
    while (fatti.has(aGiornoISO(g))) {
      n++;
      g = addDays(g, -1);
    }
    return n;
  }
  const obiettivo = Math.max(1, abitudine.obiettivoSettimanale ?? 1);
  const contaSettimana = (inizio: Date) => {
    let c = 0;
    for (let i = 0; i < 7; i++) if (fatti.has(aGiornoISO(addDays(inizio, i)))) c++;
    return c;
  };
  let settimana = startOfWeek(oggi, opz);
  if (contaSettimana(settimana) < obiettivo) settimana = addWeeks(settimana, -1);
  let n = 0;
  while (contaSettimana(settimana) >= obiettivo) {
    n++;
    settimana = addWeeks(settimana, -1);
  }
  return n;
}

/** Record della serie più lunga (giornaliera: in giorni; settimanale: in settimane). */
export function streakMassima(abitudine: AbitudineBase, giorniFatti: Iterable<string>): number {
  const ordinati = [...new Set(giorniFatti)].sort();
  if (ordinati.length === 0) return 0;
  if (abitudine.frequenza === 'giornaliera') {
    let max = 1;
    let corrente = 1;
    for (let i = 1; i < ordinati.length; i++) {
      const atteso = aGiornoISO(addDays(new Date(`${ordinati[i - 1]}T12:00:00`), 1));
      corrente = ordinati[i] === atteso ? corrente + 1 : 1;
      max = Math.max(max, corrente);
    }
    return max;
  }
  const obiettivo = Math.max(1, abitudine.obiettivoSettimanale ?? 1);
  const perSettimana = new Map<string, number>();
  for (const g of ordinati) {
    const k = aGiornoISO(startOfWeek(new Date(`${g}T12:00:00`), opz));
    perSettimana.set(k, (perSettimana.get(k) ?? 0) + 1);
  }
  const settimane = [...perSettimana.entries()]
    .filter(([, c]) => c >= obiettivo)
    .map(([k]) => k)
    .sort();
  let max = settimane.length ? 1 : 0;
  let corrente = 1;
  for (let i = 1; i < settimane.length; i++) {
    const atteso = aGiornoISO(addWeeks(new Date(`${settimane[i - 1]}T12:00:00`), 1));
    corrente = settimane[i] === atteso ? corrente + 1 : 1;
    max = Math.max(max, corrente);
  }
  return max;
}

/** Griglia della heatmap: `settimane` colonne (da lunedì a domenica), l'ultima è quella in corso. */
export function grigliaHeatmap(
  giorniFatti: Iterable<string>,
  settimane: number,
  oggi: Date = new Date(),
) {
  const fatti = new Set(giorniFatti);
  const inizio = addWeeks(startOfWeek(oggi, opz), -(settimane - 1));
  const limite = aGiornoISO(oggi);
  return Array.from({ length: settimane }, (_, s) =>
    Array.from({ length: 7 }, (_, g) => {
      const giorno = aGiornoISO(addDays(inizio, s * 7 + g));
      return { giorno, fatto: fatti.has(giorno), futuro: giorno > limite };
    }),
  );
}

/** Registrazioni della settimana corrente. */
export function fattiQuestaSettimana(
  giorniFatti: Iterable<string>,
  oggi: Date = new Date(),
): number {
  const da = aGiornoISO(startOfWeek(oggi, opz));
  const a = aGiornoISO(addDays(startOfWeek(oggi, opz), 7));
  return [...new Set(giorniFatti)].filter((g) => g >= da && g < a).length;
}
