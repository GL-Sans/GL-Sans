import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

type Props = {
  titolo: string;
  sottotitolo?: string;
  icona?: LucideIcon;
  coloreIcona?: string;
  destra?: ReactNode;
  onPress?: () => void;
  disabilitata?: boolean;
  ultima?: boolean;
};

/** Riga di elenco con icona, testo e freccia. */
export function Riga({
  titolo,
  sottotitolo,
  icona: Icona,
  coloreIcona,
  destra,
  onPress,
  disabilitata = false,
  ultima = false,
}: Props) {
  const { colori } = useTema();
  const contenuto = (
    <>
      {Icona ? (
        <View
          className="mr-3 h-9 w-9 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${coloreIcona ?? colori.primario}22` }}
        >
          <Icona size={20} color={coloreIcona ?? colori.primario} />
        </View>
      ) : null}
      <View className="flex-1 py-3">
        <Text className="text-base text-testo">{titolo}</Text>
        {sottotitolo ? <Text className="mt-0.5 text-sm text-tenue">{sottotitolo}</Text> : null}
      </View>
      {destra ?? (onPress ? <ChevronRight size={20} color={colori.tenue} /> : null)}
    </>
  );
  const classi = `min-h-tocco flex-row items-center px-4 ${ultima ? '' : 'border-b border-bordo'} ${disabilitata ? 'opacity-50' : ''}`;

  if (onPress && !disabilitata) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        className={`${classi} active:bg-rialzo`}
      >
        {contenuto}
      </Pressable>
    );
  }
  return <View className={classi}>{contenuto}</View>;
}

/** Gruppo di righe con bordo arrotondato. */
export function GruppoRighe({ children }: { children: ReactNode }) {
  return (
    <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
      {children}
    </View>
  );
}
