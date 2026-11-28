import { router } from 'expo-router';
import { Plus, Target } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { INFO_AREE } from '@/lib/aree';
import { contoAllaRovescia, giorniAllaScadenza } from '@/lib/scadenze';
import { formatNumero } from '@/lib/valuta';
import { useTema } from '@/theme/TemaProvider';

import { avanzamento, STATI_OBIETTIVO, useObiettivi, type Obiettivo } from './dati';

export function CardObiettivo({ o }: { o: Obiettivo }) {
  const { colori } = useTema();
  const pct = avanzamento(o);
  const g = o.stato === 'attivo' ? giorniAllaScadenza(o.scadenza) : null;
  const colore = INFO_AREE[o.area].colore;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/obiettivi/${o.id}`)}
      className="rounded-2xl border border-bordo bg-superficie p-4 active:opacity-80"
    >
      <View className="flex-row items-start">
        <Text className="flex-1 text-base font-semibold text-testo">{o.titolo}</Text>
        {g !== null ? (
          <Text
            className="text-sm font-semibold"
            style={{ color: g < 0 ? colori.pericolo : g <= 14 ? colori.avviso : colori.tenue }}
          >
            {g < 0 ? 'scaduto' : contoAllaRovescia(g)}
          </Text>
        ) : null}
      </View>
      {o.perche ? (
        <Text className="mt-0.5 text-sm italic text-tenue" numberOfLines={2}>
          «{o.perche}»
        </Text>
      ) : null}
      <View className="mt-3 flex-row items-center gap-2">
        <View className="h-2 flex-1 overflow-hidden rounded-full bg-rialzo">
          <View
            className="h-2 rounded-full"
            style={{
              width: `${pct * 100}%`,
              backgroundColor: o.stato === 'raggiunto' ? colori.successo : colore,
            }}
          />
        </View>
        <Text className="w-10 text-right text-xs font-semibold text-testo">
          {formatNumero(pct * 100, 0)}%
        </Text>
      </View>
      <Text className="mt-1 text-xs text-tenue">
        {INFO_AREE[o.area].nome} · {o.milestone.filter((m) => m.fatto).length}/{o.milestone.length}{' '}
        milestone
      </Text>
    </Pressable>
  );
}

export default function SchermataObiettivi() {
  const obiettivi = useObiettivi();
  const gruppi = (['attivo', 'raggiunto', 'abbandonato'] as const).map((s) => ({
    stato: s,
    lista: obiettivi.filter((o) => o.stato === s),
  }));
  const nuovo = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Nuovo obiettivo"
      onPress={() => router.push('/obiettivi/modifica')}
      className="min-h-tocco min-w-tocco items-center justify-center rounded-full"
      style={{ backgroundColor: '#06B6D4' }}
    >
      <Plus size={24} color="#FFFFFF" />
    </Pressable>
  );
  return (
    <Schermata safeTop={false} titolo="Obiettivi" destra={nuovo}>
      {obiettivi.length === 0 ? (
        <EmptyState
          icona={Target}
          titolo="Nessun obiettivo"
          descrizione="Scrivi cosa vuoi raggiungere e soprattutto perché, dividilo in milestone e collega i task."
          azione={{
            etichetta: 'Nuovo obiettivo',
            onPress: () => router.push('/obiettivi/modifica'),
          }}
        />
      ) : (
        gruppi
          .filter((g) => g.lista.length > 0)
          .map((g) => (
            <View key={g.stato} className="mb-6">
              <Text className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-tenue">
                {STATI_OBIETTIVO[g.stato].etichetta} · {g.lista.length}
              </Text>
              <View className="gap-3">
                {g.lista.map((o) => (
                  <CardObiettivo key={o.id} o={o} />
                ))}
              </View>
            </View>
          ))
      )}
    </Schermata>
  );
}
