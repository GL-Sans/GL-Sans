import { router } from 'expo-router';
import { LayoutGrid, Search, SlidersHorizontal } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { useImpostazione } from '@/db/impostazioni';
import { formatDataEstesa, saluto } from '@/lib/date';
import { notificaCambioCalendario } from '@/modules/calendario/stato';
import { widgetDisponibili } from '@/modules/registry';
import { useTema } from '@/theme/TemaProvider';

import { risolviWidget } from './ordine';

export default function SchermataDashboard() {
  const { colori } = useTema();
  const salvati = useImpostazione('widgetDashboard');
  const [aggiornando, setAggiornando] = useState(false);
  const oggi = new Date();

  const widget = useMemo(() => {
    const disponibili = widgetDisponibili();
    const perId = new Map(disponibili.map((w) => [w.id, w]));
    return risolviWidget(
      disponibili.map((w) => w.id),
      salvati,
    )
      .filter((p) => p.visibile)
      .flatMap((p) => {
        const w = perId.get(p.id);
        return w ? [w] : [];
      });
  }, [salvati]);

  return (
    <Schermata
      onAggiorna={() => {
        setAggiornando(true);
        notificaCambioCalendario();
        setTimeout(() => setAggiornando(false), 600);
      }}
      aggiornando={aggiornando}
    >
      <View className="mb-5 flex-row items-start">
        <View className="flex-1">
          <Text className="text-base capitalize text-tenue">{formatDataEstesa(oggi)}</Text>
          <Text className="mt-1 text-3xl font-bold text-testo">{saluto(oggi)}, Giorgio</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerca"
          onPress={() => router.push('/cerca')}
          className="min-h-tocco min-w-tocco items-center justify-center"
        >
          <Search size={22} color={colori.tenue} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Personalizza la Home"
          onPress={() => router.push('/impostazioni/home')}
          className="min-h-tocco min-w-tocco items-center justify-center"
        >
          <SlidersHorizontal size={22} color={colori.tenue} />
        </Pressable>
      </View>
      {widget.length === 0 ? (
        <Card>
          <EmptyState
            icona={LayoutGrid}
            titolo="Nessun widget visibile"
            descrizione="Scegli quali widget mostrare nella Home."
            azione={{ etichetta: 'Personalizza', onPress: () => router.push('/impostazioni/home') }}
          />
        </Card>
      ) : (
        widget.map((w) => {
          const Componente = w.componente;
          return <Componente key={w.id} />;
        })
      )}
    </Schermata>
  );
}
