import { router } from 'expo-router';
import { Target } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { INFO_AREE } from '@/lib/aree';
import { formatNumero } from '@/lib/valuta';
import { CardWidget, VuotoWidget } from '@/modules/dashboard/widget/CardWidget';

import { avanzamento, useObiettivi } from './dati';

/** Obiettivi attivi con avanzamento. */
export function WidgetObiettivi() {
  const attivi = useObiettivi().filter((o) => o.stato === 'attivo');
  return (
    <CardWidget
      titolo="Obiettivi"
      icona={Target}
      colore="#06B6D4"
      azione={{ etichetta: 'Tutti', onPress: () => router.push('/obiettivi') }}
    >
      {attivi.length === 0 ? <VuotoWidget testo="Nessun obiettivo attivo" /> : null}
      <View className="gap-3">
        {attivi.slice(0, 5).map((o) => {
          const pct = avanzamento(o);
          return (
            <Pressable
              key={o.id}
              accessibilityRole="button"
              onPress={() => router.push(`/obiettivi/${o.id}`)}
            >
              <View className="mb-1 flex-row">
                <Text className="flex-1 text-base text-testo" numberOfLines={1}>
                  {o.titolo}
                </Text>
                <Text className="text-sm font-semibold text-testo">
                  {formatNumero(pct * 100, 0)}%
                </Text>
              </View>
              <View className="h-2 overflow-hidden rounded-full bg-rialzo">
                <View
                  className="h-2 rounded-full"
                  style={{ width: `${pct * 100}%`, backgroundColor: INFO_AREE[o.area].colore }}
                />
              </View>
            </Pressable>
          );
        })}
      </View>
    </CardWidget>
  );
}
