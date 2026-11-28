/** Colori del tema in esadecimale (per icone, grafici e componenti nativi). */
export type Palette = {
  sfondo: string;
  superficie: string;
  rialzo: string;
  bordo: string;
  testo: string;
  tenue: string;
  primario: string;
  suPrimario: string;
  pericolo: string;
  avviso: string;
  successo: string;
};

export const PALETTE_SCURA: Palette = {
  sfondo: '#0B0F17',
  superficie: '#151B26',
  rialzo: '#1E2633',
  bordo: '#2A3342',
  testo: '#E8ECF3',
  tenue: '#8E99AB',
  primario: '#6366F1',
  suPrimario: '#FFFFFF',
  pericolo: '#EF4444',
  avviso: '#F59E0B',
  successo: '#22C55E',
};

export const PALETTE_CHIARA: Palette = {
  sfondo: '#F5F7FB',
  superficie: '#FFFFFF',
  rialzo: '#EEF1F6',
  bordo: '#DCE1EA',
  testo: '#111827',
  tenue: '#5B6476',
  primario: '#4F46E5',
  suPrimario: '#FFFFFF',
  pericolo: '#DC2626',
  avviso: '#D97706',
  successo: '#16A34A',
};

function rgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** Variabili CSS usate da Tailwind (vedi tailwind.config.js). */
export function variabiliCss(p: Palette): Record<`--${string}`, string> {
  return {
    '--sfondo': rgb(p.sfondo),
    '--superficie': rgb(p.superficie),
    '--rialzo': rgb(p.rialzo),
    '--bordo': rgb(p.bordo),
    '--testo': rgb(p.testo),
    '--tenue': rgb(p.tenue),
    '--primario': rgb(p.primario),
    '--su-primario': rgb(p.suPrimario),
    '--pericolo': rgb(p.pericolo),
    '--avviso': rgb(p.avviso),
    '--successo': rgb(p.successo),
  };
}
