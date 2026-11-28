import { and, asc, eq, isNull, like, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { ripristina, spostaNelCestino } from '@/db/cestino';
import { db } from '@/db/client';
import { goals, type Milestone, type StatoObiettivo } from '@/db/schema';
import { adessoISO } from '@/lib/date';
import { uuid } from '@/lib/uuid';

export type Obiettivo = typeof goals.$inferSelect;

export const STATI_OBIETTIVO: Record<StatoObiettivo, { etichetta: string; colore: string }> = {
  attivo: { etichetta: 'Attivo', colore: '#06B6D4' },
  raggiunto: { etichetta: 'Raggiunto', colore: '#22C55E' },
  abbandonato: { etichetta: 'Abbandonato', colore: '#64748B' },
};

/** Avanzamento da 0 a 1 in base alle milestone completate (1 se raggiunto). */
export function avanzamento(o: Pick<Obiettivo, 'stato' | 'milestone'>): number {
  if (o.stato === 'raggiunto') return 1;
  if (o.milestone.length === 0) return 0;
  return o.milestone.filter((m) => m.fatto).length / o.milestone.length;
}

export function useObiettivi(): Obiettivo[] {
  return useLiveQuery(
    db
      .select()
      .from(goals)
      .where(isNull(goals.deletedAt))
      .orderBy(asc(goals.scadenza), asc(goals.titolo)),
  ).data;
}

export function useObiettivo(id: string | undefined) {
  const { data, updatedAt } = useLiveQuery(
    db
      .select()
      .from(goals)
      .where(eq(goals.id, id ?? ''))
      .limit(1),
    [id],
  );
  return { obiettivo: data[0], caricato: updatedAt !== undefined };
}

export async function leggiObiettivo(id: string): Promise<Obiettivo | undefined> {
  return (await db.select().from(goals).where(eq(goals.id, id)).limit(1))[0];
}

export async function salvaObiettivo(
  id: string | null,
  d: Pick<Obiettivo, 'titolo' | 'area' | 'scadenza' | 'stato' | 'milestone' | 'perche'>,
): Promise<string> {
  const adesso = adessoISO();
  const pulito = { ...d, titolo: d.titolo.trim(), perche: d.perche.trim() };
  if (id) {
    await db
      .update(goals)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(goals.id, id));
    return id;
  }
  const nuovo = uuid();
  await db.insert(goals).values({ id: nuovo, ...pulito, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function aggiornaMilestone(id: string, milestone: Milestone[]): Promise<void> {
  await db.update(goals).set({ milestone, updatedAt: adessoISO() }).where(eq(goals.id, id));
}

export async function impostaStatoObiettivo(id: string, stato: StatoObiettivo): Promise<void> {
  await db.update(goals).set({ stato, updatedAt: adessoISO() }).where(eq(goals.id, id));
}

export async function eliminaObiettivo(id: string) {
  await spostaNelCestino('goals', id);
  return () => ripristina('goals', id);
}

export async function obiettiviAttivi(): Promise<Obiettivo[]> {
  return db
    .select()
    .from(goals)
    .where(and(isNull(goals.deletedAt), eq(goals.stato, 'attivo')));
}

export async function cercaObiettivi(testo: string) {
  const q = `%${testo}%`;
  return db
    .select()
    .from(goals)
    .where(and(isNull(goals.deletedAt), or(like(goals.titolo, q), like(goals.perche, q))))
    .limit(30);
}
