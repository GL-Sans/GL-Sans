/**
 * Accesso ai calendari del telefono (Calendar Provider di Android tramite expo-calendar)
 * e logica pura su eventi: normalizzazione, deduplica, eventi per giorno, colonne.
 * Nessuna API Google: la sincronizzazione con gli account la fa Android.
 */
import { addDays, startOfDay } from 'date-fns';
import * as Calendar from 'expo-calendar/legacy';

// ---------------------------------------------------------------------------
// Tipi
// ---------------------------------------------------------------------------

export type CalendarioDevice = {
  id: string;
  titolo: string;
  /** Nome dell'account (es. indirizzo Gmail o account Samsung). */
  account: string;
  /** Tipo di account leggibile (Google, Samsung, Locale, …). */
  tipoAccount: string;
  /** Colore originale del calendario sul telefono. */
  coloreOriginale: string;
  modificabile: boolean;
  primario: boolean;
};

export type Ricorrenza = 'nessuna' | 'giornaliera' | 'settimanale' | 'mensile' | 'annuale';

export type EventoDevice = {
  /** Chiave univoca dell'occorrenza: `${id}@${inizio ISO}`. */
  chiave: string;
  /** Id dell'evento (della serie, se ricorrente). */
  id: string;
  calendarId: string;
  titolo: string;
  inizio: Date;
  /** Fine esclusiva. Per gli eventi "tutto il giorno" è la mezzanotte locale del giorno dopo. */
  fine: Date;
  tuttoIlGiorno: boolean;
  luogo: string;
  note: string;
  ricorrente: boolean;
  /** Inizio originale dell'occorrenza (serve per modificare/eliminare "solo questo"). */
  inizioIstanza: string;
};

/** Evento dopo la deduplica: può essere presente in più calendari. */
export type EventoUnito = EventoDevice & {
  /** Id dei calendari in cui compare (il primo è quello "principale"). */
  calendari: string[];
};

export type DatiEvento = {
  titolo: string;
  inizio: Date;
  fine: Date;
  tuttoIlGiorno: boolean;
  luogo: string;
  note: string;
  ricorrenza: Ricorrenza;
  /** Fine della ricorrenza (compresa), facoltativa. */
  fineRicorrenza: Date | null;
  /** Minuti prima dell'inizio per ogni promemoria (0 = all'ora dell'evento). */
  promemoria: number[];
};

export type Ambito = 'solo' | 'serie';

// ---------------------------------------------------------------------------
// Logica pura
// ---------------------------------------------------------------------------

/** Minuscole, spazi ridotti e rimossi agli estremi. */
export function normalizzaTitolo(titolo: string): string {
  return titolo.toLocaleLowerCase('it-IT').replace(/\s+/g, ' ').trim();
}

/** Colore Android (#RRGGBB o #AARRGGBB) in #RRGGBB maiuscolo. */
export function normalizzaColore(colore: string | undefined | null): string {
  if (!colore) return '#6366F1';
  const c = colore.trim();
  if (/^#[0-9a-f]{8}$/i.test(c)) return `#${c.slice(3)}`.toUpperCase();
  if (/^#[0-9a-f]{6}$/i.test(c)) return c.toUpperCase();
  return '#6366F1';
}

export function descriviTipoAccount(tipo: string | undefined, locale: boolean | undefined): string {
  const t = (tipo ?? '').toLowerCase();
  if (locale || t === 'local') return 'Locale';
  if (t.includes('google')) return 'Google';
  if (t.includes('samsung') || t.includes('osp.app')) return 'Samsung';
  if (t.includes('exchange') || t.includes('outlook') || t.includes('microsoft')) return 'Exchange';
  if (t.includes('caldav')) return 'CalDAV';
  return tipo && tipo.length > 0 ? tipo : 'Altro';
}

/** Chiave di deduplica: titolo normalizzato + inizio + fine. */
export function chiaveDuplicato(e: Pick<EventoDevice, 'titolo' | 'inizio' | 'fine'>): string {
  return `${normalizzaTitolo(e.titolo)}|${e.inizio.getTime()}|${e.fine.getTime()}`;
}

/**
 * Unisce gli eventi uguali (stesso titolo normalizzato, stesso inizio, stessa fine) presenti in
 * calendari diversi. Mantiene come principale la prima occorrenza in un calendario modificabile.
 * Con `unisci = false` restituisce ogni evento separato.
 */
export function deduplicaEventi(
  eventi: EventoDevice[],
  modificabili: ReadonlySet<string> = new Set(),
  unisci = true,
): EventoUnito[] {
  if (!unisci) return eventi.map((e) => ({ ...e, calendari: [e.calendarId] }));
  const gruppi = new Map<string, EventoUnito>();
  for (const e of eventi) {
    const k = chiaveDuplicato(e);
    const esistente = gruppi.get(k);
    if (!esistente) {
      gruppi.set(k, { ...e, calendari: [e.calendarId] });
      continue;
    }
    if (esistente.calendari.includes(e.calendarId)) continue;
    const nuovoPrincipale =
      !modificabili.has(esistente.calendarId) && modificabili.has(e.calendarId);
    if (nuovoPrincipale) {
      gruppi.set(k, {
        ...e,
        luogo: e.luogo || esistente.luogo,
        note: e.note || esistente.note,
        calendari: [e.calendarId, ...esistente.calendari],
      });
    } else {
      esistente.calendari.push(e.calendarId);
      if (!esistente.luogo && e.luogo) esistente.luogo = e.luogo;
      if (!esistente.note && e.note) esistente.note = e.note;
    }
  }
  return [...gruppi.values()].sort(confrontaEventi);
}

export function confrontaEventi(a: EventoDevice, b: EventoDevice): number {
  if (a.tuttoIlGiorno !== b.tuttoIlGiorno) return a.tuttoIlGiorno ? -1 : 1;
  const d = a.inizio.getTime() - b.inizio.getTime();
  if (d !== 0) return d;
  return a.titolo.localeCompare(b.titolo, 'it');
}

/** true se l'evento occupa almeno una parte del giorno indicato. */
export function eventoNelGiorno(e: Pick<EventoDevice, 'inizio' | 'fine'>, giorno: Date): boolean {
  const da = startOfDay(giorno);
  const a = addDays(da, 1);
  if (e.fine.getTime() <= e.inizio.getTime()) {
    return e.inizio >= da && e.inizio < a;
  }
  return e.inizio < a && e.fine > da;
}

export function eventiDelGiorno<T extends Pick<EventoDevice, 'inizio' | 'fine'>>(
  eventi: T[],
  giorno: Date,
): T[] {
  return eventi.filter((e) => eventoNelGiorno(e, giorno));
}

export type Posizionato<T> = { evento: T; colonna: number; colonne: number };

/**
 * Dispone gli eventi con orario in colonne affiancate quando si sovrappongono
 * (per la vista giorno). Gli eventi devono essere dello stesso giorno.
 */
export function disponiInColonne<T extends Pick<EventoDevice, 'inizio' | 'fine'>>(
  eventi: T[],
): Posizionato<T>[] {
  const ordinati = [...eventi].sort(
    (a, b) => a.inizio.getTime() - b.inizio.getTime() || b.fine.getTime() - a.fine.getTime(),
  );
  const risultato: Posizionato<T>[] = [];
  let gruppo: Posizionato<T>[] = [];
  let fineGruppo = -Infinity;
  let fineColonne: number[] = [];

  const chiudiGruppo = () => {
    for (const p of gruppo) p.colonne = fineColonne.length;
    risultato.push(...gruppo);
    gruppo = [];
    fineColonne = [];
  };

  for (const e of ordinati) {
    const inizio = e.inizio.getTime();
    const fine = Math.max(e.fine.getTime(), inizio + 15 * 60 * 1000);
    if (inizio >= fineGruppo) {
      chiudiGruppo();
      fineGruppo = -Infinity;
    }
    let colonna = fineColonne.findIndex((f) => f <= inizio);
    if (colonna === -1) {
      colonna = fineColonne.length;
      fineColonne.push(fine);
    } else {
      fineColonne[colonna] = fine;
    }
    gruppo.push({ evento: e, colonna, colonne: 0 });
    fineGruppo = Math.max(fineGruppo, fine);
  }
  chiudiGruppo();
  return risultato;
}

/** Mezzanotte UTC della data locale indicata (formato richiesto da Android per "tutto il giorno"). */
export function aMezzanotteUtc(d: Date): Date {
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

/** Da mezzanotte UTC (eventi "tutto il giorno" di Android) alla mezzanotte locale dello stesso giorno. */
export function daMezzanotteUtc(d: Date): Date {
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

const FREQUENZE: Record<Exclude<Ricorrenza, 'nessuna'>, Calendar.Frequency> = {
  giornaliera: Calendar.Frequency?.DAILY ?? ('daily' as Calendar.Frequency),
  settimanale: Calendar.Frequency?.WEEKLY ?? ('weekly' as Calendar.Frequency),
  mensile: Calendar.Frequency?.MONTHLY ?? ('monthly' as Calendar.Frequency),
  annuale: Calendar.Frequency?.YEARLY ?? ('yearly' as Calendar.Frequency),
};

export function ricorrenzaDaRegola(regola: Calendar.RecurrenceRule | null | undefined): Ricorrenza {
  if (!regola) return 'nessuna';
  switch (String(regola.frequency).toLowerCase()) {
    case 'daily':
      return 'giornaliera';
    case 'weekly':
      return 'settimanale';
    case 'monthly':
      return 'mensile';
    case 'yearly':
      return 'annuale';
    default:
      return 'nessuna';
  }
}

/** Converte un Event di expo-calendar nel formato dell'app. */
export function normalizzaEvento(e: Calendar.Event): EventoDevice {
  const inizioGrezzo = new Date(e.startDate);
  const fineGrezza = new Date(e.endDate);
  const inizio = e.allDay ? daMezzanotteUtc(inizioGrezzo) : inizioGrezzo;
  let fine = e.allDay ? daMezzanotteUtc(fineGrezza) : fineGrezza;
  if (e.allDay && fine <= inizio) fine = addDays(inizio, 1);
  return {
    chiave: `${e.id}@${inizioGrezzo.toISOString()}`,
    id: String(e.id),
    calendarId: String(e.calendarId),
    titolo: e.title ?? '',
    inizio,
    fine,
    tuttoIlGiorno: Boolean(e.allDay),
    luogo: e.location ?? '',
    note: e.notes ?? '',
    ricorrente: Boolean(e.recurrenceRule),
    inizioIstanza: inizioGrezzo.toISOString(),
  };
}

function aDettagliEvento(d: DatiEvento): Omit<Partial<Calendar.Event>, 'id' | 'organizer'> {
  const inizio = d.tuttoIlGiorno ? aMezzanotteUtc(d.inizio) : d.inizio;
  let fine = d.tuttoIlGiorno ? aMezzanotteUtc(d.fine) : d.fine;
  if (fine <= inizio)
    fine = d.tuttoIlGiorno ? addDays(inizio, 1) : new Date(inizio.getTime() + 3600000);
  const regola: Calendar.RecurrenceRule | null =
    d.ricorrenza === 'nessuna'
      ? null
      : {
          frequency: FREQUENZE[d.ricorrenza],
          interval: 1,
          ...(d.fineRicorrenza ? { endDate: addDays(startOfDay(d.fineRicorrenza), 1) } : {}),
        };
  return {
    title: d.titolo.trim(),
    startDate: inizio,
    endDate: fine,
    allDay: d.tuttoIlGiorno,
    location: d.luogo.trim(),
    notes: d.note.trim(),
    timeZone: d.tuttoIlGiorno
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Rome',
    alarms: d.promemoria.map((m) => ({ relativeOffset: -m })),
    recurrenceRule: regola,
  };
}

// ---------------------------------------------------------------------------
// Accesso al telefono
// ---------------------------------------------------------------------------

export async function leggiCalendari(): Promise<CalendarioDevice[]> {
  const calendari = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  return calendari
    .map((c) => ({
      id: String(c.id),
      titolo: c.title || c.name || 'Calendario',
      account: c.source?.name ?? 'Senza account',
      tipoAccount: descriviTipoAccount(c.source?.type, c.source?.isLocalAccount),
      coloreOriginale: normalizzaColore(c.color),
      modificabile: Boolean(c.allowsModifications),
      primario: Boolean(c.isPrimary),
    }))
    .sort(
      (a, b) =>
        a.account.localeCompare(b.account, 'it') ||
        Number(b.primario) - Number(a.primario) ||
        a.titolo.localeCompare(b.titolo, 'it'),
    );
}

/** Legge le occorrenze (ricorrenze già espanse da Android) nell'intervallo. */
export async function leggiEventi(
  calendarIds: string[],
  da: Date,
  a: Date,
): Promise<EventoDevice[]> {
  if (calendarIds.length === 0) return [];
  const eventi = await Calendar.getEventsAsync(calendarIds, da, a);
  return eventi.map(normalizzaEvento).sort(confrontaEventi);
}

export type DettaglioSerie = {
  ricorrenza: Ricorrenza;
  fineRicorrenza: Date | null;
  promemoria: number[];
  inizioSerie: Date;
  fineSerie: Date;
};

export async function leggiDettaglioSerie(id: string): Promise<DettaglioSerie> {
  const e = await Calendar.getEventAsync(id);
  const fineRegola = e.recurrenceRule?.endDate ? new Date(e.recurrenceRule.endDate) : null;
  const inizio = new Date(e.startDate);
  const fine = e.endDate ? new Date(e.endDate) : inizio;
  return {
    ricorrenza: ricorrenzaDaRegola(e.recurrenceRule),
    fineRicorrenza: fineRegola ? addDays(fineRegola, -1) : null,
    promemoria: (e.alarms ?? [])
      .map((a) => (typeof a.relativeOffset === 'number' ? -a.relativeOffset : null))
      .filter((m): m is number => m !== null && m >= 0)
      .sort((x, y) => x - y),
    inizioSerie: e.allDay ? daMezzanotteUtc(inizio) : inizio,
    fineSerie: e.allDay ? daMezzanotteUtc(fine) : fine,
  };
}

export async function creaEvento(calendarId: string, dati: DatiEvento): Promise<string> {
  return Calendar.createEventAsync(calendarId, aDettagliEvento(dati));
}

/**
 * Modifica un evento.
 * - Evento singolo o "tutta la serie": aggiorna l'evento; per la serie lo spostamento
 *   dell'occorrenza viene applicato all'inizio della serie.
 * - "Solo questo" di una ricorrenza: annulla quell'occorrenza e crea un evento singolo
 *   con i nuovi dati nello stesso calendario (Android non permette di modificare una sola istanza).
 */
export async function modificaEvento(
  evento: Pick<EventoDevice, 'id' | 'calendarId' | 'ricorrente' | 'inizio' | 'inizioIstanza'>,
  dati: DatiEvento,
  ambito: Ambito,
): Promise<string> {
  if (evento.ricorrente && ambito === 'solo') {
    await Calendar.deleteEventAsync(evento.id, {
      instanceStartDate: evento.inizioIstanza,
      futureEvents: false,
    });
    return Calendar.createEventAsync(
      evento.calendarId,
      aDettagliEvento({ ...dati, ricorrenza: 'nessuna' }),
    );
  }
  let datiFinali = dati;
  if (evento.ricorrente) {
    const serie = await leggiDettaglioSerie(evento.id);
    const spostamento = dati.inizio.getTime() - evento.inizio.getTime();
    const durata = dati.fine.getTime() - dati.inizio.getTime();
    const inizio = new Date(serie.inizioSerie.getTime() + spostamento);
    datiFinali = { ...dati, inizio, fine: new Date(inizio.getTime() + durata) };
  }
  return Calendar.updateEventAsync(evento.id, aDettagliEvento(datiFinali));
}

export async function eliminaEvento(
  evento: Pick<EventoDevice, 'id' | 'ricorrente' | 'inizioIstanza'>,
  ambito: Ambito = 'serie',
): Promise<void> {
  if (evento.ricorrente && ambito === 'solo') {
    await Calendar.deleteEventAsync(evento.id, {
      instanceStartDate: evento.inizioIstanza,
      futureEvents: false,
    });
    return;
  }
  await Calendar.deleteEventAsync(evento.id);
}

/** Crea o aggiorna un evento semplice collegato a un record dell'app; restituisce l'id. */
export async function sincronizzaEventoSemplice(
  deviceEventId: string | null | undefined,
  calendarId: string,
  dati: Omit<DatiEvento, 'ricorrenza' | 'fineRicorrenza'>,
): Promise<string> {
  const completi: DatiEvento = { ...dati, ricorrenza: 'nessuna', fineRicorrenza: null };
  if (deviceEventId) {
    try {
      await Calendar.updateEventAsync(deviceEventId, aDettagliEvento(completi));
      return deviceEventId;
    } catch {
      // L'evento non esiste più sul telefono: lo ricreo.
    }
  }
  return Calendar.createEventAsync(calendarId, aDettagliEvento(completi));
}

export async function eliminaEventoSemplice(
  deviceEventId: string | null | undefined,
): Promise<void> {
  if (!deviceEventId) return;
  try {
    await Calendar.deleteEventAsync(deviceEventId);
  } catch {
    // già eliminato dal telefono
  }
}

export const permessiCalendario = {
  leggi: () => Calendar.getCalendarPermissionsAsync(),
  richiedi: () => Calendar.requestCalendarPermissionsAsync(),
};
