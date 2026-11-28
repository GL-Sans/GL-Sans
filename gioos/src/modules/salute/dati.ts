import { asc, desc, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { ripristina, spostaNelCestino } from '@/db/cestino';
import { db } from '@/db/client';
import {
  body,
  meals,
  physicalTests,
  sleep,
  workouts,
  workoutTemplates,
  type TipoAllenamento,
  type TipoPasto,
} from '@/db/schema';
import { adessoISO } from '@/lib/date';
import { uuid } from '@/lib/uuid';

export type Allenamento = typeof workouts.$inferSelect;
export type Template = typeof workoutTemplates.$inferSelect;
export type TestFisico = typeof physicalTests.$inferSelect;
export type Pasto = typeof meals.$inferSelect;
export type Sonno = typeof sleep.$inferSelect;
export type Peso = typeof body.$inferSelect;

export const TIPI_ALLENAMENTO: Record<TipoAllenamento, string> = {
  palestra: 'Palestra',
  corsa: 'Corsa',
  calisthenics: 'Calisthenics',
  altro: 'Altro',
};

export const PASTI: { valore: TipoPasto; etichetta: string }[] = [
  { valore: 'colazione', etichetta: 'Colazione' },
  { valore: 'pranzo', etichetta: 'Pranzo' },
  { valore: 'cena', etichetta: 'Cena' },
  { valore: 'spuntino', etichetta: 'Spuntino' },
];

// ---------- Hook ----------

export function useAllenamenti(): Allenamento[] {
  return useLiveQuery(
    db
      .select()
      .from(workouts)
      .where(isNull(workouts.deletedAt))
      .orderBy(desc(workouts.data), desc(workouts.createdAt)),
  ).data;
}
export function useTemplate(): Template[] {
  return useLiveQuery(
    db
      .select()
      .from(workoutTemplates)
      .where(isNull(workoutTemplates.deletedAt))
      .orderBy(asc(workoutTemplates.nome)),
  ).data;
}
export function useTestFisici(): TestFisico[] {
  return useLiveQuery(
    db
      .select()
      .from(physicalTests)
      .where(isNull(physicalTests.deletedAt))
      .orderBy(asc(physicalTests.data)),
  ).data;
}
export function usePasti(): Pasto[] {
  return useLiveQuery(
    db.select().from(meals).where(isNull(meals.deletedAt)).orderBy(desc(meals.data)),
  ).data;
}
export function useSonno(): Sonno[] {
  return useLiveQuery(
    db.select().from(sleep).where(isNull(sleep.deletedAt)).orderBy(desc(sleep.data)),
  ).data;
}
export function usePeso(): Peso[] {
  return useLiveQuery(db.select().from(body).where(isNull(body.deletedAt)).orderBy(desc(body.data)))
    .data;
}

// ---------- Allenamenti e template ----------

export type DatiAllenamento = Pick<
  Allenamento,
  | 'data'
  | 'tipo'
  | 'durataMinuti'
  | 'esercizi'
  | 'distanzaKm'
  | 'tempoSecondi'
  | 'sensazione'
  | 'note'
>;

export async function leggiAllenamento(id: string): Promise<Allenamento | undefined> {
  return (await db.select().from(workouts).where(eq(workouts.id, id)).limit(1))[0];
}

export async function salvaAllenamento(id: string | null, d: DatiAllenamento): Promise<string> {
  const adesso = adessoISO();
  if (id) {
    await db
      .update(workouts)
      .set({ ...d, updatedAt: adesso })
      .where(eq(workouts.id, id));
    return id;
  }
  const nuovo = uuid();
  await db.insert(workouts).values({ id: nuovo, ...d, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function eliminaAllenamento(id: string) {
  await spostaNelCestino('workouts', id);
  return () => ripristina('workouts', id);
}

export async function leggiTemplate(id: string): Promise<Template | undefined> {
  return (await db.select().from(workoutTemplates).where(eq(workoutTemplates.id, id)).limit(1))[0];
}

export async function salvaTemplate(
  id: string | null,
  d: Pick<Template, 'nome' | 'tipo' | 'esercizi'>,
): Promise<string> {
  const adesso = adessoISO();
  const pulito = { ...d, nome: d.nome.trim() };
  if (id) {
    await db
      .update(workoutTemplates)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(workoutTemplates.id, id));
    return id;
  }
  const nuovo = uuid();
  await db
    .insert(workoutTemplates)
    .values({ id: nuovo, ...pulito, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function eliminaTemplate(id: string) {
  await spostaNelCestino('workout_templates', id);
  return () => ripristina('workout_templates', id);
}

// ---------- Test fisici ----------

export async function leggiTest(id: string): Promise<TestFisico | undefined> {
  return (await db.select().from(physicalTests).where(eq(physicalTests.id, id)).limit(1))[0];
}

export async function salvaTest(
  id: string | null,
  d: Pick<TestFisico, 'nome' | 'data' | 'valore' | 'unita' | 'obiettivo' | 'miglioreAlto'>,
): Promise<string> {
  const adesso = adessoISO();
  const pulito = { ...d, nome: d.nome.trim(), unita: d.unita.trim() };
  if (id) {
    await db
      .update(physicalTests)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(physicalTests.id, id));
    return id;
  }
  const nuovo = uuid();
  await db
    .insert(physicalTests)
    .values({ id: nuovo, ...pulito, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function eliminaTest(id: string) {
  await spostaNelCestino('physical_tests', id);
  return () => ripristina('physical_tests', id);
}

// ---------- Pasti, sonno, peso ----------

export async function salvaPasto(
  id: string | null,
  d: Pick<Pasto, 'data' | 'pasto' | 'descrizione'>,
): Promise<void> {
  const adesso = adessoISO();
  if (id)
    await db
      .update(meals)
      .set({ ...d, descrizione: d.descrizione.trim(), updatedAt: adesso })
      .where(eq(meals.id, id));
  else
    await db.insert(meals).values({
      id: uuid(),
      ...d,
      descrizione: d.descrizione.trim(),
      createdAt: adesso,
      updatedAt: adesso,
    });
}

export async function eliminaPasto(id: string) {
  await spostaNelCestino('meals', id);
  return () => ripristina('meals', id);
}

/** Una registrazione per giorno: se esiste già per quella data viene aggiornata. */
export async function salvaSonno(d: Pick<Sonno, 'data' | 'ore' | 'qualita'>): Promise<void> {
  const adesso = adessoISO();
  const esistenti = (await db.select().from(sleep).where(eq(sleep.data, d.data))).filter(
    (r) => !r.deletedAt,
  );
  const primo = esistenti[0];
  if (primo)
    await db
      .update(sleep)
      .set({ ore: d.ore, qualita: d.qualita, updatedAt: adesso })
      .where(eq(sleep.id, primo.id));
  else await db.insert(sleep).values({ id: uuid(), ...d, createdAt: adesso, updatedAt: adesso });
}

export async function eliminaSonno(id: string) {
  await spostaNelCestino('sleep', id);
  return () => ripristina('sleep', id);
}

export async function salvaPeso(d: Pick<Peso, 'data' | 'pesoKg'>): Promise<void> {
  const adesso = adessoISO();
  const esistenti = (await db.select().from(body).where(eq(body.data, d.data))).filter(
    (r) => !r.deletedAt,
  );
  const primo = esistenti[0];
  if (primo)
    await db.update(body).set({ pesoKg: d.pesoKg, updatedAt: adesso }).where(eq(body.id, primo.id));
  else await db.insert(body).values({ id: uuid(), ...d, createdAt: adesso, updatedAt: adesso });
}

export async function eliminaPeso(id: string) {
  await spostaNelCestino('body', id);
  return () => ripristina('body', id);
}
