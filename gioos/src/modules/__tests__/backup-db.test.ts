import { conteggiBackup, creaBackup, leggiTutteLeTabelle, sostituisciDatabase } from '@/db/backup';
import { salvaImpostazione, leggiImpostazione } from '@/db/impostazioni';
import { documents, hirewaveItems, tasks } from '@/db/schema';
import { interpretaBackup } from '@/lib/backup';
import { cifra, decifra } from '@/lib/crypto';
import { azzeraDatabaseTest, db } from '@/test/clientTest';

import { creaTask, eliminaTask } from '../attivita/dati';
import { creaNota } from '../note/dati';

jest.mock('expo-notifications', () => ({
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'x'),
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  AndroidImportance: { HIGH: 4 },
}));

const task = {
  area: 'personale' as const,
  scadenza: null,
  priorita: 'media' as const,
  stato: 'da_fare' as const,
  checklist: [{ id: 'c', testo: 'voce', fatto: true }],
  note: '',
  notifica: false,
  goalId: null,
};

beforeEach(() => azzeraDatabaseTest());

describe('esportazione e importazione', () => {
  it('ciclo completo con cifratura, record cancellati e documenti', async () => {
    const tenuto = await creaTask({ ...task, titolo: 'Tenuto' });
    const cancellato = await creaTask({ ...task, titolo: 'Nel cestino' });
    await eliminaTask(cancellato);
    await creaNota({ titolo: 'Nota', corpo: '**ciao** €', tag: ['a'], area: null, fissata: true });
    await salvaImpostazione('tema', 'chiaro');
    await salvaImpostazione('cartellaBackup', 'content://telefono-A');
    await db
      .insert(documents)
      .values({
        id: 'd1',
        nome: 'f.pdf',
        mime: 'application/pdf',
        dimensione: 3,
        percorsoFile: 'archivio/d1.pdf',
      });

    const backup = await creaBackup(async (p) => (p === 'archivio/d1.pdf' ? 'AAEC' : null));
    expect(backup.documenti).toEqual([{ percorso: 'archivio/d1.pdf', base64: 'AAEC' }]);
    expect(backup.tabelle.tasks).toHaveLength(2);
    const prima = await leggiTutteLeTabelle();

    // Cifra come un file .gioos e rileggi
    const busta = await cifra(JSON.stringify(backup), 'pw', 1000);
    const riletto = interpretaBackup(JSON.parse(await decifra(busta, 'pw')));
    expect(conteggiBackup(riletto).find((c) => c.tabella === 'tasks')).toEqual({
      tabella: 'tasks',
      righe: 2,
      cancellate: 1,
    });

    // Il database cambia, poi viene sostituito dal backup
    await creaTask({ ...task, titolo: 'Creato dopo il backup' });
    await salvaImpostazione('cartellaBackup', 'content://telefono-B');
    await sostituisciDatabase(riletto);

    const dopo = await leggiTutteLeTabelle();
    expect(dopo.tasks).toEqual(prima.tasks);
    expect(dopo.notes).toEqual(prima.notes);
    expect(dopo.documents).toEqual(prima.documents);
    const titoli = (await db.select().from(tasks)).map((t) => t.titolo).sort();
    expect(titoli).toEqual(['Nel cestino', 'Tenuto']);
    expect((await db.select().from(tasks)).find((t) => t.id === tenuto)?.checklist).toEqual([
      { id: 'c', testo: 'voce', fatto: true },
    ]);
    expect(await leggiImpostazione('tema')).toBe('chiaro');
    // le impostazioni del dispositivo restano quelle del telefono attuale
    expect(await leggiImpostazione('cartellaBackup')).toBe('content://telefono-B');
  });

  it('importa un backup della versione 1 dello schema (migrazione)', async () => {
    const vecchio = {
      app: 'GioOS',
      formato: 1,
      schemaVersion: 1,
      creatoIl: '2026-01-01T00:00:00.000Z',
      tabelle: {
        tasks: [
          {
            id: 't1',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
            deletedAt: null,
            titolo: 'Vecchio',
            area: 'studio',
            scadenza: null,
            priorita: 'alta',
            stato: 'da_fare',
            checklist: '[]',
            note: '',
            completatoIl: null,
            notificaId: null,
            goalId: null,
          },
        ],
        hirewave_items: [
          {
            id: 'h1',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
            deletedAt: null,
            tipo: 'todo',
            titolo: 'HW',
            data: null,
            valore: null,
            note: '',
          },
        ],
      },
      documenti: [],
    };
    await sostituisciDatabase(interpretaBackup(vecchio));
    const t = await db.select().from(tasks);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ titolo: 'Vecchio', notifica: false, priorita: 'alta' });
    expect((await db.select().from(hirewaveItems))[0]).toMatchObject({
      fatto: false,
      contatto: '',
    });
  });
});
