import { router } from 'expo-router';
import { LayoutGrid } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { formatDataEstesa, saluto } from '@/lib/date';

export default function SchermataDashboard() {
  const oggi = new Date();
  const data = formatDataEstesa(oggi);

  return (
    <Schermata>
      <View className="mb-6">
        <Text className="text-base capitalize text-tenue">{data}</Text>
        <Text className="mt-1 text-3xl font-bold text-testo">{saluto(oggi)}, Giorgio</Text>
      </View>
      <Card>
        <EmptyState
          icona={LayoutGrid}
          titolo="Nessun widget ancora"
          descrizione="Eventi di oggi, attività, abitudini, allenamenti, persone da sentire e soldi del mese compariranno qui man mano che i moduli vengono attivati."
          azione={{ etichetta: 'Esplora le schede', onPress: () => router.navigate('/schede') }}
        />
      </Card>
    </Schermata>
  );
}
