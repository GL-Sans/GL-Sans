import { leggiImpostazione } from '@/db/impostazioni';
import {
  eliminaEventoSemplice,
  leggiCalendari,
  permessiCalendario,
  sincronizzaEventoSemplice,
  type DatiEvento,
} from '@/lib/calendario-device';

import { notificaCambioCalendario } from './stato';

/** Calendario in cui creare gli eventi dei moduli (predefinito o primo modificabile visibile). */
export async function calendarioPerNuoviEventi(): Promise<string> {
  let permesso = await permessiCalendario.leggi();
  if (!permesso.granted && permesso.canAskAgain) permesso = await permessiCalendario.richiedi();
  if (!permesso.granted)
    throw new Error(
      'Serve il permesso del calendario (Impostazioni di Android → App → GioOS → Autorizzazioni)',
    );
  const [calendari, predefinito, nascosti] = await Promise.all([
    leggiCalendari(),
    leggiImpostazione('calendarioPredefinito'),
    leggiImpostazione('calendariNascosti'),
  ]);
  const scrivibili = calendari.filter((c) => c.modificabile);
  const scelto =
    scrivibili.find((c) => c.id === predefinito) ??
    scrivibili.find((c) => !nascosti.includes(c.id)) ??
    scrivibili[0];
  if (!scelto) throw new Error('Nessun calendario modificabile sul telefono');
  return scelto.id;
}

/** Crea o aggiorna l'evento collegato a un record e restituisce il suo id. */
export async function collegaEvento(
  deviceEventId: string | null | undefined,
  dati: Omit<DatiEvento, 'ricorrenza' | 'fineRicorrenza'>,
): Promise<string> {
  const calendarId = await calendarioPerNuoviEventi();
  const id = await sincronizzaEventoSemplice(deviceEventId, calendarId, dati);
  notificaCambioCalendario();
  return id;
}

export async function scollegaEvento(deviceEventId: string | null | undefined): Promise<void> {
  if (!deviceEventId) return;
  await eliminaEventoSemplice(deviceEventId);
  notificaCambioCalendario();
}
