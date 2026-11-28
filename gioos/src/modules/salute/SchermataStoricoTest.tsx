import { router, useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GraficoLinee, Statistica } from '@/components/ui/Grafico';
import { Schermata } from '@/components/ui/Schermata';
import { INFO_AREE } from '@/lib/aree';
import { formatCon, formatData } from '@/lib/date';
import { formatValore, riepilogoTest } from '@/lib/salute';
import { useTema } from '@/theme/TemaProvider';

import { useTestFisici } from './dati';

export default function SchermataStoricoTest() {
  const { nome } = useLocalSearchParams<{ nome: string }>();
  const { colori } = useTema();
  const tutti = useTestFisici();
  const r = useMemo(() => riepilogoTest(tutti).find((x) => x.nome === nome), [tutti, nome]);

  if (!r) {
    return (
      <Schermata safeTop={false} titolo={nome ?? 'Test'}>
        <Text className="text-base text-tenue">Nessuna misura registrata.</Text>
      </Schermata>
    );
  }

  return (
    <Schermata safeTop={false} titolo={r.nome}>
      {r.raggiunto ? (
        <Badge testo="Obiettivo raggiunto" colore={colori.successo} className="-mt-2 mb-3" />
      ) : null}
      <View className="mb-4 flex-row flex-wrap gap-3">
        <Statistica
          etichetta="Record personale"
          valore={formatValore(r.record.valore, r.unita)}
          colore={INFO_AREE.salute.colore}
          dettaglio={formatData(r.record.data)}
        />
        <Statistica
          etichetta="Obiettivo"
          valore={r.obiettivo !== null ? formatValore(r.obiettivo, r.unita) : '—'}
          dettaglio={r.miglioreAlto ? 'più alto è meglio' : 'più basso è meglio'}
        />
      </View>
      <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-3">
        <Text className="mb-2 text-sm font-semibold text-testo">
          Andamento ({r.unita}) · linea tratteggiata = obiettivo
        </Text>
        <GraficoLinee
          punti={r.misure.map((m) => ({ valore: m.valore, etichetta: formatCon(m.data, 'd/M') }))}
          colore={INFO_AREE.salute.colore}
          riferimento={r.obiettivo}
          decimali={1}
        />
      </View>
      <Button
        titolo="Nuova misura"
        icona={Plus}
        onPress={() => router.push({ pathname: '/salute/test', params: { nome: r.nome } })}
        className="mb-4"
      />
      <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
        {[...r.misure].reverse().map((m) => (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/salute/test', params: { id: m.id } })}
            className="min-h-tocco flex-row items-center border-b border-bordo px-4"
          >
            <Text className="flex-1 text-base text-testo">{formatData(m.data)}</Text>
            <Text
              className="text-base font-semibold"
              style={{ color: m.id === r.record.id ? INFO_AREE.salute.colore : colori.testo }}
            >
              {formatValore(m.valore, m.unita)}
              {m.id === r.record.id ? ' · record' : ''}
            </Text>
          </Pressable>
        ))}
      </View>
    </Schermata>
  );
}
