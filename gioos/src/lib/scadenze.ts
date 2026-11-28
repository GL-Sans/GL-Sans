import { addDays, differenceInCalendarDays, isValid, startOfDay } from 'date-fns';

import { aGiornoISO, formatData, formatOra } from './date';

/**
 * Le scadenze dei record sono stringhe in ora locale:
 * "YYYY-MM-DD" (solo data) oppure "YYYY-MM-DDTHH:mm" (data e ora).
 */
export type InfoScadenza = { data: Date; conOrario: boolean };

export function parseScadenza(s: string | null | undefined): InfoScadenza | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m;
  const data = new Date(
    Number(y),
    Number(mo) - 1,
    Number(d),
    h ? Number(h) : 0,
    mi ? Number(mi) : 0,
  );
  return isValid(data) ? { data, conOrario: h !== undefined } : null;
}

export function componiScadenza(data: Date, orario: string | null): string {
  return orario ? `${aGiornoISO(data)}T${orario}` : aGiornoISO(data);
}

export type ClasseScadenza = 'scaduta' | 'oggi' | 'prossimi3' | 'futura' | 'nessuna';

/** Classifica una scadenza rispetto a oggi (per colori e raggruppamenti). */
export function classificaScadenza(
  s: string | null | undefined,
  adesso: Date = new Date(),
): ClasseScadenza {
  const info = parseScadenza(s);
  if (!info) return 'nessuna';
  const giorni = differenceInCalendarDays(info.data, adesso);
  if (giorni < 0) return 'scaduta';
  if (giorni === 0) return info.conOrario && info.data < adesso ? 'scaduta' : 'oggi';
  if (giorni <= 3) return 'prossimi3';
  return 'futura';
}

/** Giorni mancanti (negativi se passata). */
export function giorniAllaScadenza(
  s: string | null | undefined,
  adesso: Date = new Date(),
): number | null {
  const info = parseScadenza(s);
  return info ? differenceInCalendarDays(info.data, adesso) : null;
}

/** "oggi", "domani", "tra 5 giorni", "ieri", "3 giorni fa". */
export function contoAllaRovescia(giorni: number): string {
  if (giorni === 0) return 'oggi';
  if (giorni === 1) return 'domani';
  if (giorni === -1) return 'ieri';
  return giorni > 1 ? `tra ${giorni} giorni` : `${-giorni} giorni fa`;
}

export function descriviScadenza(s: string | null | undefined): string {
  const info = parseScadenza(s);
  if (!info) return 'Nessuna scadenza';
  const oggi = startOfDay(new Date());
  const giorno = startOfDay(info.data);
  const base =
    giorno.getTime() === oggi.getTime()
      ? 'Oggi'
      : giorno.getTime() === addDays(oggi, 1).getTime()
        ? 'Domani'
        : giorno.getTime() === addDays(oggi, -1).getTime()
          ? 'Ieri'
          : formatData(info.data);
  return info.conOrario ? `${base} alle ${formatOra(info.data)}` : base;
}

/** Momento in cui notificare una scadenza: all'orario indicato, oppure alle 9:00 del giorno. */
export function momentoNotifica(s: string | null | undefined, oraPredefinita = 9): Date | null {
  const info = parseScadenza(s);
  if (!info) return null;
  if (info.conOrario) return info.data;
  const d = new Date(info.data);
  d.setHours(oraPredefinita, 0, 0, 0);
  return d;
}
