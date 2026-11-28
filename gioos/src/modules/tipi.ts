import type { LucideIcon } from 'lucide-react-native';
import type { ComponentType } from 'react';

import type { Area } from '@/db/schema';
import type { NotificaPianificata } from '@/lib/notifiche';

/** Una scadenza di un modulo, mostrata in sola lettura nel calendario dell'app. */
export type Scadenza = {
  /** Chiave univoca: `${moduloId}:${id record}` (più un suffisso se un record ha più scadenze). */
  chiave: string;
  moduloId: string;
  titolo: string;
  /** Inizio in ISO; per le scadenze "tutto il giorno" è la data YYYY-MM-DD. */
  data: string;
  tuttoIlGiorno: boolean;
  colore: string;
  /** Rotta da aprire toccando la scadenza. */
  rotta: string;
};

export type FornitoreScadenze = (da: Date, a: Date) => Promise<Scadenza[]>;

export type AzioneRapida = {
  id: string;
  etichetta: string;
  icona: LucideIcon;
  rotta: string;
};

/** Widget mostrato nella Home. */
export type WidgetDashboard = {
  id: string;
  nome: string;
  componente: ComponentType;
};

/** Restituisce le notifiche locali da pianificare per questo modulo. */
export type ProgrammatoreNotifiche = () => Promise<NotificaPianificata[]>;

/** Frammento del riepilogo mattutino per il giorno dato (es. "2 task"), o null. */
export type ContributoRiepilogo = (giorno: Date) => Promise<string | null>;

export type SezioneModulo = 'tab' | 'schede' | 'altro';

export type DefinizioneModulo = {
  id: string;
  nome: string;
  descrizione: string;
  icona: LucideIcon;
  colore: string;
  area?: Area;
  sezione: SezioneModulo;
  /** Rotta principale del modulo. */
  rotta: string;
  /** false finché il modulo non è stato sviluppato: viene mostrato come "In arrivo". */
  pronto: boolean;
  azioniRapide?: AzioneRapida[];
  fornitoreScadenze?: FornitoreScadenze;
  programmatoreNotifiche?: ProgrammatoreNotifiche;
  contributoRiepilogo?: ContributoRiepilogo;
  widget?: WidgetDashboard[];
  /** Ricerca globale: restituisce i risultati del modulo per il testo dato. */
  cerca?: (testo: string) => Promise<RisultatoRicerca[]>;
};

export type RisultatoRicerca = {
  chiave: string;
  titolo: string;
  sottotitolo: string;
  rotta: string;
};
