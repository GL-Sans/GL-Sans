import { Linking } from 'react-native';

/** Solo cifre, con prefisso internazionale (39 per i numeri italiani senza prefisso). */
export function numeroInternazionale(telefono: string): string {
  let n = telefono.replace(/[^\d+]/g, '');
  if (n.startsWith('+')) return n.slice(1);
  if (n.startsWith('00')) return n.slice(2);
  n = n.replace(/\D/g, '');
  if ((n.length === 9 || n.length === 10) && (n.startsWith('3') || n.startsWith('0')))
    return `39${n}`;
  return n;
}

export function linkChiamata(telefono: string): string {
  return `tel:${telefono.replace(/[^\d+]/g, '')}`;
}

export function linkWhatsApp(telefono: string, testo?: string): string {
  const base = `https://wa.me/${numeroInternazionale(telefono)}`;
  return testo ? `${base}?text=${encodeURIComponent(testo)}` : base;
}

export function chiama(telefono: string): Promise<void> {
  return Linking.openURL(linkChiamata(telefono));
}

export function apriWhatsApp(telefono: string, testo?: string): Promise<void> {
  return Linking.openURL(linkWhatsApp(telefono, testo));
}
