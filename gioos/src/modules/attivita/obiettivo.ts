import { asc, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { db } from '@/db/client';
import { goals } from '@/db/schema';

/** Titolo dell'obiettivo collegato a un task (se esiste ancora). */
export function useTitoloObiettivo(goalId: string | null): string | null {
  const { data } = useLiveQuery(
    db
      .select({ titolo: goals.titolo, deletedAt: goals.deletedAt })
      .from(goals)
      .where(eq(goals.id, goalId ?? ''))
      .limit(1),
    [goalId],
  );
  const g = data[0];
  return g && !g.deletedAt ? g.titolo : null;
}

/** Obiettivi attivi (per collegarli a un task). */
export function useObiettiviAttivi(): { id: string; titolo: string }[] {
  const { data } = useLiveQuery(
    db
      .select({ id: goals.id, titolo: goals.titolo, stato: goals.stato })
      .from(goals)
      .where(isNull(goals.deletedAt))
      .orderBy(asc(goals.titolo)),
  );
  return data.filter((g) => g.stato === 'attivo');
}
