/**
 * Notifiche locali (nessuna notifica push): canale Android, permessi e
 * riprogrammazione completa delle notifiche pianificate dai moduli.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

export const CANALE = 'promemoria';
/** Android limita il numero di allarmi per app: tengo solo i più vicini. */
const MASSIMO_PIANIFICATE = 300;

export type NotificaPianificata = {
  /** Identificativo stabile, es. "task:<id>". */
  id: string;
  titolo: string;
  corpo: string;
  data: Date;
  /** Rotta dell'app da aprire toccando la notifica. */
  url?: string;
};

let configurate = false;

export async function configuraNotifiche(): Promise<void> {
  if (configurate) return;
  configurate = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANALE, {
      name: 'Promemoria',
      description: 'Scadenze, abitudini e riepiloghi di GioOS',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#6366F1',
    });
  }
}

export async function permessoNotifiche(): Promise<{ concesso: boolean; puoChiedere: boolean }> {
  const p = await Notifications.getPermissionsAsync();
  return { concesso: p.granted, puoChiedere: p.canAskAgain };
}

/** Su Android 13+ mostra la richiesta di sistema POST_NOTIFICATIONS. */
export async function richiediPermessoNotifiche(): Promise<boolean> {
  await configuraNotifiche();
  const attuale = await Notifications.getPermissionsAsync();
  if (attuale.granted) return true;
  if (!attuale.canAskAgain) return false;
  const r = await Notifications.requestPermissionsAsync();
  return r.granted;
}

export async function pianifica(n: NotificaPianificata): Promise<string | null> {
  if (n.data.getTime() <= Date.now()) return null;
  return Notifications.scheduleNotificationAsync({
    identifier: n.id,
    content: { title: n.titolo, body: n.corpo, data: n.url ? { url: n.url } : {} },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: n.data,
      channelId: CANALE,
    },
  });
}

export async function annullaNotifica(id: string | null | undefined): Promise<void> {
  if (!id) return;
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
}

/** Sceglie le notifiche da pianificare: solo future, ordinate, al massimo `limite`. */
export function selezionaDaPianificare(
  tutte: NotificaPianificata[],
  adesso: Date = new Date(),
  limite = MASSIMO_PIANIFICATE,
): NotificaPianificata[] {
  const viste = new Set<string>();
  return tutte
    .filter((n) => n.data.getTime() > adesso.getTime())
    .sort((a, b) => a.data.getTime() - b.data.getTime())
    .filter((n) => (viste.has(n.id) ? false : (viste.add(n.id), true)))
    .slice(0, limite);
}

let inCorso: Promise<number> | null = null;
let richiestaSuccessiva = false;

/**
 * Cancella e ripianifica tutte le notifiche raccolte dai moduli.
 * Chiamata all'avvio (copre anche il riavvio del telefono), dopo ogni modifica e dopo un import.
 */
export function riprogrammaTutto(raccogli: () => Promise<NotificaPianificata[]>): Promise<number> {
  if (inCorso) {
    richiestaSuccessiva = true;
    return inCorso;
  }
  inCorso = (async () => {
    try {
      const { concesso } = await permessoNotifiche();
      if (!concesso) return 0;
      await configuraNotifiche();
      const scelte = selezionaDaPianificare(await raccogli());
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const n of scelte) await pianifica(n);
      return scelte.length;
    } finally {
      inCorso = null;
      if (richiestaSuccessiva) {
        richiestaSuccessiva = false;
        void riprogrammaTutto(raccogli);
      }
    }
  })();
  return inCorso;
}

export async function notificaDiProva(): Promise<void> {
  await configuraNotifiche();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'GioOS', body: 'Le notifiche funzionano.' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 3,
      channelId: CANALE,
    },
  });
}

export function ascoltaToccoNotifiche(apri: (url: string) => void): () => void {
  const leggi = (r: Notifications.NotificationResponse | null) => {
    const url = r?.notification.request.content.data?.url;
    if (typeof url === 'string') apri(url);
  };
  leggi(Notifications.getLastNotificationResponse());
  const sub = Notifications.addNotificationResponseReceivedListener(leggi);
  return () => sub.remove();
}
