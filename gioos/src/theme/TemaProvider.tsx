import { colorScheme, vars } from 'nativewind';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useColorScheme, View } from 'react-native';

import { salvaImpostazione, useImpostazioneStato, type PreferenzaTema } from '@/db/impostazioni';

import { PALETTE_CHIARA, PALETTE_SCURA, variabiliCss, type Palette } from './palette';

type ValoreTema = {
  scuro: boolean;
  colori: Palette;
  preferenza: PreferenzaTema;
  pronto: boolean;
  impostaPreferenza: (p: PreferenzaTema) => Promise<void>;
};

const TemaContext = createContext<ValoreTema | null>(null);

const STILE_SCURO = vars(variabiliCss(PALETTE_SCURA));
const STILE_CHIARO = vars(variabiliCss(PALETTE_CHIARA));

export function TemaProvider({ children }: { children: ReactNode }) {
  const sistema = useColorScheme();
  const { valore: preferenza, pronto } = useImpostazioneStato('tema');
  const scuro = preferenza === 'scuro' || (preferenza === 'sistema' && sistema !== 'light');

  useEffect(() => {
    colorScheme.set(scuro ? 'dark' : 'light');
  }, [scuro]);

  const valore = useMemo<ValoreTema>(
    () => ({
      scuro,
      colori: scuro ? PALETTE_SCURA : PALETTE_CHIARA,
      preferenza,
      pronto,
      impostaPreferenza: (p) => salvaImpostazione('tema', p),
    }),
    [scuro, preferenza, pronto],
  );

  return (
    <TemaContext.Provider value={valore}>
      <View style={[{ flex: 1 }, scuro ? STILE_SCURO : STILE_CHIARO]}>{children}</View>
    </TemaContext.Provider>
  );
}

export function useTema(): ValoreTema {
  const v = useContext(TemaContext);
  if (!v) throw new Error('useTema deve essere usato dentro TemaProvider');
  return v;
}
