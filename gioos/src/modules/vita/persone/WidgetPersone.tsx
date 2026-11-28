import { router } from 'expo-router';
import { Users } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { PulsantiContatto } from '@/components/ui/PulsantiContatto';
import { INFO_AREE } from '@/lib/aree';
import { daSentire, fraseDaSentire, ordinaDaSentire } from '@/lib/persone';
import { CardWidget, VuotoWidget } from '@/modules/dashboard/widget/CardWidget';

import { PulsanteSentito } from './componenti';
import { usePersone } from './dati';

/** Chi ha superato la frequenza desiderata, con "Sentito oggi", Chiama e WhatsApp. */
export function WidgetPersone() {
  const persone = ordinaDaSentire(usePersone()).filter((p) => daSentire(p));
  return (
    <CardWidget
      titolo="Persone da sentire"
      icona={Users}
      colore={INFO_AREE.personale.colore}
      azione={{ etichetta: 'Tutte', onPress: () => router.push('/persone') }}
    >
      {persone.length === 0 ? <VuotoWidget testo="Sei in pari con tutti" /> : null}
      <View className="gap-3">
        {persone.slice(0, 4).map((p) => (
          <View key={p.id}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/persone/${p.id}`)}
              className="mb-1.5"
            >
              <Text className="text-base text-testo">{fraseDaSentire(p)}</Text>
            </Pressable>
            <View className="flex-row gap-2">
              <PulsanteSentito personId={p.id} nome={p.nome} />
              {p.telefono ? (
                <PulsantiContatto
                  telefono={p.telefono}
                  compatti
                  testoWhatsApp={`Ciao ${p.nome.split(' ')[0]}!`}
                />
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </CardWidget>
  );
}
