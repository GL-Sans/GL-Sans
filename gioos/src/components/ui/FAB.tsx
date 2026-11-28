import { Plus } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

type Props = {
  onPress: () => void;
  etichetta?: string;
  className?: string;
};

/** Pulsante rotondo "+" per le azioni rapide. */
export function FAB({ onPress, etichetta = 'Aggiungi', className = '' }: Props) {
  const { colori } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etichetta}
      onPress={onPress}
      className={`h-14 w-14 items-center justify-center rounded-full bg-primario active:opacity-80 ${className}`}
      style={{
        elevation: 6,
        shadowColor: '#000',
        shadowOpacity: 0.3,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
      }}
    >
      <Plus size={28} color={colori.suPrimario} strokeWidth={2.5} />
    </Pressable>
  );
}
