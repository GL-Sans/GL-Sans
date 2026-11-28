import { azzeraDatabaseTest, db } from '@/test/clientTest';
import { body, sleep } from '@/db/schema';

import { salvaPeso, salvaSonno } from '../salute/dati';

beforeEach(() => azzeraDatabaseTest());

describe('inserimento rapido di sonno e peso', () => {
  it('una sola registrazione per giorno (aggiorna quella esistente)', async () => {
    await salvaSonno({ data: '2026-11-28', ore: 6, qualita: 2 });
    await salvaSonno({ data: '2026-11-28', ore: 7.5, qualita: 4 });
    await salvaSonno({ data: '2026-11-27', ore: 8, qualita: 5 });
    const righe = await db.select().from(sleep);
    expect(righe).toHaveLength(2);
    expect(righe.find((r) => r.data === '2026-11-28')).toMatchObject({ ore: 7.5, qualita: 4 });
    await salvaPeso({ data: '2026-11-28', pesoKg: 78.4 });
    await salvaPeso({ data: '2026-11-28', pesoKg: 78.1 });
    expect((await db.select().from(body)).map((r) => r.pesoKg)).toEqual([78.1]);
  });
});
