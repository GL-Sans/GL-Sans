import type { LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

import { Button } from './Button';

type Props = {
  icona: LucideIcon;
  titolo: string;
  descrizione?: string;
  azione?: { etichetta: string; onPress: () => void };
};

export function EmptyState({ icona: Icona, titolo, descrizione, azione }: Props) {
  const { colori } = useTema();
  return (
    <View className="items-center justify-center px-6 py-10">
      <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-rialzo">
        <Icona size={30} color={colori.tenue} />
      </View>
      <Text className="text-center text-lg font-semibold text-testo">{titolo}</Text>
      {descrizione ? (
        <Text className="mt-1 text-center text-sm leading-5 text-tenue">{descrizione}</Text>
      ) : null}
      {azione ? (
        <Button titolo={azione.etichetta} onPress={azione.onPress} className="mt-5" />
      ) : null}
    </View>
  );
}
