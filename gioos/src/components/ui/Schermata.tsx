import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTema } from '@/theme/TemaProvider';

type Props = {
  titolo?: string;
  sottotitolo?: string;
  destra?: ReactNode;
  children: ReactNode;
  /** false quando la schermata ha già un header di navigazione (niente margine superiore). */
  safeTop?: boolean;
  scorrevole?: boolean;
  onAggiorna?: () => void;
  aggiornando?: boolean;
};

/** Contenitore standard delle schermate: sfondo, safe area, titolo grande e scorrimento. */
export function Schermata({
  titolo,
  sottotitolo,
  destra,
  children,
  safeTop = true,
  scorrevole = true,
  onAggiorna,
  aggiornando = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const { colori } = useTema();

  const intestazione = titolo ? (
    <View className="mb-4 flex-row items-end justify-between">
      <View className="flex-1">
        <Text className="text-3xl font-bold text-testo">{titolo}</Text>
        {sottotitolo ? <Text className="mt-1 text-base text-tenue">{sottotitolo}</Text> : null}
      </View>
      {destra}
    </View>
  ) : null;

  const paddingTop = safeTop ? insets.top + 12 : 12;

  if (!scorrevole) {
    return (
      <View className="flex-1 bg-sfondo px-4" style={{ paddingTop }}>
        {intestazione}
        {children}
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-sfondo"
      contentContainerClassName="px-4 pb-32"
      contentContainerStyle={{ paddingTop }}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onAggiorna ? (
          <RefreshControl
            refreshing={aggiornando}
            onRefresh={onAggiorna}
            colors={[colori.primario]}
            progressBackgroundColor={colori.superficie}
          />
        ) : undefined
      }
    >
      {intestazione}
      {children}
    </ScrollView>
  );
}

/** Titoletto di sezione. */
export function Sezione({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <View className="mb-6">
      <Text className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-tenue">
        {titolo}
      </Text>
      {children}
    </View>
  );
}
