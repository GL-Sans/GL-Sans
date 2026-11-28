import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

export type VarianteButton = 'primario' | 'secondario' | 'pericolo' | 'fantasma';

type Props = {
  titolo: string;
  onPress: () => void;
  variante?: VarianteButton;
  icona?: LucideIcon;
  disabilitato?: boolean;
  caricamento?: boolean;
  piccolo?: boolean;
  className?: string;
};

const SFONDI: Record<VarianteButton, string> = {
  primario: 'bg-primario',
  secondario: 'bg-rialzo border border-bordo',
  pericolo: 'bg-pericolo',
  fantasma: 'bg-transparent',
};

const TESTI: Record<VarianteButton, string> = {
  primario: 'text-su-primario',
  secondario: 'text-testo',
  pericolo: 'text-white',
  fantasma: 'text-primario',
};

export function Button({
  titolo,
  onPress,
  variante = 'primario',
  icona: Icona,
  disabilitato = false,
  caricamento = false,
  piccolo = false,
  className = '',
}: Props) {
  const { colori } = useTema();
  const coloreContenuto =
    variante === 'primario'
      ? colori.suPrimario
      : variante === 'pericolo'
        ? '#FFFFFF'
        : variante === 'fantasma'
          ? colori.primario
          : colori.testo;
  const inattivo = disabilitato || caricamento;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inattivo, busy: caricamento }}
      onPress={onPress}
      disabled={inattivo}
      className={`min-h-tocco flex-row items-center justify-center rounded-xl ${piccolo ? 'px-3' : 'px-5'} ${SFONDI[variante]} ${inattivo ? 'opacity-50' : 'active:opacity-80'} ${className}`}
    >
      {caricamento ? (
        <ActivityIndicator color={coloreContenuto} />
      ) : (
        <View className="flex-row items-center gap-2">
          {Icona ? <Icona size={18} color={coloreContenuto} /> : null}
          <Text className={`text-base font-semibold ${TESTI[variante]}`}>{titolo}</Text>
        </View>
      )}
    </Pressable>
  );
}
