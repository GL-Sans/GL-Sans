import { estensione, formatDimensione, mimeDaNome, nomeSicuro, tipoFile } from '../formati';

describe('formati dei file', () => {
  it('dimensioni leggibili', () => {
    expect(formatDimensione(0)).toBe('0 B');
    expect(formatDimensione(1536)).toBe('1,5 KB');
    expect(formatDimensione(5 * 1024 * 1024)).toBe('5,0 MB');
    expect(formatDimensione(250 * 1024 * 1024)).toBe('250 MB');
  });
  it('estensione e tipo', () => {
    expect(estensione('Contratto.Finale.PDF')).toBe('pdf');
    expect(tipoFile('application/pdf')).toBe('pdf');
    expect(tipoFile('image/jpeg')).toBe('immagine');
    expect(tipoFile('application/octet-stream', 'tabella.xlsx')).toBe('foglio');
    expect(tipoFile('application/octet-stream', 'x.bin')).toBe('altro');
    expect(mimeDaNome('foto.png')).toBe('image/png');
  });
  it('nomi sicuri', () => {
    expect(nomeSicuro('a/b:c?.pdf')).toBe('a_b_c_.pdf');
    expect(nomeSicuro('   ')).toBe('file');
  });
});
