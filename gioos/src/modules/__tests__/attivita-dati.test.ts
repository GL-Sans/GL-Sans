import { elencoCestino, svuotaCestino } from '@/db/cestino';
import { azzeraDatabaseTest } from '@/test/clientTest';

import {
  contaTaskDelGiorno,
  creaTask,
  eliminaTask,
  impostaStato,
  leggiTask,
  scadenzeTask,
  type DatiTask,
} from '../attivita/dati';

jest.mock('expo-notifications', () => ({
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async (r: { identifier: string }) => r.identifier),
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  AndroidImportance: { HIGH: 4 },
}));

const base: DatiTask = {
  titolo: 'Prova',
  area: 'personale',
  scadenza: null,
  priorita: 'media',
  stato: 'da_fare',
  checklist: [],
  note: '',
  notifica: false,
  goalId: null,
};

beforeEach(() => azzeraDatabaseTest());

describe('dati delle attività', () => {
  it('crea e completa un task', async () => {
    const id = await creaTask({ ...base, titolo: '  Spesa  ' });
    let t = await leggiTask(id);
    expect(t?.titolo).toBe('Spesa');
    expect(t?.completatoIl).toBeNull();
    await impostaStato(id, 'fatto');
    t = await leggiTask(id);
    expect(t?.stato).toBe('fatto');
    expect(t?.completatoIl).toMatch(/^\d{4}-/);
  });

  it('pianifica la notifica solo se richiesta e futura', async () => {
    const id = await creaTask({ ...base, scadenza: '2999-01-01T10:00', notifica: true });
    expect((await leggiTask(id))?.notificaId).toBe(`task:${id}`);
    await impostaStato(id, 'fatto');
    expect((await leggiTask(id))?.notificaId).toBeNull();
  });

  it('eliminazione logica con annulla e cestino', async () => {
    const id = await creaTask(base);
    const annulla = await eliminaTask(id);
    expect((await leggiTask(id))?.deletedAt).not.toBeNull();
    expect((await elencoCestino()).map((e) => e.id)).toEqual([id]);
    await annulla();
    expect((await leggiTask(id))?.deletedAt).toBeNull();
    await eliminaTask(id);
    expect(await svuotaCestino()).toBe(1);
    expect(await leggiTask(id)).toBeUndefined();
  });

  it('scadenze nell’intervallo e conteggio del giorno', async () => {
    await creaTask({ ...base, titolo: 'A', scadenza: '2026-12-01' });
    await creaTask({ ...base, titolo: 'B', scadenza: '2026-12-10T09:00' });
    await creaTask({ ...base, titolo: 'C', scadenza: '2026-12-01', stato: 'fatto' });
    const r = await scadenzeTask(new Date(2026, 11, 1), new Date(2026, 11, 5));
    expect(r.map((x) => x.t.titolo)).toEqual(['A']);
    expect(await contaTaskDelGiorno(new Date(2026, 11, 1))).toBe(1);
  });
});
