import { and, asc, eq, isNull, like, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { spostaNelCestino, ripristina } from '@/db/cestino';
import { db } from '@/db/client';
import {
  tasks,
  type Area,
  type PrioritaTask,
  type StatoTask,
  type VoceChecklist,
} from '@/db/schema';
import { adessoISO, aGiornoISO } from '@/lib/date';
import { annullaNotifica, pianifica, type NotificaPianificata } from '@/lib/notifiche';
import { momentoNotifica, parseScadenza } from '@/lib/scadenze';
import { uuid } from '@/lib/uuid';

export type Task = typeof tasks.$inferSelect;

export type DatiTask = {
  titolo: string;
  area: Area;
  scadenza: string | null;
  priorita: PrioritaTask;
  stato: StatoTask;
  checklist: VoceChecklist[];
  note: string;
  notifica: boolean;
  goalId: string | null;
};

export const ETICHETTE_STATO: Record<StatoTask, string> = {
  da_fare: 'Da fare',
  in_corso: 'In corso',
  fatto: 'Fatto',
};

export const ETICHETTE_PRIORITA: Record<PrioritaTask, string> = {
  alta: 'Alta',
  media: 'Media',
  bassa: 'Bassa',
};

const attivi = isNull(tasks.deletedAt);

export function useTasks(): Task[] {
  const { data } = useLiveQuery(db.select().from(tasks).where(attivi).orderBy(asc(tasks.scadenza)));
  return data;
}

export function useTask(id: string | undefined): { task: Task | undefined; caricato: boolean } {
  const { data, updatedAt } = useLiveQuery(
    db
      .select()
      .from(tasks)
      .where(eq(tasks.id, id ?? ''))
      .limit(1),
    [id],
  );
  return { task: data[0], caricato: updatedAt !== undefined };
}

export function useTasksDiObiettivo(goalId: string): Task[] {
  const { data } = useLiveQuery(
    db
      .select()
      .from(tasks)
      .where(and(attivi, eq(tasks.goalId, goalId)))
      .orderBy(asc(tasks.scadenza)),
    [goalId],
  );
  return data;
}

export async function leggiTask(id: string): Promise<Task | undefined> {
  const r = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  return r[0];
}

function notificaDelTask(
  t: Pick<Task, 'id' | 'titolo' | 'scadenza' | 'stato' | 'notifica' | 'deletedAt'>,
): NotificaPianificata | null {
  if (!t.notifica || t.stato === 'fatto' || t.deletedAt) return null;
  const quando = momentoNotifica(t.scadenza);
  if (!quando) return null;
  return {
    id: `task:${t.id}`,
    titolo: `Scadenza: ${t.titolo}`,
    corpo: parseScadenza(t.scadenza)?.conOrario ? 'È il momento di occupartene.' : 'Scade oggi.',
    data: quando,
    url: `/attivita/${t.id}`,
  };
}

/** Pianifica (o annulla) la notifica del singolo task e salva l'identificativo. */
async function aggiornaNotifica(id: string): Promise<void> {
  const t = await leggiTask(id);
  if (!t) return;
  await annullaNotifica(`task:${id}`);
  const n = notificaDelTask(t);
  const pianificata = n ? await pianifica(n).catch(() => null) : null;
  if ((t.notificaId ?? null) !== pianificata) {
    await db.update(tasks).set({ notificaId: pianificata }).where(eq(tasks.id, id));
  }
}

export async function creaTask(d: DatiTask): Promise<string> {
  const id = uuid();
  const adesso = adessoISO();
  await db.insert(tasks).values({
    id,
    ...d,
    titolo: d.titolo.trim(),
    completatoIl: d.stato === 'fatto' ? adesso : null,
    createdAt: adesso,
    updatedAt: adesso,
  });
  await aggiornaNotifica(id);
  return id;
}

export async function aggiornaTask(id: string, d: DatiTask): Promise<void> {
  const prima = await leggiTask(id);
  const adesso = adessoISO();
  await db
    .update(tasks)
    .set({
      ...d,
      titolo: d.titolo.trim(),
      completatoIl: d.stato === 'fatto' ? (prima?.completatoIl ?? adesso) : null,
      updatedAt: adesso,
    })
    .where(eq(tasks.id, id));
  await aggiornaNotifica(id);
}

export async function impostaStato(id: string, stato: StatoTask): Promise<void> {
  const adesso = adessoISO();
  await db
    .update(tasks)
    .set({ stato, completatoIl: stato === 'fatto' ? adesso : null, updatedAt: adesso })
    .where(eq(tasks.id, id));
  await aggiornaNotifica(id);
}

export async function aggiornaChecklist(id: string, checklist: VoceChecklist[]): Promise<void> {
  await db.update(tasks).set({ checklist, updatedAt: adessoISO() }).where(eq(tasks.id, id));
}

/** Sposta nel cestino; restituisce la funzione per annullare. */
export async function eliminaTask(id: string): Promise<() => Promise<void>> {
  await spostaNelCestino('tasks', id);
  await annullaNotifica(`task:${id}`);
  return async () => {
    await ripristina('tasks', id);
    await aggiornaNotifica(id);
  };
}

// ---------- Integrazioni con calendario, notifiche, riepilogo, ricerca ----------

export async function scadenzeTask(da: Date, a: Date) {
  const righe = await db.select().from(tasks).where(attivi);
  return righe
    .filter((t) => t.stato !== 'fatto')
    .flatMap((t) => {
      const info = parseScadenza(t.scadenza);
      if (
        !info ||
        info.data < new Date(da.getFullYear(), da.getMonth(), da.getDate()) ||
        info.data >= a
      )
        return [];
      return [{ t, info }];
    });
}

export async function notificheTask(): Promise<NotificaPianificata[]> {
  const righe = await db
    .select()
    .from(tasks)
    .where(and(attivi, eq(tasks.notifica, true)));
  return righe.map(notificaDelTask).filter((n): n is NotificaPianificata => n !== null);
}

/** Numero di task aperti in scadenza nel giorno (per oggi include gli scaduti). */
export async function contaTaskDelGiorno(giorno: Date): Promise<number> {
  const righe = await db.select().from(tasks).where(attivi);
  const chiave = aGiornoISO(giorno);
  const oggi = aGiornoISO(new Date());
  return righe.filter((t) => {
    if (t.stato === 'fatto' || !t.scadenza) return false;
    const g = t.scadenza.slice(0, 10);
    return g === chiave || (chiave === oggi && g < oggi);
  }).length;
}

export async function cercaTask(testo: string) {
  const q = `%${testo}%`;
  return db
    .select()
    .from(tasks)
    .where(and(attivi, or(like(tasks.titolo, q), like(tasks.note, q))))
    .limit(30);
}
