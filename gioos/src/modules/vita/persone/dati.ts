import { and, asc, desc, eq, isNull, like, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { ripristina, spostaNelCestino } from '@/db/cestino';
import { db } from '@/db/client';
import { interactions, people, type Relazione, type TipoInterazione } from '@/db/schema';
import { adessoISO, aGiornoISO } from '@/lib/date';
import { uuid } from '@/lib/uuid';

export type Persona = typeof people.$inferSelect;
export type Interazione = typeof interactions.$inferSelect;

export const RELAZIONI: Record<Relazione, string> = {
  amico: 'Amico',
  famiglia: 'Famiglia',
  lavoro: 'Lavoro',
  altro: 'Altro',
};
export const TIPI_INTERAZIONE: Record<TipoInterazione, string> = {
  visto: 'Visto',
  chiamata: 'Chiamata',
  messaggio: 'Messaggio',
};

export function usePersone(): Persona[] {
  return useLiveQuery(
    db.select().from(people).where(isNull(people.deletedAt)).orderBy(asc(people.nome)),
  ).data;
}

export function useInterazioni(personId: string | undefined): Interazione[] {
  return useLiveQuery(
    db
      .select()
      .from(interactions)
      .where(and(isNull(interactions.deletedAt), eq(interactions.personId, personId ?? '')))
      .orderBy(desc(interactions.data), desc(interactions.createdAt)),
    [personId],
  ).data;
}

export async function leggiPersona(id: string): Promise<Persona | undefined> {
  return (await db.select().from(people).where(eq(people.id, id)).limit(1))[0];
}

export async function salvaPersona(
  id: string | null,
  d: Pick<Persona, 'nome' | 'relazione' | 'telefono' | 'compleanno' | 'frequenzaGiorni' | 'note'>,
): Promise<string> {
  const adesso = adessoISO();
  const pulito = {
    ...d,
    nome: d.nome.trim(),
    telefono: d.telefono?.trim() || null,
    note: d.note.trim(),
  };
  if (id) {
    await db
      .update(people)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(people.id, id));
    return id;
  }
  const nuovo = uuid();
  await db.insert(people).values({ id: nuovo, ...pulito, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function eliminaPersona(id: string) {
  await spostaNelCestino('people', id);
  return () => ripristina('people', id);
}

/** Ricalcola people.ultimoContatto come la data più recente tra le interazioni attive. */
export async function aggiornaUltimoContatto(personId: string): Promise<void> {
  const elenco = await db
    .select({ data: interactions.data })
    .from(interactions)
    .where(and(eq(interactions.personId, personId), isNull(interactions.deletedAt)));
  const ultimo =
    elenco
      .map((i) => i.data)
      .sort()
      .pop() ?? null;
  await db
    .update(people)
    .set({ ultimoContatto: ultimo, updatedAt: adessoISO() })
    .where(eq(people.id, personId));
}

export async function registraInterazione(
  personId: string,
  tipo: TipoInterazione,
  data: string = aGiornoISO(new Date()),
  note = '',
): Promise<string> {
  const adesso = adessoISO();
  const id = uuid();
  await db
    .insert(interactions)
    .values({ id, personId, data, tipo, note: note.trim(), createdAt: adesso, updatedAt: adesso });
  await aggiornaUltimoContatto(personId);
  return id;
}

export async function eliminaInterazione(i: Pick<Interazione, 'id' | 'personId'>) {
  await spostaNelCestino('interactions', i.id);
  await aggiornaUltimoContatto(i.personId);
  return async () => {
    await ripristina('interactions', i.id);
    await aggiornaUltimoContatto(i.personId);
  };
}

export async function tuttePersone(): Promise<Persona[]> {
  return db.select().from(people).where(isNull(people.deletedAt));
}

export async function cercaPersone(testo: string) {
  const q = `%${testo}%`;
  return db
    .select()
    .from(people)
    .where(
      and(
        isNull(people.deletedAt),
        or(like(people.nome, q), like(people.note, q), like(people.telefono, q)),
      ),
    )
    .limit(30);
}
