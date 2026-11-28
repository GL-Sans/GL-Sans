import { Pressable, Text, View } from 'react-native';

export type VoceTabs<T extends string> = { valore: T; etichetta: string };

type Props<T extends string> = {
  voci: VoceTabs<T>[];
  valore: T;
  onCambia: (valore: T) => void;
  className?: string;
};

/** Controllo segmentato (schede orizzontali). */
export function Tabs<T extends string>({ voci, valore, onCambia, className = '' }: Props<T>) {
  return (
    <View className={`flex-row rounded-xl bg-rialzo p-1 ${className}`}>
      {voci.map((v) => {
        const attiva = v.valore === valore;
        return (
          <Pressable
            key={v.valore}
            accessibilityRole="tab"
            accessibilityState={{ selected: attiva }}
            onPress={() => onCambia(v.valore)}
            className={`min-h-tocco flex-1 items-center justify-center rounded-lg ${attiva ? 'bg-primario' : ''}`}
          >
            <Text
              className={`text-sm font-semibold ${attiva ? 'text-su-primario' : 'text-tenue'}`}
              numberOfLines={1}
            >
              {v.etichetta}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
