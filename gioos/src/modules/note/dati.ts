import { and, desc, eq, isNull, like, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { ripristina, spostaNelCestino } from '@/db/cestino';
import { db } from '@/db/client';
import { notes, type Area } from '@/db/schema';
import { adessoISO } from '@/lib/date';
import { uuid } from '@/lib/uuid';

export type Nota = typeof notes.$inferSelect;
export type DatiNota = {
  titolo: string;
  corpo: string;
  tag: string[];
  area: Area | null;
  fissata: boolean;
};

export function useNote(): Nota[] {
  const { data } = useLiveQuery(
    db
      .select()
      .from(notes)
      .where(isNull(notes.deletedAt))
      .orderBy(desc(notes.fissata), desc(notes.updatedAt)),
  );
  return data;
}

export async function leggiNota(id: string): Promise<Nota | undefined> {
  const r = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
  return r[0];
}

export async function creaNota(d: DatiNota): Promise<string> {
  const id = uuid();
  const adesso = adessoISO();
  await db.insert(notes).values({ id, ...d, createdAt: adesso, updatedAt: adesso });
  return id;
}

export async function aggiornaNota(id: string, d: Partial<DatiNota>): Promise<void> {
  await db
    .update(notes)
    .set({ ...d, updatedAt: adessoISO() })
    .where(eq(notes.id, id));
}

export async function eliminaNota(id: string): Promise<() => Promise<void>> {
  await spostaNelCestino('notes', id);
  return () => ripristina('notes', id);
}

/** Tutti i tag usati, ordinati per frequenza. */
export function tagUsati(elenco: Pick<Nota, 'tag'>[]): string[] {
  const conteggi = new Map<string, number>();
  for (const n of elenco) for (const t of n.tag) conteggi.set(t, (conteggi.get(t) ?? 0) + 1);
  return [...conteggi.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'it'))
    .map(([t]) => t);
}

export function filtraNote<T extends Pick<Nota, 'titolo' | 'corpo' | 'tag'>>(
  elenco: T[],
  testo: string,
  tag: string | null,
): T[] {
  const q = testo.trim().toLowerCase();
  return elenco.filter(
    (n) =>
      (tag === null || n.tag.includes(tag)) &&
      (q === '' || `${n.titolo}\n${n.corpo}\n${n.tag.join(' ')}`.toLowerCase().includes(q)),
  );
}

export async function cercaNote(testo: string) {
  const q = `%${testo}%`;
  return db
    .select()
    .from(notes)
    .where(
      and(
        isNull(notes.deletedAt),
        or(like(notes.titolo, q), like(notes.corpo, q), like(notes.tag, q)),
      ),
    )
    .limit(30);
}
