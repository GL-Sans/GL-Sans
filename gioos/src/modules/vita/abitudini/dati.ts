import { and, asc, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { ripristina, spostaNelCestino } from '@/db/cestino';
import { db } from '@/db/client';
import { habitLogs, habits } from '@/db/schema';
import { adessoISO } from '@/lib/date';
import { annullaNotifica } from '@/lib/notifiche';
import { uuid } from '@/lib/uuid';

export type Abitudine = typeof habits.$inferSelect;
export type Registro = typeof habitLogs.$inferSelect;

export function useAbitudini(): Abitudine[] {
  return useLiveQuery(
    db.select().from(habits).where(isNull(habits.deletedAt)).orderBy(asc(habits.nome)),
  ).data;
}

export function useRegistri(): Registro[] {
  return useLiveQuery(db.select().from(habitLogs).where(isNull(habitLogs.deletedAt))).data;
}

/** Giorni fatti per abitudine. */
export function giorniPerAbitudine(
  registri: Pick<Registro, 'habitId' | 'data'>[],
): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const r of registri) m.set(r.habitId, [...(m.get(r.habitId) ?? []), r.data]);
  return m;
}

export async function leggiAbitudine(id: string): Promise<Abitudine | undefined> {
  return (await db.select().from(habits).where(eq(habits.id, id)).limit(1))[0];
}

export async function salvaAbitudine(
  id: string | null,
  d: Pick<
    Abitudine,
    'nome' | 'area' | 'frequenza' | 'obiettivoSettimanale' | 'orarioPromemoria' | 'attiva'
  >,
): Promise<string> {
  const adesso = adessoISO();
  const pulito = {
    ...d,
    nome: d.nome.trim(),
    obiettivoSettimanale: d.frequenza === 'settimanale' ? d.obiettivoSettimanale : null,
  };
  if (id) {
    await db
      .update(habits)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(habits.id, id));
    return id;
  }
  const nuovo = uuid();
  await db.insert(habits).values({ id: nuovo, ...pulito, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function eliminaAbitudine(id: string) {
  await spostaNelCestino('habits', id);
  return () => ripristina('habits', id);
}

/**
 * Segna/toglie un giorno. Per il vincolo di unicità (habitId, data) un registro cancellato
 * viene ripristinato invece di crearne uno nuovo.
 */
export async function impostaGiorno(habitId: string, data: string, fatto: boolean): Promise<void> {
  const adesso = adessoISO();
  const esistente = (
    await db
      .select()
      .from(habitLogs)
      .where(and(eq(habitLogs.habitId, habitId), eq(habitLogs.data, data)))
      .limit(1)
  )[0];
  if (fatto) {
    // Il promemoria di quel giorno non serve più.
    await annullaNotifica(`abitudine:${habitId}:${data}`);
    if (!esistente)
      await db
        .insert(habitLogs)
        .values({ id: uuid(), habitId, data, createdAt: adesso, updatedAt: adesso });
    else if (esistente.deletedAt)
      await db
        .update(habitLogs)
        .set({ deletedAt: null, updatedAt: adesso })
        .where(eq(habitLogs.id, esistente.id));
  } else if (esistente && !esistente.deletedAt) {
    await db
      .update(habitLogs)
      .set({ deletedAt: adesso, updatedAt: adesso })
      .where(eq(habitLogs.id, esistente.id));
  }
}

export async function abitudiniConRegistri() {
  const [h, r] = await Promise.all([
    db.select().from(habits).where(isNull(habits.deletedAt)),
    db.select().from(habitLogs).where(isNull(habitLogs.deletedAt)),
  ]);
  return { abitudini: h, giorni: giorniPerAbitudine(r) };
}
