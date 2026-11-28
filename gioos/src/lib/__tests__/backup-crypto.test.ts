import { SCHEMA_VERSION } from '@/db/migrations/migrations';

import { base64ToBytes, bytesToBase64, utf8Decode, utf8Encode } from '../base64';
import {
  backupDaEliminare,
  backupNecessario,
  giorniDalBackup,
  interpretaBackup,
  MIGRAZIONI_BACKUP,
  migraBackup,
  nomeFileBackup,
  type FileBackup,
} from '../backup';
import {
  cifra,
  decifra,
  eBustaCifrata,
  hashPin,
  ITERAZIONI_BACKUP,
  PasswordErrata,
  verificaPin,
} from '../crypto';

describe('base64 e UTF-8', () => {
  it('andata e ritorno su byte casuali di varie lunghezze', () => {
    for (const n of [0, 1, 2, 3, 4, 5, 100, 1000, 30_001]) {
      const b = Uint8Array.from({ length: n }, (_, i) => (i * 37 + n) % 256);
      const s = bytesToBase64(b);
      expect(s).toBe(Buffer.from(b).toString('base64'));
      expect(Array.from(base64ToBytes(s))).toEqual(Array.from(b));
    }
  });
  it('UTF-8 con accenti, simboli ed emoji', () => {
    const t = 'Perché costa 1.234,56 € — città 😀 日本';
    expect(Array.from(utf8Encode(t))).toEqual(Array.from(Buffer.from(t, 'utf8')));
    expect(utf8Decode(utf8Encode(t))).toBe(t);
  });
});

describe('cifratura AES-GCM + PBKDF2', () => {
  it('usa 250.000 iterazioni per i backup', () => {
    expect(ITERAZIONI_BACKUP).toBe(250_000);
  });
  it('cifra e decifra; salt e nonce casuali', async () => {
    const testo = JSON.stringify({ ciao: 'mondo', prezzo: '1.234,56 €' });
    const a = await cifra(testo, 'segreta', 1000);
    const b = await cifra(testo, 'segreta', 1000);
    expect(eBustaCifrata(a)).toBe(true);
    expect(a.salt).not.toBe(b.salt);
    expect(a.nonce).not.toBe(b.nonce);
    expect(a.dati).not.toContain('mondo');
    expect(await decifra(a, 'segreta')).toBe(testo);
  });
  it('password errata o dati alterati', async () => {
    const a = await cifra('dati', 'giusta', 1000);
    await expect(decifra(a, 'sbagliata')).rejects.toBeInstanceOf(PasswordErrata);
    const alterata = {
      ...a,
      dati: bytesToBase64(base64ToBytes(a.dati).map((x, i) => (i === 0 ? x ^ 1 : x))),
    };
    await expect(decifra(alterata, 'giusta')).rejects.toBeInstanceOf(PasswordErrata);
  });
  it('funziona con le iterazioni reali', async () => {
    const a = await cifra('ok', 'pw');
    expect(a.iterazioni).toBe(250_000);
    expect(await decifra(a, 'pw')).toBe('ok');
  }, 30_000);
  it('PIN', async () => {
    const h = await hashPin('1234', 1000);
    expect(await verificaPin('1234', h)).toBe(true);
    expect(await verificaPin('1235', h)).toBe(false);
  });
});

describe('formato del backup', () => {
  const base = (p: Partial<FileBackup> = {}): FileBackup => ({
    app: 'GioOS',
    formato: 1,
    schemaVersion: SCHEMA_VERSION,
    creatoIl: '2026-11-28T10:00:00.000Z',
    tabelle: { tasks: [{ id: 'a', titolo: 'x' }] },
    documenti: [],
    ...p,
  });
  it('valida un backup corretto', () => {
    expect(interpretaBackup(base()).tabelle.tasks).toHaveLength(1);
  });
  it('rifiuta file non validi', () => {
    expect(() => interpretaBackup({ app: 'Altro' })).toThrow('Non è un backup di GioOS');
    expect(() => interpretaBackup(base({ schemaVersion: SCHEMA_VERSION + 1 }))).toThrow(
      /più recente/,
    );
    expect(() => interpretaBackup(base({ tabelle: { tasks: [{ titolo: 'senza id' }] } }))).toThrow(
      /senza id/,
    );
    expect(() =>
      interpretaBackup(base({ documenti: [{ percorso: '../../etc/passwd', base64: '' }] })),
    ).toThrow(/Percorso/);
  });
  it('ci sono migrazioni per ogni versione precedente dello schema', () => {
    for (let v = 1; v < SCHEMA_VERSION; v++) expect(MIGRAZIONI_BACKUP[v]).toBeDefined();
  });
  it('migra un backup della versione 1', () => {
    const vecchio = base({
      schemaVersion: 1,
      tabelle: {
        tasks: [{ id: 't', titolo: 'x' }],
        hirewave_items: [{ id: 'h', tipo: 'todo', titolo: 'y' }],
      },
    });
    const m = migraBackup(vecchio);
    expect(m.schemaVersion).toBe(SCHEMA_VERSION);
    expect(m.tabelle.tasks?.[0]).toEqual({ id: 't', titolo: 'x', notifica: 0 });
    expect(m.tabelle.hirewave_items?.[0]).toMatchObject({ fatto: 0, contatto: '' });
  });
  it('nomi dei file e rotazione (tieni gli ultimi 5)', () => {
    expect(nomeFileBackup(new Date(2026, 10, 28, 7, 5), false)).toBe(
      'gioos-backup-2026-11-28-0705.json',
    );
    expect(nomeFileBackup(new Date(2026, 10, 28, 7, 5), true)).toBe(
      'gioos-backup-2026-11-28-0705.gioos',
    );
    const nomi = [
      'gioos-backup-2026-01-01-1000.json',
      'gioos-backup-2026-03-01-1000.gioos',
      'altro.pdf',
      'gioos-backup-2026-02-01-1000.json',
      'gioos-backup-2026-05-01-1000.json',
      'gioos-backup-2026-04-01-1000.json',
      'gioos-backup-2026-06-01-1000.json',
      'gioos-backup-2026-07-01-1000.json',
    ];
    expect(backupDaEliminare(nomi)).toEqual([
      'gioos-backup-2026-02-01-1000.json',
      'gioos-backup-2026-01-01-1000.json',
    ]);
  });
  it('quando serve il backup automatico', () => {
    const adesso = new Date('2026-11-28T10:00:00Z');
    expect(backupNecessario(null, adesso)).toBe(true);
    expect(backupNecessario('2026-11-22T10:00:00Z', adesso)).toBe(false);
    expect(backupNecessario('2026-11-21T10:00:00Z', adesso)).toBe(true);
    expect(giorniDalBackup('2026-11-18T09:00:00Z', adesso)).toBe(10);
  });
});
