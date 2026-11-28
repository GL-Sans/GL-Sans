import { router } from 'expo-router';
import { CalendarCheck } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { formatCon } from '@/lib/date';
import { formatEuro } from '@/lib/valuta';
import { useTema } from '@/theme/TemaProvider';

import { ESITI, type Appuntamento } from '../dati';

export function RigaAppuntamento({ app, cliente }: { app: Appuntamento; cliente?: string }) {
  const { colori } = useTema();
  const esito = ESITI[app.esito];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/folletto/appuntamento', params: { id: app.id } })}
      className="flex-row rounded-xl border border-bordo bg-superficie active:opacity-70"
    >
      <View className="w-16 items-center justify-center border-r border-bordo py-2">
        <Text className="text-xs uppercase text-tenue">{formatCon(app.dataOra, 'EEE')}</Text>
        <Text className="text-xl font-bold text-testo">{formatCon(app.dataOra, 'd')}</Text>
        <Text className="text-xs text-tenue">{formatCon(app.dataOra, 'MMM')}</Text>
      </View>
      <View className="flex-1 px-3 py-2.5">
        <View className="flex-row items-center">
          <Text className="flex-1 text-base font-semibold text-testo" numberOfLines={1}>
            {cliente ?? 'Cliente eliminato'}
          </Text>
          {app.deviceEventId ? <CalendarCheck size={16} color={colori.tenue} /> : null}
        </View>
        <Text className="text-sm text-tenue">
          {formatCon(app.dataOra, 'HH:mm')}
          {app.prodotto ? ` · ${app.prodotto}` : ''}
        </Text>
        <View className="mt-1 flex-row items-center gap-2">
          <Badge testo={esito.etichetta} colore={esito.colore} />
          {app.esito === 'venduto' && app.provvigioneLorda ? (
            <Text className="text-xs text-successo">{formatEuro(app.provvigioneLorda)} lordi</Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}
