import { and, asc, eq, isNull, like, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import * as DocumentPicker from 'expo-document-picker';

import { ripristina, spostaNelCestino } from '@/db/cestino';
import { db } from '@/db/client';
import { documents, folders, type Area } from '@/db/schema';
import { copiaNellArchivio } from '@/lib/archivio';
import { adessoISO } from '@/lib/date';
import { mimeDaNome, nomeSicuro } from '@/lib/formati';
import { uuid } from '@/lib/uuid';

import { puoSpostareCartella } from './albero';

export type Cartella = typeof folders.$inferSelect;
export type Documento = typeof documents.$inferSelect;

export function useCartelle(): Cartella[] {
  const { data } = useLiveQuery(
    db.select().from(folders).where(isNull(folders.deletedAt)).orderBy(asc(folders.nome)),
  );
  return data;
}

export function useDocumenti(): Documento[] {
  const { data } = useLiveQuery(
    db.select().from(documents).where(isNull(documents.deletedAt)).orderBy(asc(documents.nome)),
  );
  return data;
}

export function useDocumento(id: string | undefined) {
  const { data, updatedAt } = useLiveQuery(
    db
      .select()
      .from(documents)
      .where(eq(documents.id, id ?? ''))
      .limit(1),
    [id],
  );
  return { documento: data[0], caricato: updatedAt !== undefined };
}

// ---------- Cartelle ----------

export async function creaCartella(nome: string, parentId: string | null): Promise<string> {
  const id = uuid();
  const adesso = adessoISO();
  await db
    .insert(folders)
    .values({ id, nome: nome.trim(), parentId, createdAt: adesso, updatedAt: adesso });
  return id;
}

export async function rinominaCartella(id: string, nome: string): Promise<void> {
  await db
    .update(folders)
    .set({ nome: nome.trim(), updatedAt: adessoISO() })
    .where(eq(folders.id, id));
}

export async function spostaCartella(id: string, destinazione: string | null): Promise<void> {
  const tutte = await db.select().from(folders).where(isNull(folders.deletedAt));
  if (!puoSpostareCartella(tutte, id, destinazione))
    throw new Error('Non puoi spostare una cartella dentro sé stessa');
  await db
    .update(folders)
    .set({ parentId: destinazione, updatedAt: adessoISO() })
    .where(eq(folders.id, id));
}

/** Elimina (nel cestino) una cartella vuota. */
export async function eliminaCartella(id: string): Promise<() => Promise<void>> {
  const [sotto, file] = await Promise.all([
    db
      .select({ id: folders.id })
      .from(folders)
      .where(and(isNull(folders.deletedAt), eq(folders.parentId, id)))
      .limit(1),
    db
      .select({ id: documents.id })
      .from(documents)
      .where(and(isNull(documents.deletedAt), eq(documents.cartellaId, id)))
      .limit(1),
  ]);
  if (sotto.length > 0 || file.length > 0)
    throw new Error('La cartella non è vuota: sposta o elimina prima il contenuto');
  await spostaNelCestino('folders', id);
  return () => ripristina('folders', id);
}

// ---------- Documenti ----------

/** Apre il selettore di file del telefono e copia i file scelti nell'archivio dell'app. */
export async function importaDocumenti(cartellaId: string | null): Promise<number> {
  const scelta = await DocumentPicker.getDocumentAsync({
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (scelta.canceled) return 0;
  let importati = 0;
  for (const a of scelta.assets) {
    const nome = nomeSicuro(a.name);
    const { percorso, dimensione } = await copiaNellArchivio(a.uri, nome);
    const adesso = adessoISO();
    await db.insert(documents).values({
      id: uuid(),
      nome,
      cartellaId,
      mime: a.mimeType ?? mimeDaNome(nome),
      dimensione: dimensione || a.size || 0,
      percorsoFile: percorso,
      createdAt: adesso,
      updatedAt: adesso,
    });
    importati++;
  }
  return importati;
}

export async function rinominaDocumento(id: string, nome: string): Promise<void> {
  await db
    .update(documents)
    .set({ nome: nomeSicuro(nome), updatedAt: adessoISO() })
    .where(eq(documents.id, id));
}

export async function spostaDocumento(id: string, cartellaId: string | null): Promise<void> {
  await db
    .update(documents)
    .set({ cartellaId, updatedAt: adessoISO() })
    .where(eq(documents.id, id));
}

export async function aggiornaEtichetteDocumento(
  id: string,
  tag: string[],
  area: Area | null,
): Promise<void> {
  await db.update(documents).set({ tag, area, updatedAt: adessoISO() }).where(eq(documents.id, id));
}

export async function eliminaDocumento(id: string): Promise<() => Promise<void>> {
  await spostaNelCestino('documents', id);
  return () => ripristina('documents', id);
}

/** Spazio occupato dai file (compresi quelli nel cestino, finché non viene svuotato). */
export async function spazioOccupato(): Promise<{
  attivi: number;
  cestino: number;
  numero: number;
}> {
  const righe = await db
    .select({ dimensione: documents.dimensione, deletedAt: documents.deletedAt })
    .from(documents);
  return righe.reduce(
    (acc, r) =>
      r.deletedAt
        ? { ...acc, cestino: acc.cestino + r.dimensione }
        : { ...acc, attivi: acc.attivi + r.dimensione, numero: acc.numero + 1 },
    { attivi: 0, cestino: 0, numero: 0 },
  );
}

export async function cercaDocumenti(testo: string) {
  const q = `%${testo}%`;
  return db
    .select()
    .from(documents)
    .where(and(isNull(documents.deletedAt), or(like(documents.nome, q), like(documents.tag, q))))
    .limit(30);
}
