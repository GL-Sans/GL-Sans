import { Pressable, Text, View } from 'react-native';

type Props = {
  etichetta: string;
  attivo: boolean;
  onPress: () => void;
  colore?: string;
};

/** Pillola selezionabile (filtri, scelte multiple). */
export function Chip({ etichetta, attivo, onPress, colore }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: attivo }}
      onPress={onPress}
      className={`min-h-tocco flex-row items-center justify-center rounded-full border px-4 ${attivo ? 'border-primario bg-primario' : 'border-bordo bg-superficie'}`}
    >
      {colore ? (
        <View className="mr-2 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colore }} />
      ) : null}
      <Text
        className={`text-sm font-medium ${attivo ? 'text-su-primario' : 'text-testo'}`}
        numberOfLines={1}
      >
        {etichetta}
      </Text>
    </Pressable>
  );
}

/** Riga di chip a scelta singola. */
export function SceltaChip<T extends string>({
  opzioni,
  valore,
  onCambia,
}: {
  opzioni: { valore: T; etichetta: string; colore?: string }[];
  valore: T | null;
  onCambia: (v: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {opzioni.map((o) => (
        <Chip
          key={o.valore}
          etichetta={o.etichetta}
          colore={o.colore}
          attivo={o.valore === valore}
          onPress={() => onCambia(o.valore)}
        />
      ))}
    </View>
  );
}
