import { differenceInCalendarDays, format, formatISO, isValid, parse, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';

/** La settimana parte dal lunedì. */
export const INIZIO_SETTIMANA = 1 as const;
/** Fuso orario di riferimento: il telefono è impostato su Europe/Rome, date-fns usa l'ora locale. */
export const FUSO_ORARIO = 'Europe/Rome';
export const LOCALE = it;

const opzioni = { locale: it, weekStartsOn: INIZIO_SETTIMANA } as const;

export function aData(valore: Date | string): Date {
  return typeof valore === 'string' ? parseISO(valore) : valore;
}

/** 28/11/2026 */
export function formatData(valore: Date | string): string {
  return format(aData(valore), 'dd/MM/yyyy', opzioni);
}

/** 07:30 */
export function formatOra(valore: Date | string): string {
  return format(aData(valore), 'HH:mm', opzioni);
}

/** 28/11/2026 07:30 */
export function formatDataOra(valore: Date | string): string {
  return format(aData(valore), 'dd/MM/yyyy HH:mm', opzioni);
}

/** sabato 28 novembre 2026 */
export function formatDataEstesa(valore: Date | string): string {
  return format(aData(valore), 'EEEE d MMMM yyyy', opzioni);
}

/** Formato generico con locale italiano e settimana dal lunedì. */
export function formatCon(valore: Date | string, schema: string): string {
  return format(aData(valore), schema, opzioni);
}

/** Data locale nel formato YYYY-MM-DD (per i campi "data" del database). */
export function aGiornoISO(valore: Date): string {
  return formatISO(valore, { representation: 'date' });
}

export function oggiISO(): string {
  return aGiornoISO(new Date());
}

/** Istante attuale in ISO UTC (per createdAt/updatedAt/deletedAt). */
export function adessoISO(): string {
  return new Date().toISOString();
}

/** Giorni di calendario trascorsi da una data (positivo se nel passato). */
export function giorniDa(valore: Date | string, rispettoA: Date = new Date()): number {
  return differenceInCalendarDays(rispettoA, aData(valore));
}

/** Interpreta "gg/mm/aaaa" inserito a mano; restituisce null se non valido. */
export function parseDataIt(testo: string): Date | null {
  const d = parse(testo.trim(), 'dd/MM/yyyy', new Date(), opzioni);
  return isValid(d) ? d : null;
}

/** Saluto in base all'ora del giorno. */
export function saluto(ora: Date = new Date()): string {
  const h = ora.getHours();
  if (h < 5) return 'Buonanotte';
  if (h < 13) return 'Buongiorno';
  if (h < 18) return 'Buon pomeriggio';
  return 'Buonasera';
}
