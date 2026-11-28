import { linkChiamata, linkWhatsApp, numeroInternazionale } from '../contatti';

describe('numeri di telefono', () => {
  it.each([
    ['333 123 4567', '393331234567'],
    ['+39 333 1234567', '393331234567'],
    ['0039 333 1234567', '393331234567'],
    ['06 1234567', '39061234567'],
    ['+44 7911 123456', '447911123456'],
  ])('%s → %s', (n, atteso) => {
    expect(numeroInternazionale(n)).toBe(atteso);
  });
  it('link', () => {
    expect(linkChiamata('+39 333-123 4567')).toBe('tel:+393331234567');
    expect(linkWhatsApp('3331234567', 'Ciao!')).toBe('https://wa.me/393331234567?text=Ciao!');
  });
});
