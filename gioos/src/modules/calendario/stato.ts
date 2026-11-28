import type { PermissionResponse } from 'expo-calendar/legacy';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useImpostazione } from '@/db/impostazioni';
import {
  deduplicaEventi,
  leggiCalendari,
  leggiEventi,
  permessiCalendario,
  type CalendarioDevice,
  type EventoUnito,
} from '@/lib/calendario-device';
import { raccogliScadenze } from '@/modules/registry';
import type { Scadenza } from '@/modules/tipi';

// ---------------------------------------------------------------------------
// Avviso di cambiamento (dopo creazione/modifica/eliminazione di eventi)
// ---------------------------------------------------------------------------

const ascoltatori = new Set<() => void>();

/** Da chiamare dopo ogni scrittura sul calendario del telefono o sulle scadenze. */
export function notificaCambioCalendario(): void {
  ascoltatori.forEach((f) => f());
}

function useCambioCalendario(callback: () => void): void {
  const ref = useRef(callback);
  useEffect(() => {
    ref.current = callback;
  }, [callback]);
  useEffect(() => {
    const f = () => ref.current();
    ascoltatori.add(f);
    return () => {
      ascoltatori.delete(f);
    };
  }, []);
}

/** Esegue la funzione quando l'app torna in primo piano. */
export function useAlRitornoInPrimoPiano(callback: () => void): void {
  const ref = useRef(callback);
  useEffect(() => {
    ref.current = callback;
  }, [callback]);
  useEffect(() => {
    let stato = AppState.currentState;
    const sub = AppState.addEventListener('change', (nuovo) => {
      if (stato !== 'active' && nuovo === 'active') ref.current();
      stato = nuovo;
    });
    return () => sub.remove();
  }, []);
}

// ---------------------------------------------------------------------------
// Cache degli ultimi eventi letti (per aprire il dettaglio senza rileggere tutto)
// ---------------------------------------------------------------------------

const cacheEventi = new Map<string, EventoUnito>();

export function eventoInCache(chiave: string): EventoUnito | undefined {
  return cacheEventi.get(chiave);
}

// ---------------------------------------------------------------------------
// Permessi
// ---------------------------------------------------------------------------

export function usePermessoCalendario() {
  const [permesso, setPermesso] = useState<PermissionResponse | null>(null);

  const aggiorna = useCallback(() => {
    permessiCalendario
      .leggi()
      .then(setPermesso)
      .catch(() => setPermesso(null));
  }, []);

  useEffect(aggiorna, [aggiorna]);
  useAlRitornoInPrimoPiano(aggiorna);

  const richiedi = useCallback(async () => {
    const r = await permessiCalendario.richiedi();
    setPermesso(r);
    return r;
  }, []);

  return {
    permesso,
    concesso: permesso?.granted === true,
    caricato: permesso !== null,
    puoChiedere: permesso?.canAskAgain !== false,
    richiedi,
  };
}

// ---------------------------------------------------------------------------
// Calendari del telefono
// ---------------------------------------------------------------------------

export type CalendarioConPreferenze = CalendarioDevice & { colore: string; visibile: boolean };

export function useCalendariDevice(attivo: boolean) {
  const nascosti = useImpostazione('calendariNascosti');
  const colori = useImpostazione('coloriCalendari');
  const [grezzi, setGrezzi] = useState<CalendarioDevice[]>([]);
  const [errore, setErrore] = useState<string | null>(null);
  const [caricato, setCaricato] = useState(false);

  const ricarica = useCallback(() => {
    if (!attivo) return;
    leggiCalendari()
      .then((c) => {
        // Nuovo stato solo se l'elenco è davvero cambiato (niente render inutili).
        setGrezzi((prima) => (JSON.stringify(prima) === JSON.stringify(c) ? prima : c));
        setErrore(null);
      })
      .catch((e: unknown) => setErrore(e instanceof Error ? e.message : String(e)))
      .finally(() => setCaricato(true));
  }, [attivo]);

  useEffect(ricarica, [ricarica]);
  useAlRitornoInPrimoPiano(ricarica);
  useCambioCalendario(ricarica);

  const calendari = useMemo<CalendarioConPreferenze[]>(
    () =>
      grezzi.map((c) => ({
        ...c,
        colore: colori[c.id] ?? c.coloreOriginale,
        visibile: !nascosti.includes(c.id),
      })),
    [grezzi, nascosti, colori],
  );

  return { calendari, errore, caricato, ricarica };
}

// ---------------------------------------------------------------------------
// Eventi + scadenze dei moduli in un intervallo
// ---------------------------------------------------------------------------

export type ElementoCalendario =
  | {
      tipo: 'evento';
      chiave: string;
      inizio: Date;
      fine: Date;
      tuttoIlGiorno: boolean;
      evento: EventoUnito;
      colore: string;
      account: string;
    }
  | {
      tipo: 'scadenza';
      chiave: string;
      inizio: Date;
      fine: Date;
      tuttoIlGiorno: boolean;
      scadenza: Scadenza;
      colore: string;
      account: null;
    };

function scadenzaInElemento(s: Scadenza): ElementoCalendario {
  const inizio = s.tuttoIlGiorno
    ? (() => {
        const [y, m, d] = s.data.slice(0, 10).split('-').map(Number);
        return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
      })()
    : new Date(s.data);
  const fine = s.tuttoIlGiorno ? new Date(inizio.getTime() + 86400000) : inizio;
  return {
    tipo: 'scadenza',
    chiave: s.chiave,
    inizio,
    fine,
    tuttoIlGiorno: s.tuttoIlGiorno,
    scadenza: s,
    colore: s.colore,
    account: null,
  };
}

export function ordinaElementi(a: ElementoCalendario, b: ElementoCalendario): number {
  if (a.tuttoIlGiorno !== b.tuttoIlGiorno) return a.tuttoIlGiorno ? -1 : 1;
  return a.inizio.getTime() - b.inizio.getTime();
}

/**
 * Carica eventi del telefono (solo calendari visibili, deduplicati) e scadenze dell'app.
 * Si aggiorna quando cambiano intervallo o impostazioni, quando l'app torna in primo piano
 * e dopo ogni modifica fatta dall'app.
 */
export function useElementiCalendario(da: Date, a: Date, filtroAccount: string | null = null) {
  const { concesso, caricato: permessoCaricato } = usePermessoCalendario();
  const { calendari, caricato: calendariCaricati } = useCalendariDevice(concesso);
  const unisci = useImpostazione('unisciDuplicatiCalendario');
  const [eventi, setEventi] = useState<EventoUnito[]>([]);
  const [scadenze, setScadenze] = useState<Scadenza[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);

  const daMs = da.getTime();
  const aMs = a.getTime();
  const visibili = useMemo(() => calendari.filter((c) => c.visibile), [calendari]);
  const chiaveVisibili = visibili.map((c) => c.id).join(',');
  const chiaveModificabili = calendari
    .filter((c) => c.modificabile)
    .map((c) => c.id)
    .join(',');

  const carica = useCallback(() => {
    const inizio = new Date(daMs);
    const fine = new Date(aMs);
    const modificabili = new Set(chiaveModificabili.split(',').filter(Boolean));
    return Promise.all([
      concesso && chiaveVisibili
        ? leggiEventi(chiaveVisibili.split(','), inizio, fine)
        : Promise.resolve([]),
      raccogliScadenze(inizio, fine),
    ])
      .then(([ev, sc]) => {
        const unite = deduplicaEventi(ev, modificabili, unisci);
        for (const e of unite) cacheEventi.set(e.chiave, e);
        // Aggiorna solo se qualcosa è cambiato: evita il "flash" a ogni ricarica.
        setEventi((prima) => (JSON.stringify(prima) === JSON.stringify(unite) ? prima : unite));
        setScadenze((prima) => (JSON.stringify(prima) === JSON.stringify(sc) ? prima : sc));
        setErrore(null);
      })
      .catch((e: unknown) => setErrore(e instanceof Error ? e.message : String(e)))
      .finally(() => setCaricamento(false));
  }, [daMs, aMs, concesso, chiaveVisibili, chiaveModificabili, unisci]);

  useEffect(() => {
    void carica();
  }, [carica]);

  const aggiorna = useCallback(() => {
    setCaricamento(true);
    void carica();
  }, [carica]);
  useAlRitornoInPrimoPiano(() => void carica());
  useCambioCalendario(() => void carica());

  const perId = useMemo(() => new Map(calendari.map((c) => [c.id, c])), [calendari]);

  const elementi = useMemo<ElementoCalendario[]>(() => {
    const daEventi: ElementoCalendario[] = eventi
      .map((e) => {
        const cal = perId.get(e.calendarId);
        return {
          tipo: 'evento' as const,
          chiave: e.chiave,
          inizio: e.inizio,
          fine: e.fine,
          tuttoIlGiorno: e.tuttoIlGiorno,
          evento: e,
          colore: cal?.colore ?? '#6366F1',
          account: cal?.account ?? '',
        };
      })
      .filter(
        (el) =>
          filtroAccount === null ||
          el.evento.calendari.some((id) => perId.get(id)?.account === filtroAccount),
      );
    const daScadenze = filtroAccount === null ? scadenze.map(scadenzaInElemento) : [];
    return [...daEventi, ...daScadenze].sort(ordinaElementi);
  }, [eventi, scadenze, perId, filtroAccount]);

  return {
    elementi,
    calendari,
    visibili,
    permessoConcesso: concesso,
    pronto: permessoCaricato && (!concesso || calendariCaricati),
    caricamento,
    errore,
    ricarica: aggiorna,
  };
}
