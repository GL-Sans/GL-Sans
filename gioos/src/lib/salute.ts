import { addDays, startOfDay, startOfWeek } from 'date-fns';

import { aGiornoISO, formatCon, INIZIO_SETTIMANA } from './date';
import { formatNumero } from './valuta';

export type MisuraTest = {
  nome: string;
  data: string;
  valore: number;
  unita: string;
  obiettivo: number | null;
  miglioreAlto: boolean;
};

/** Riassunto di un test fisico: record personale, ultimo valore, obiettivo. */
export function riepilogoTest<T extends MisuraTest>(misure: T[]) {
  const perNome = new Map<string, T[]>();
  for (const m of misure) {
    const k = m.nome.trim();
    perNome.set(k, [...(perNome.get(k) ?? []), m]);
  }
  return [...perNome.entries()]
    .map(([nome, lista]) => {
      const ordinate = [...lista].sort((a, b) => a.data.localeCompare(b.data));
      const ultimo = ordinate[ordinate.length - 1];
      if (!ultimo) return null;
      const miglioreAlto = ultimo.miglioreAlto;
      const record = ordinate.reduce(
        (best, m) => ((miglioreAlto ? m.valore > best.valore : m.valore < best.valore) ? m : best),
        ordinate[0] ?? ultimo,
      );
      const obiettivo =
        [...ordinate].reverse().find((m) => m.obiettivo !== null)?.obiettivo ?? null;
      const raggiunto =
        obiettivo !== null &&
        (miglioreAlto ? record.valore >= obiettivo : record.valore <= obiettivo);
      return {
        nome,
        misure: ordinate,
        ultimo,
        record,
        obiettivo,
        raggiunto,
        miglioreAlto,
        unita: ultimo.unita,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
}

/** Passo di corsa in secondi per km (null se dati mancanti). */
export function passoSecondiKm(
  distanzaKm: number | null,
  tempoSecondi: number | null,
): number | null {
  if (!distanzaKm || !tempoSecondi || distanzaKm <= 0 || tempoSecondi <= 0) return null;
  return Math.round(tempoSecondi / distanzaKm);
}

/** "5:12 /km" */
export function formatPasso(secondiKm: number | null): string {
  if (secondiKm === null) return '—';
  return `${Math.floor(secondiKm / 60)}:${String(secondiKm % 60).padStart(2, '0')} /km`;
}

/** "mm:ss" o "h:mm:ss" → secondi. */
export function parseTempo(testo: string): number | null {
  const parti = testo
    .trim()
    .split(':')
    .map((p) => Number(p));
  if (parti.length < 2 || parti.length > 3 || parti.some((p) => !Number.isInteger(p) || p < 0))
    return null;
  const [a = 0, b = 0, c] = parti;
  if (c === undefined) return b < 60 ? a * 60 + b : null;
  return b < 60 && c < 60 ? a * 3600 + b * 60 + c : null;
}

export function formatTempo(secondi: number | null): string {
  if (secondi === null) return '';
  const h = Math.floor(secondi / 3600);
  const m = Math.floor((secondi % 3600) / 60);
  const s = secondi % 60;
  const due = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${due(m)}:${due(s)}` : `${m}:${due(s)}`;
}

/** Allenamenti nella settimana corrente (lunedì–domenica). */
export function allenamentiSettimana<T extends { data: string }>(
  elenco: T[],
  oggi: Date = new Date(),
): T[] {
  const da = aGiornoISO(startOfWeek(oggi, { weekStartsOn: INIZIO_SETTIMANA }));
  const a = aGiornoISO(addDays(startOfWeek(oggi, { weekStartsOn: INIZIO_SETTIMANA }), 7));
  return elenco.filter((w) => w.data.slice(0, 10) >= da && w.data.slice(0, 10) < a);
}

/**
 * Punti per un grafico degli ultimi `giorni` giorni (incluso oggi): solo i giorni con un valore,
 * usando l'ultimo valore registrato per ciascun giorno.
 */
export function serieUltimiGiorni(
  voci: { data: string; valore: number }[],
  giorni: number,
  oggi: Date = new Date(),
) {
  const da = aGiornoISO(addDays(startOfDay(oggi), -(giorni - 1)));
  const fine = aGiornoISO(oggi);
  const perGiorno = new Map<string, number>();
  for (const v of [...voci].sort((x, y) => x.data.localeCompare(y.data))) {
    const g = v.data.slice(0, 10);
    if (g >= da && g <= fine) perGiorno.set(g, v.valore);
  }
  return [...perGiorno.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([data, valore]) => ({ data, valore, etichetta: formatCon(data, 'd/M') }));
}

export function media(valori: number[]): number | null {
  return valori.length ? valori.reduce((a, b) => a + b, 0) / valori.length : null;
}

export function formatValore(v: number, unita = ''): string {
  return `${formatNumero(v, Number.isInteger(v) ? 0 : 1)}${unita ? ` ${unita}` : ''}`;
}
