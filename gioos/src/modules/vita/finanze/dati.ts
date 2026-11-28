import { and, desc, eq, isNull, like, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { ripristina, spostaNelCestino } from '@/db/cestino';
import { db } from '@/db/client';
import { budgets, savingsGoals, transactions } from '@/db/schema';
import { adessoISO } from '@/lib/date';
import { movimentiInCsv } from '@/lib/finanze';
import { uuid } from '@/lib/uuid';

export type MovimentoDb = typeof transactions.$inferSelect;
export type BudgetDb = typeof budgets.$inferSelect;
export type Risparmio = typeof savingsGoals.$inferSelect;

export function useMovimenti(): MovimentoDb[] {
  return useLiveQuery(
    db
      .select()
      .from(transactions)
      .where(isNull(transactions.deletedAt))
      .orderBy(desc(transactions.data), desc(transactions.createdAt)),
  ).data;
}
export function useBudget(): BudgetDb[] {
  return useLiveQuery(db.select().from(budgets).where(isNull(budgets.deletedAt))).data;
}
export function useRisparmi(): Risparmio[] {
  return useLiveQuery(db.select().from(savingsGoals).where(isNull(savingsGoals.deletedAt))).data;
}

export async function leggiMovimento(id: string): Promise<MovimentoDb | undefined> {
  return (await db.select().from(transactions).where(eq(transactions.id, id)).limit(1))[0];
}

export async function salvaMovimento(
  id: string | null,
  d: Pick<MovimentoDb, 'data' | 'tipo' | 'importo' | 'categoria' | 'conto' | 'note'>,
): Promise<void> {
  const adesso = adessoISO();
  const pulito = {
    ...d,
    categoria: d.categoria.trim(),
    conto: d.conto.trim(),
    note: d.note.trim(),
  };
  if (id)
    await db
      .update(transactions)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(transactions.id, id));
  else
    await db
      .insert(transactions)
      .values({ id: uuid(), ...pulito, createdAt: adesso, updatedAt: adesso });
}

export async function eliminaMovimento(id: string) {
  await spostaNelCestino('transactions', id);
  return () => ripristina('transactions', id);
}

/** Imposta (o aggiorna) il budget di una categoria per un mese. */
export async function salvaBudget(mese: string, categoria: string, limite: number): Promise<void> {
  const adesso = adessoISO();
  const esistente = (
    await db
      .select()
      .from(budgets)
      .where(and(eq(budgets.mese, mese), eq(budgets.categoria, categoria)))
  ).find((b) => !b.deletedAt);
  if (esistente)
    await db.update(budgets).set({ limite, updatedAt: adesso }).where(eq(budgets.id, esistente.id));
  else
    await db
      .insert(budgets)
      .values({ id: uuid(), mese, categoria, limite, createdAt: adesso, updatedAt: adesso });
}

export async function eliminaBudget(id: string) {
  await spostaNelCestino('budgets', id);
  return () => ripristina('budgets', id);
}

/** Copia i budget di un mese in un altro (senza sovrascrivere quelli già presenti). */
export async function copiaBudget(da: string, a: string): Promise<number> {
  const tutti = (await db.select().from(budgets).where(isNull(budgets.deletedAt))) as BudgetDb[];
  const presenti = new Set(tutti.filter((b) => b.mese === a).map((b) => b.categoria));
  const daCopiare = tutti.filter((b) => b.mese === da && !presenti.has(b.categoria));
  for (const b of daCopiare) await salvaBudget(a, b.categoria, b.limite);
  return daCopiare.length;
}

export async function salvaRisparmio(
  id: string | null,
  d: Pick<Risparmio, 'nome' | 'obiettivo' | 'accumulato' | 'scadenza'>,
): Promise<void> {
  const adesso = adessoISO();
  if (id)
    await db
      .update(savingsGoals)
      .set({ ...d, nome: d.nome.trim(), updatedAt: adesso })
      .where(eq(savingsGoals.id, id));
  else
    await db
      .insert(savingsGoals)
      .values({ id: uuid(), ...d, nome: d.nome.trim(), createdAt: adesso, updatedAt: adesso });
}

export async function eliminaRisparmio(id: string) {
  await spostaNelCestino('savings_goals', id);
  return () => ripristina('savings_goals', id);
}

/** Esporta i movimenti in CSV e apre la condivisione. */
export async function esportaCsv(elenco: MovimentoDb[], nomeFile: string): Promise<void> {
  const f = new File(Paths.cache, nomeFile);
  if (f.exists) f.delete();
  f.create();
  f.write(movimentiInCsv(elenco));
  await Sharing.shareAsync(f.uri, { mimeType: 'text/csv', dialogTitle: 'Esporta movimenti' });
}

export async function cercaMovimenti(testo: string) {
  const q = `%${testo}%`;
  return db
    .select()
    .from(transactions)
    .where(
      and(
        isNull(transactions.deletedAt),
        or(
          like(transactions.categoria, q),
          like(transactions.note, q),
          like(transactions.conto, q),
        ),
      ),
    )
    .orderBy(desc(transactions.data))
    .limit(30);
}
