import { addMinutes } from 'date-fns';
import { and, asc, desc, eq, isNull, like, or } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { ripristina, spostaNelCestino } from '@/db/cestino';
import { db } from '@/db/client';
import { follettoAppointments, follettoClients, type EsitoAppuntamento } from '@/db/schema';
import { adessoISO } from '@/lib/date';
import { uuid } from '@/lib/uuid';
import { collegaEvento, scollegaEvento } from '@/modules/calendario/collegamento';

export type Cliente = typeof follettoClients.$inferSelect;
export type Appuntamento = typeof follettoAppointments.$inferSelect;
export type DatiCliente = Pick<Cliente, 'nome' | 'telefono' | 'citta' | 'indirizzo' | 'note'>;
export type DatiAppuntamento = Pick<
  Appuntamento,
  'clienteId' | 'dataOra' | 'esito' | 'prodotto' | 'importoVendita' | 'provvigioneLorda' | 'note'
>;

export const ESITI: Record<EsitoAppuntamento, { etichetta: string; colore: string }> = {
  programmato: { etichetta: 'Programmato', colore: '#6366F1' },
  venduto: { etichetta: 'Venduto', colore: '#22C55E' },
  non_venduto: { etichetta: 'Non venduto', colore: '#EF4444' },
  rimandato: { etichetta: 'Rimandato', colore: '#F59E0B' },
  annullato: { etichetta: 'Annullato', colore: '#64748B' },
};

/** Durata predefinita di una dimostrazione nel calendario. */
export const DURATA_MINUTI = 90;

export function useClienti(): Cliente[] {
  const { data } = useLiveQuery(
    db
      .select()
      .from(follettoClients)
      .where(isNull(follettoClients.deletedAt))
      .orderBy(asc(follettoClients.nome)),
  );
  return data;
}

export function useAppuntamenti(): Appuntamento[] {
  const { data } = useLiveQuery(
    db
      .select()
      .from(follettoAppointments)
      .where(isNull(follettoAppointments.deletedAt))
      .orderBy(desc(follettoAppointments.dataOra)),
  );
  return data;
}

export async function leggiCliente(id: string): Promise<Cliente | undefined> {
  return (await db.select().from(follettoClients).where(eq(follettoClients.id, id)).limit(1))[0];
}

export async function leggiAppuntamento(id: string): Promise<Appuntamento | undefined> {
  return (
    await db.select().from(follettoAppointments).where(eq(follettoAppointments.id, id)).limit(1)
  )[0];
}

export async function salvaCliente(id: string | null, d: DatiCliente): Promise<string> {
  const adesso = adessoISO();
  const pulito = {
    nome: d.nome.trim(),
    telefono: d.telefono.trim(),
    citta: d.citta.trim(),
    indirizzo: d.indirizzo.trim(),
    note: d.note.trim(),
  };
  if (id) {
    await db
      .update(follettoClients)
      .set({ ...pulito, updatedAt: adesso })
      .where(eq(follettoClients.id, id));
    return id;
  }
  const nuovo = uuid();
  await db
    .insert(follettoClients)
    .values({ id: nuovo, ...pulito, createdAt: adesso, updatedAt: adesso });
  return nuovo;
}

export async function eliminaCliente(id: string): Promise<() => Promise<void>> {
  await spostaNelCestino('folletto_clients', id);
  return () => ripristina('folletto_clients', id);
}

function datiEvento(app: DatiAppuntamento, cliente: Cliente | undefined) {
  const inizio = new Date(app.dataOra);
  return {
    titolo: `Folletto · ${cliente?.nome ?? 'Cliente'}`,
    inizio,
    fine: addMinutes(inizio, DURATA_MINUTI),
    tuttoIlGiorno: false,
    luogo: [cliente?.indirizzo, cliente?.citta].filter(Boolean).join(', '),
    note: [
      app.prodotto && `Prodotto: ${app.prodotto}`,
      cliente?.telefono && `Tel. ${cliente.telefono}`,
      app.note,
    ]
      .filter(Boolean)
      .join('\n'),
    promemoria: [60],
  };
}

/**
 * Salva l'appuntamento. Con `nelCalendario` crea o aggiorna l'evento nel calendario predefinito
 * del telefono e ne memorizza l'id; senza, elimina l'eventuale evento collegato.
 * Restituisce un avviso se il calendario non è stato aggiornato.
 */
export async function salvaAppuntamento(
  id: string | null,
  d: DatiAppuntamento,
  nelCalendario: boolean,
): Promise<{ id: string; avviso: string | null }> {
  const adesso = adessoISO();
  const prima = id ? await leggiAppuntamento(id) : undefined;
  const appId = id ?? uuid();
  if (id)
    await db
      .update(follettoAppointments)
      .set({ ...d, updatedAt: adesso })
      .where(eq(follettoAppointments.id, id));
  else
    await db
      .insert(follettoAppointments)
      .values({ id: appId, ...d, createdAt: adesso, updatedAt: adesso });

  let avviso: string | null = null;
  try {
    if (nelCalendario) {
      const cliente = await leggiCliente(d.clienteId);
      const eventId = await collegaEvento(prima?.deviceEventId, datiEvento(d, cliente));
      await db
        .update(follettoAppointments)
        .set({ deviceEventId: eventId })
        .where(eq(follettoAppointments.id, appId));
    } else if (prima?.deviceEventId) {
      await scollegaEvento(prima.deviceEventId);
      await db
        .update(follettoAppointments)
        .set({ deviceEventId: null })
        .where(eq(follettoAppointments.id, appId));
    }
  } catch (e) {
    avviso = `Appuntamento salvato, ma il calendario non è stato aggiornato: ${e instanceof Error ? e.message : String(e)}`;
  }
  return { id: appId, avviso };
}

export async function impostaEsito(id: string, esito: EsitoAppuntamento): Promise<void> {
  await db
    .update(follettoAppointments)
    .set({ esito, updatedAt: adessoISO() })
    .where(eq(follettoAppointments.id, id));
}

/** Nel cestino; elimina anche l'evento collegato dal calendario del telefono. */
export async function eliminaAppuntamento(id: string): Promise<void> {
  const a = await leggiAppuntamento(id);
  await spostaNelCestino('folletto_appointments', id);
  if (a?.deviceEventId) {
    await scollegaEvento(a.deviceEventId).catch(() => undefined);
    await db
      .update(follettoAppointments)
      .set({ deviceEventId: null })
      .where(eq(follettoAppointments.id, id));
  }
}

export async function appuntamentiNelPeriodo(da: Date, a: Date) {
  const righe = await db
    .select({ app: follettoAppointments, nome: follettoClients.nome })
    .from(follettoAppointments)
    .leftJoin(follettoClients, eq(follettoClients.id, follettoAppointments.clienteId))
    .where(isNull(follettoAppointments.deletedAt));
  return righe.filter((r) => {
    const t = new Date(r.app.dataOra).getTime();
    return (
      t >= da.getTime() &&
      t < a.getTime() &&
      (r.app.esito === 'programmato' || r.app.esito === 'rimandato')
    );
  });
}

export async function cercaClienti(testo: string) {
  const q = `%${testo}%`;
  return db
    .select()
    .from(follettoClients)
    .where(
      and(
        isNull(follettoClients.deletedAt),
        or(
          like(follettoClients.nome, q),
          like(follettoClients.citta, q),
          like(follettoClients.telefono, q),
          like(follettoClients.note, q),
        ),
      ),
    )
    .limit(30);
}
