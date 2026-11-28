import { RefreshCw } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useTema } from '@/theme/TemaProvider';

const PASSI = [
  'Apri Impostazioni di Android',
  'Account e backup',
  'Gestisci account',
  "Scegli l'account (Google o Samsung)",
  'Sincronizza account',
  'Attiva «Calendario»',
];

/** Mostrata quando nessun calendario è visibile. */
export function GuidaSincronizzazione({ onImpostazioni }: { onImpostazioni?: () => void }) {
  const { colori } = useTema();
  return (
    <Card>
      <View className="mb-3 flex-row items-center gap-2">
        <RefreshCw size={20} color={colori.avviso} />
        <Text className="flex-1 text-base font-semibold text-testo">
          Nessun calendario visibile
        </Text>
      </View>
      <Text className="mb-3 text-sm leading-5 text-tenue">
        Se non vedi i tuoi calendari, controlla che siano sincronizzati sul telefono:
      </Text>
      {PASSI.map((p, i) => (
        <View key={p} className="mb-1.5 flex-row">
          <Text className="w-6 text-sm font-bold text-primario">{i + 1}.</Text>
          <Text className="flex-1 text-sm text-testo">{p}</Text>
        </View>
      ))}
      <Text className="mb-4 mt-2 text-sm text-tenue">
        Se i calendari ci sono ma sono nascosti, riattivali in Impostazioni → Calendari.
      </Text>
      {onImpostazioni ? (
        <Button titolo="Impostazioni calendari" variante="secondario" onPress={onImpostazioni} />
      ) : null}
    </Card>
  );
}
