import { and, asc, eq, isNull, like, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { ripristina, spostaNelCestino } from '@/db/cestino';
import { db } from '@/db/client';
import { hirewaveItems, type TipoHirewave } from '@/db/schema';
import { adessoISO } from '@/lib/date';
import { parseScadenza } from '@/lib/scadenze';
import { uuid } from '@/lib/uuid';

export type VoceHirewave = typeof hirewaveItems.$inferSelect;
export type DatiVoce = Pick<
  VoceHirewave,
  'tipo' | 'titolo' | 'data' | 'valore' | 'note' | 'fatto' | 'contatto'
>;

export const TIPI: Record<TipoHirewave, { etichetta: string; singolare: string }> = {
  todo: { etichetta: 'To-do', singolare: 'To-do' },
  scadenza: { etichetta: 'Scadenze', singolare: 'Scadenza' },
  contatto: { etichetta: 'Contatti', singolare: 'Contatto' },
  kpi: { etichetta: 'KPI', singolare: 'Valore KPI' },
};

export function useVociHirewave(): VoceHirewave[] {
  const { data } = useLiveQuery(
    db
      .select()
      .from(hirewaveItems)
      .where(isNull(hirewaveItems.deletedAt))
      .orderBy(asc(hirewaveItems.data), asc(hirewaveItems.titolo)),
  );
  return data;
}

export async function leggiVoce(id: string): Promise<VoceHirewave | undefined> {
  return (await db.select().from(hirewaveItems).where(eq(hirewaveItems.id, id)).limit(1))[0];
}

export async function salvaVoce(id: string | null, d: DatiVoce): Promise<string> {
  const adesso = adessoISO();
  const pulito = {
    ...d,
    titolo: d.titolo.trim(),
    note: d.note.trim(),
    contatto: d.contatto.trim(),
  };
  if (id) {
    await db
      .update(hirewaveItems)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(hirewaveItems.id, id));
    return id;
  }
  const nuovo = uuid();
  await db
    .insert(hirewaveItems)
    .values({ id: nuovo, ...pulito, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function impostaFatto(id: string, fatto: boolean): Promise<void> {
  await db
    .update(hirewaveItems)
    .set({ fatto, updatedAt: adessoISO() })
    .where(eq(hirewaveItems.id, id));
}

export async function eliminaVoce(id: string): Promise<() => Promise<void>> {
  await spostaNelCestino('hirewave_items', id);
  return () => ripristina('hirewave_items', id);
}

/** Serie storiche dei KPI raggruppate per nome (titolo), ordinate per data. */
export function serieKpi(
  voci: Pick<VoceHirewave, 'tipo' | 'titolo' | 'data' | 'valore'>[],
): Map<string, { data: string; valore: number }[]> {
  const serie = new Map<string, { data: string; valore: number }[]>();
  for (const v of voci) {
    if (v.tipo !== 'kpi' || v.valore === null || !v.data) continue;
    const nome = v.titolo.trim();
    serie.set(nome, [...(serie.get(nome) ?? []), { data: v.data, valore: v.valore }]);
  }
  for (const l of serie.values()) l.sort((a, b) => a.data.localeCompare(b.data));
  return serie;
}

export async function scadenzeHirewave(da: Date, a: Date) {
  const righe = await db.select().from(hirewaveItems).where(isNull(hirewaveItems.deletedAt));
  const inizio = new Date(da.getFullYear(), da.getMonth(), da.getDate());
  return righe.filter((r) => {
    if (r.tipo !== 'scadenza' && !(r.tipo === 'todo' && !r.fatto)) return false;
    const info = parseScadenza(r.data);
    return info !== null && info.data >= inizio && info.data < a;
  });
}

export async function cercaHirewave(testo: string) {
  const q = `%${testo}%`;
  return db
    .select()
    .from(hirewaveItems)
    .where(
      and(
        isNull(hirewaveItems.deletedAt),
        or(
          like(hirewaveItems.titolo, q),
          like(hirewaveItems.note, q),
          like(hirewaveItems.contatto, q),
        ),
      ),
    )
    .limit(30);
}
