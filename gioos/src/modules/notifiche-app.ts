import { riprogrammaTutto } from '@/lib/notifiche';

import { raccogliNotifiche } from './registry';

/** Ripianifica tutte le notifiche locali dei moduli (avvio, ritorno in primo piano, import). */
export function riprogrammaNotifiche(): Promise<number> {
  return riprogrammaTutto(raccogliNotifiche).catch(() => 0);
}
