import { addHours } from 'date-fns';
import { and, asc, desc, eq, isNull, like, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { ripristina, spostaNelCestino } from '@/db/cestino';
import { db } from '@/db/client';
import {
  exams,
  quizResults,
  studySessions,
  type FaseConcorso,
  type StatoConcorso,
} from '@/db/schema';
import { adessoISO } from '@/lib/date';
import { parseScadenza } from '@/lib/scadenze';
import { uuid } from '@/lib/uuid';
import { collegaEvento, scollegaEvento } from '@/modules/calendario/collegamento';

export type Concorso = typeof exams.$inferSelect;
export type Sessione = typeof studySessions.$inferSelect;
export type RisultatoQuiz = typeof quizResults.$inferSelect;

export const STATI_CONCORSO: Record<StatoConcorso, { etichetta: string; colore: string }> = {
  preparazione: { etichetta: 'In preparazione', colore: '#8B5CF6' },
  iscritto: { etichetta: 'Iscritto', colore: '#0EA5E9' },
  in_corso: { etichetta: 'In corso', colore: '#F59E0B' },
  superato: { etichetta: 'Superato', colore: '#22C55E' },
  non_superato: { etichetta: 'Non superato', colore: '#64748B' },
};

// ---------- Concorsi ----------

export function useConcorsi(): Concorso[] {
  const { data } = useLiveQuery(
    db.select().from(exams).where(isNull(exams.deletedAt)).orderBy(asc(exams.nome)),
  );
  return data;
}

export function useConcorso(id: string | undefined) {
  const { data, updatedAt } = useLiveQuery(
    db
      .select()
      .from(exams)
      .where(eq(exams.id, id ?? ''))
      .limit(1),
    [id],
  );
  return { concorso: data[0], caricato: updatedAt !== undefined };
}

export async function leggiConcorso(id: string): Promise<Concorso | undefined> {
  return (await db.select().from(exams).where(eq(exams.id, id)).limit(1))[0];
}

export async function salvaConcorso(
  id: string | null,
  d: { nome: string; ente: string; stato: StatoConcorso; note: string },
): Promise<string> {
  const adesso = adessoISO();
  const pulito = { nome: d.nome.trim(), ente: d.ente.trim(), stato: d.stato, note: d.note.trim() };
  if (id) {
    await db
      .update(exams)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(exams.id, id));
    return id;
  }
  const nuovo = uuid();
  await db.insert(exams).values({ id: nuovo, ...pulito, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function eliminaConcorso(id: string): Promise<() => Promise<void>> {
  await spostaNelCestino('exams', id);
  return () => ripristina('exams', id);
}

function datiEventoFase(concorso: Concorso, fase: FaseConcorso) {
  const info = parseScadenza(fase.data);
  if (!info) throw new Error('La fase non ha una data');
  return {
    titolo: `${concorso.nome} · ${fase.nome}`,
    inizio: info.data,
    fine: info.conOrario ? addHours(info.data, 2) : info.data,
    tuttoIlGiorno: !info.conOrario,
    luogo: fase.luogo ?? '',
    note: [concorso.ente, fase.esito ? `Esito: ${fase.esito}` : ''].filter(Boolean).join('\n'),
    promemoria: info.conOrario ? [120, 1440] : [1440],
  };
}

/**
 * Salva (aggiunge o modifica) una fase. Con `nelCalendario` crea/aggiorna l'evento nel calendario
 * del telefono; senza, elimina l'evento eventualmente collegato. Restituisce un avviso in caso di problemi col calendario.
 */
export async function salvaFase(
  concorsoId: string,
  fase: FaseConcorso,
  nelCalendario: boolean,
): Promise<string | null> {
  const concorso = await leggiConcorso(concorsoId);
  if (!concorso) throw new Error('Concorso non trovato');
  const prima = concorso.fasi.find((f) => f.id === fase.id);
  let finale: FaseConcorso = { ...fase, deviceEventId: prima?.deviceEventId };
  let avviso: string | null = null;
  try {
    if (nelCalendario && fase.data) {
      finale = {
        ...finale,
        deviceEventId: await collegaEvento(prima?.deviceEventId, datiEventoFase(concorso, finale)),
      };
    } else if (prima?.deviceEventId) {
      await scollegaEvento(prima.deviceEventId);
      finale = { ...finale, deviceEventId: undefined };
    }
  } catch (e) {
    avviso = `Fase salvata, ma il calendario non è stato aggiornato: ${e instanceof Error ? e.message : String(e)}`;
  }
  const fasi = prima
    ? concorso.fasi.map((f) => (f.id === fase.id ? finale : f))
    : [...concorso.fasi, finale];
  await db.update(exams).set({ fasi, updatedAt: adessoISO() }).where(eq(exams.id, concorsoId));
  return avviso;
}

export async function eliminaFase(concorsoId: string, faseId: string): Promise<void> {
  const concorso = await leggiConcorso(concorsoId);
  if (!concorso) return;
  const fase = concorso.fasi.find((f) => f.id === faseId);
  if (fase?.deviceEventId) await scollegaEvento(fase.deviceEventId).catch(() => undefined);
  await db
    .update(exams)
    .set({ fasi: concorso.fasi.filter((f) => f.id !== faseId), updatedAt: adessoISO() })
    .where(eq(exams.id, concorsoId));
}

// ---------- Sessioni ----------

export function useSessioni(): Sessione[] {
  const { data } = useLiveQuery(
    db
      .select()
      .from(studySessions)
      .where(isNull(studySessions.deletedAt))
      .orderBy(desc(studySessions.data)),
  );
  return data;
}

export async function leggiSessione(id: string): Promise<Sessione | undefined> {
  return (await db.select().from(studySessions).where(eq(studySessions.id, id)).limit(1))[0];
}

export async function salvaSessione(
  id: string | null,
  d: Pick<Sessione, 'examId' | 'materia' | 'data' | 'durataMinuti' | 'note'>,
): Promise<string> {
  const adesso = adessoISO();
  const pulito = { ...d, materia: d.materia.trim(), note: d.note.trim() };
  if (id) {
    await db
      .update(studySessions)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(studySessions.id, id));
    return id;
  }
  const nuovo = uuid();
  await db
    .insert(studySessions)
    .values({ id: nuovo, ...pulito, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function eliminaSessione(id: string): Promise<() => Promise<void>> {
  await spostaNelCestino('study_sessions', id);
  return () => ripristina('study_sessions', id);
}

// ---------- Quiz ----------

export function useQuiz(): RisultatoQuiz[] {
  const { data } = useLiveQuery(
    db
      .select()
      .from(quizResults)
      .where(isNull(quizResults.deletedAt))
      .orderBy(desc(quizResults.data)),
  );
  return data;
}

export async function leggiQuiz(id: string): Promise<RisultatoQuiz | undefined> {
  return (await db.select().from(quizResults).where(eq(quizResults.id, id)).limit(1))[0];
}

export async function salvaQuiz(
  id: string | null,
  d: Pick<RisultatoQuiz, 'examId' | 'materia' | 'data' | 'corrette' | 'totale' | 'durataMinuti'>,
): Promise<string> {
  const adesso = adessoISO();
  const pulito = { ...d, materia: d.materia.trim() };
  if (id) {
    await db
      .update(quizResults)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(quizResults.id, id));
    return id;
  }
  const nuovo = uuid();
  await db
    .insert(quizResults)
    .values({ id: nuovo, ...pulito, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function eliminaQuiz(id: string): Promise<() => Promise<void>> {
  await spostaNelCestino('quiz_results', id);
  return () => ripristina('quiz_results', id);
}

/** Materie già usate (per i suggerimenti). */
export function materieUsate(
  sessioni: { materia: string }[],
  quiz: { materia: string }[],
): string[] {
  return [...new Set([...sessioni, ...quiz].map((x) => x.materia.trim()).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b, 'it'),
  );
}

// ---------- Integrazioni ----------

export async function scadenzeFasi(da: Date, a: Date) {
  const righe = await db.select().from(exams).where(isNull(exams.deletedAt));
  const inizio = new Date(da.getFullYear(), da.getMonth(), da.getDate());
  return righe.flatMap((c) =>
    c.fasi
      .filter((f) => !f.deviceEventId)
      .flatMap((f) => {
        const info = parseScadenza(f.data);
        return info && info.data >= inizio && info.data < a ? [{ concorso: c, fase: f, info }] : [];
      }),
  );
}

export async function cercaConcorsi(testo: string) {
  const q = `%${testo}%`;
  return db
    .select()
    .from(exams)
    .where(
      and(
        isNull(exams.deletedAt),
        or(like(exams.nome, q), like(exams.ente, q), like(exams.note, q)),
      ),
    )
    .limit(30);
}
