import { fattiQuestaSettimana, grigliaHeatmap, streak, streakMassima } from '../abitudini';
import {
  chiaveMese,
  movimentiInCsv,
  riepilogoMese,
  serieMensile,
  statoBudget,
  type Movimento,
} from '../finanze';
import {
  daSentire,
  fraseDaSentire,
  giorniSenzaContatto,
  ordinaDaSentire,
  prossimoCompleanno,
  ritardo,
  type PersonaBase,
} from '../persone';

const oggi = new Date(2026, 10, 28, 10); // sabato 28/11/2026

describe('streak delle abitudini', () => {
  const g = { frequenza: 'giornaliera' as const, obiettivoSettimanale: null };
  it('giornaliera: conta fino a oggi', () => {
    expect(streak(g, ['2026-11-26', '2026-11-27', '2026-11-28'], oggi)).toBe(3);
  });
  it('giornaliera: se oggi non è ancora fatto conta fino a ieri', () => {
    expect(streak(g, ['2026-11-25', '2026-11-26', '2026-11-27'], oggi)).toBe(3);
  });
  it('giornaliera: un buco interrompe la serie', () => {
    expect(streak(g, ['2026-11-24', '2026-11-26', '2026-11-28'], oggi)).toBe(1);
    expect(streak(g, ['2026-11-20'], oggi)).toBe(0);
  });
  it('settimanale: settimane consecutive con l’obiettivo raggiunto', () => {
    const s = { frequenza: 'settimanale' as const, obiettivoSettimanale: 2 };
    const fatti = ['2026-11-10', '2026-11-12', '2026-11-17', '2026-11-20', '2026-11-24'];
    // settimana in corso (23–29) ha 1 su 2: non conta ancora → 2 settimane precedenti
    expect(streak(s, fatti, oggi)).toBe(2);
    expect(streak(s, [...fatti, '2026-11-28'], oggi)).toBe(3);
  });
  it('record massimo', () => {
    expect(
      streakMassima(g, ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-10', '2026-11-11']),
    ).toBe(3);
    expect(streakMassima(g, [])).toBe(0);
  });
  it('heatmap e settimana corrente', () => {
    const h = grigliaHeatmap(['2026-11-28', '2026-11-23'], 2, oggi);
    expect(h).toHaveLength(2);
    expect(h[1]?.[0]).toEqual({ giorno: '2026-11-23', fatto: true, futuro: false });
    expect(h[1]?.[6]).toEqual({ giorno: '2026-11-29', fatto: false, futuro: true });
    expect(fattiQuestaSettimana(['2026-11-28', '2026-11-23', '2026-11-22'], oggi)).toBe(2);
  });
});

describe('persone da sentire', () => {
  const p = (
    nome: string,
    frequenzaGiorni: number,
    ultimoContatto: string | null,
    extra: Partial<PersonaBase> = {},
  ): PersonaBase => ({
    id: nome,
    nome,
    frequenzaGiorni,
    ultimoContatto,
    createdAt: '2026-01-01T00:00:00.000Z',
    compleanno: null,
    ...extra,
  });
  it('giorni e ritardo', () => {
    const marco = p('Marco', 7, '2026-11-16');
    expect(giorniSenzaContatto(marco, oggi)).toBe(12);
    expect(ritardo(marco, oggi)).toBe(5);
    expect(daSentire(marco, oggi)).toBe(true);
    expect(fraseDaSentire(marco, oggi)).toBe('Non senti Marco da 12 giorni');
  });
  it('ordinamento: prima chi è in ritardo (in proporzione alla frequenza), poi gli altri', () => {
    const elenco = [
      p('Anna', 30, '2026-11-20'), // 8 giorni, in tempo
      p('Marco', 7, '2026-11-16'), // +5 su 7
      p('Luca', 30, '2026-10-01'), // +28 su 30
      p('Bea', 14, '2026-11-14'), // 14 giorni: esattamente alla scadenza (0)
      p('Zoe', 0, '2026-01-01'), // nessuna frequenza: in fondo
      p('Carla', 10, '2026-11-25'), // 3 giorni, in tempo
    ];
    expect(ordinaDaSentire(elenco, oggi).map((x) => x.nome)).toEqual([
      'Luca',
      'Marco',
      'Bea',
      'Carla',
      'Anna',
      'Zoe',
    ]);
  });
  it('mai sentita: conta dalla creazione', () => {
    expect(
      giorniSenzaContatto(p('Nuovo', 7, null, { createdAt: '2026-11-20T09:00:00.000Z' }), oggi),
    ).toBe(8);
  });
  it('prossimo compleanno ed età', () => {
    expect(prossimoCompleanno('1990-12-01', oggi)).toEqual({
      data: new Date(2026, 11, 1),
      giorni: 3,
      anni: 36,
    });
    expect(prossimoCompleanno('1985-11-28', oggi)?.giorni).toBe(0);
    expect(prossimoCompleanno('1985-03-10', oggi)?.data).toEqual(new Date(2027, 2, 10));
  });
});

describe('finanze', () => {
  const m = (
    data: string,
    tipo: Movimento['tipo'],
    importo: number,
    categoria: string,
    note = '',
  ): Movimento => ({ data, tipo, importo, categoria, conto: 'Conto', note });
  const movimenti = [
    m('2026-11-01', 'entrata', 1850, 'Stipendio'),
    m('2026-11-03', 'uscita', 64.3, 'Spesa'),
    m('2026-11-15', 'uscita', 120.5, 'Spesa'),
    m('2026-11-20', 'uscita', 40, 'Svago', 'Cinema; popcorn'),
    m('2026-10-10', 'uscita', 1000, 'Affitto'),
  ];
  it('riepilogo del mese', () => {
    const r = riepilogoMese(movimenti, '2026-11');
    expect(r).toMatchObject({ entrate: 1850, uscite: 224.8, saldo: 1625.2 });
    expect(r.usciteCategorie).toEqual([
      { categoria: 'Spesa', totale: 184.8 },
      { categoria: 'Svago', totale: 40 },
    ]);
  });
  it('budget sforati', () => {
    const s = statoBudget(
      [
        { mese: '2026-11', categoria: 'Spesa', limite: 150 },
        { mese: '2026-11', categoria: 'Svago', limite: 100 },
        { mese: '2026-10', categoria: 'Spesa', limite: 10 },
      ],
      movimenti,
      '2026-11',
    );
    expect(s.map((b) => [b.categoria, b.sforato, b.residuo])).toEqual([
      ['Spesa', true, -34.8],
      ['Svago', false, 60],
    ]);
  });
  it('serie mensile', () => {
    expect(serieMensile(movimenti, 2, oggi).map((x) => [x.mese, x.saldo])).toEqual([
      ['2026-10', -1000],
      ['2026-11', 1625.2],
    ]);
    expect(chiaveMese(oggi)).toBe('2026-11');
  });
  it('CSV per Excel italiano', () => {
    const csv = movimentiInCsv([movimenti[0] as Movimento, movimenti[3] as Movimento]);
    expect(csv.startsWith('﻿Data;Tipo;Importo;Categoria;Conto;Note\r\n')).toBe(true);
    expect(csv).toContain('01/11/2026;Entrata;1850,00;Stipendio;Conto;\r\n');
    expect(csv).toContain('20/11/2026;Uscita;-40,00;Svago;Conto;"Cinema; popcorn"\r\n');
  });
});
