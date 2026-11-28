import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

type Props = {
  titolo: string;
  icona: LucideIcon;
  colore?: string;
  azione?: { etichetta: string; onPress: () => void };
  children: ReactNode;
};

/** Contenitore comune dei widget della Home. */
export function CardWidget({ titolo, icona: Icona, colore, azione, children }: Props) {
  const { colori } = useTema();
  const c = colore ?? colori.primario;
  return (
    <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-4">
      <View className="mb-3 flex-row items-center">
        <View
          className="mr-2 h-8 w-8 items-center justify-center rounded-lg"
          style={{ backgroundColor: `${c}22` }}
        >
          <Icona size={18} color={c} />
        </View>
        <Text className="flex-1 text-base font-bold text-testo">{titolo}</Text>
        {azione ? (
          <Pressable
            accessibilityRole="button"
            onPress={azione.onPress}
            className="min-h-tocco justify-center pl-3"
          >
            <Text className="text-sm font-semibold text-primario">{azione.etichetta}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function VuotoWidget({ testo }: { testo: string }) {
  return <Text className="py-1 text-sm text-tenue">{testo}</Text>;
}
