import { Pressable, Text, View } from 'react-native';

const ETICHETTE: Record<number, string> = {
  1: 'Pessima',
  2: 'Scarsa',
  3: 'Normale',
  4: 'Buona',
  5: 'Ottima',
};

/** Selettore 1–5 (sensazione, qualità del sonno). */
export function Scala({
  etichetta,
  valore,
  onCambia,
}: {
  etichetta: string;
  valore: number;
  onCambia: (v: number) => void;
}) {
  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-sm font-medium text-tenue">
        {etichetta}: <Text className="text-testo">{ETICHETTE[valore] ?? valore}</Text>
      </Text>
      <View className="flex-row gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`${etichetta} ${n}: ${ETICHETTE[n]}`}
            accessibilityState={{ selected: n === valore }}
            onPress={() => onCambia(n)}
            className={`min-h-tocco flex-1 items-center justify-center rounded-xl border ${n === valore ? 'border-primario bg-primario' : 'border-bordo bg-rialzo'}`}
          >
            <Text
              className={`text-base font-bold ${n === valore ? 'text-su-primario' : 'text-testo'}`}
            >
              {n}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function etichettaScala(n: number): string {
  return ETICHETTE[n] ?? String(n);
}
