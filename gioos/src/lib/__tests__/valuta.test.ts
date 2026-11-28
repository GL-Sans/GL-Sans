import { formatEuro, formatNumero, parseEuro } from '../valuta';

describe('formatEuro', () => {
  it('usa il punto per le migliaia e la virgola per i decimali', () => {
    expect(formatEuro(1234.56)).toBe('1.234,56 €');
    expect(formatEuro(1234567.8)).toBe('1.234.567,80 €');
  });
  it('gestisce piccoli importi, zero e negativi', () => {
    expect(formatEuro(0)).toBe('0,00 €');
    expect(formatEuro(5)).toBe('5,00 €');
    expect(formatEuro(-12.5)).toBe('-12,50 €');
    expect(formatEuro(-0.001)).toBe('0,00 €');
  });
  it('arrotonda a due decimali', () => {
    expect(formatEuro(10.005)).toBe('10,01 €');
  });
  it('mostra un trattino per valori non numerici', () => {
    expect(formatEuro(Number.NaN)).toBe('—');
  });
});

describe('formatNumero', () => {
  it('formatta senza decimali', () => {
    expect(formatNumero(12345, 0)).toBe('12.345');
  });
});

describe('parseEuro', () => {
  it.each([
    ['1.234,56', 1234.56],
    ['12,5', 12.5],
    ['12.5', 12.5],
    ['1.234', 1234],
    ['1234', 1234],
    [' 78 € ', 78],
    ['-3,2', -3.2],
  ])('interpreta "%s"', (testo, atteso) => {
    expect(parseEuro(testo)).toBe(atteso);
  });
  it('restituisce null per testi non validi', () => {
    expect(parseEuro('')).toBeNull();
    expect(parseEuro('abc')).toBeNull();
    expect(parseEuro('1,2,3')).toBeNull();
  });
});
