/**
 * Timer di studio calcolato dall'orario di inizio: continua a contare anche con l'app
 * in background o chiusa, perché lo stato salvato contiene solo istanti e durate.
 */
export type StatoTimer = {
  /** Istante (ms) dell'ultima ripartenza; null se in pausa o fermo. */
  inizioMs: number | null;
  /** Tempo già accumulato prima dell'ultima ripartenza. */
  accumulatoMs: number;
  materia: string;
  examId: string | null;
  /** Istante del primo avvio (per la data della sessione). */
  avviatoIlMs: number | null;
};

export const TIMER_FERMO: StatoTimer = {
  inizioMs: null,
  accumulatoMs: 0,
  materia: '',
  examId: null,
  avviatoIlMs: null,
};

export function inCorso(t: StatoTimer): boolean {
  return t.inizioMs !== null;
}

export function attivo(t: StatoTimer): boolean {
  return t.inizioMs !== null || t.accumulatoMs > 0;
}

export function trascorsoMs(t: StatoTimer, adessoMs: number = Date.now()): number {
  return t.accumulatoMs + (t.inizioMs !== null ? Math.max(0, adessoMs - t.inizioMs) : 0);
}

export function avvia(t: StatoTimer, adessoMs: number = Date.now()): StatoTimer {
  if (t.inizioMs !== null) return t;
  return { ...t, inizioMs: adessoMs, avviatoIlMs: t.avviatoIlMs ?? adessoMs };
}

export function pausa(t: StatoTimer, adessoMs: number = Date.now()): StatoTimer {
  if (t.inizioMs === null) return t;
  return { ...t, inizioMs: null, accumulatoMs: trascorsoMs(t, adessoMs) };
}

/** "1:05:09" oppure "25:03". */
export function formatDurata(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const due = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${due(m)}:${due(sec)}` : `${due(m)}:${due(sec)}`;
}

/** Minuti interi (almeno 1 se è passato qualche secondo). */
export function minutiDa(ms: number): number {
  return ms <= 0 ? 0 : Math.max(1, Math.round(ms / 60000));
}

/** "1 h 30 min", "45 min". */
export function formatMinuti(minuti: number): string {
  const h = Math.floor(minuti / 60);
  const m = Math.round(minuti % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
