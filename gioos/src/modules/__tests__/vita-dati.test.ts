import { azzeraDatabaseTest, db } from '@/test/clientTest';
import { habitLogs } from '@/db/schema';

import { impostaGiorno, salvaAbitudine } from '../vita/abitudini/dati';
import { copiaBudget, salvaBudget } from '../vita/finanze/dati';
import {
  eliminaInterazione,
  leggiPersona,
  registraInterazione,
  salvaPersona,
} from '../vita/persone/dati';
import { avanzamento } from '../vita/obiettivi/dati';

jest.mock('expo-notifications', () => ({
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  AndroidImportance: { HIGH: 4 },
}));

beforeEach(() => azzeraDatabaseTest());

describe('interazioni → ultimo contatto', () => {
  it('aggiorna people.ultimoContatto con la data più recente, anche dopo un’eliminazione', async () => {
    const id = await salvaPersona(null, {
      nome: 'Marco',
      relazione: 'amico',
      telefono: '333',
      compleanno: null,
      frequenzaGiorni: 7,
      note: '',
    });
    await registraInterazione(id, 'chiamata', '2026-11-10');
    const recente = await registraInterazione(id, 'visto', '2026-11-20');
    await registraInterazione(id, 'messaggio', '2026-11-15');
    expect((await leggiPersona(id))?.ultimoContatto).toBe('2026-11-20');
    const annulla = await eliminaInterazione({ id: recente, personId: id });
    expect((await leggiPersona(id))?.ultimoContatto).toBe('2026-11-15');
    await annulla();
    expect((await leggiPersona(id))?.ultimoContatto).toBe('2026-11-20');
  });
});

describe('registro abitudini', () => {
  it('spunta, toglie e rimette lo stesso giorno senza violare il vincolo di unicità', async () => {
    const h = await salvaAbitudine(null, {
      nome: 'Leggere',
      area: 'personale',
      frequenza: 'giornaliera',
      obiettivoSettimanale: null,
      orarioPromemoria: null,
      attiva: true,
    });
    await impostaGiorno(h, '2026-11-28', true);
    await impostaGiorno(h, '2026-11-28', true);
    await impostaGiorno(h, '2026-11-28', false);
    await impostaGiorno(h, '2026-11-28', true);
    const righe = await db.select().from(habitLogs);
    expect(righe).toHaveLength(1);
    expect(righe[0]?.deletedAt).toBeNull();
  });
});

describe('budget', () => {
  it('copia i budget del mese precedente senza sovrascrivere', async () => {
    await salvaBudget('2026-10', 'Spesa', 300);
    await salvaBudget('2026-10', 'Svago', 100);
    await salvaBudget('2026-11', 'Svago', 150);
    expect(await copiaBudget('2026-10', '2026-11')).toBe(1);
    expect(await copiaBudget('2026-10', '2026-11')).toBe(0);
  });
});

describe('obiettivi', () => {
  it('avanzamento dalle milestone', () => {
    const m = (fatto: boolean) => ({ id: String(Math.random()), testo: 'x', fatto });
    expect(
      avanzamento({ stato: 'attivo', milestone: [m(true), m(false), m(true), m(false)] }),
    ).toBe(0.5);
    expect(avanzamento({ stato: 'attivo', milestone: [] })).toBe(0);
    expect(avanzamento({ stato: 'raggiunto', milestone: [m(false)] })).toBe(1);
  });
});
