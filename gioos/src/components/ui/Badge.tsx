import { Text, View } from 'react-native';

type Props = {
  testo: string;
  /** Colore esadecimale; se assente usa i colori neutri del tema. */
  colore?: string;
  className?: string;
};

export function Badge({ testo, colore, className = '' }: Props) {
  if (colore) {
    return (
      <View
        className={`self-start rounded-full px-2.5 py-0.5 ${className}`}
        style={{ backgroundColor: `${colore}26` }}
      >
        <Text className="text-xs font-semibold" style={{ color: colore }}>
          {testo}
        </Text>
      </View>
    );
  }
  return (
    <View className={`self-start rounded-full bg-rialzo px-2.5 py-0.5 ${className}`}>
      <Text className="text-xs font-semibold text-tenue">{testo}</Text>
    </View>
  );
}
