import { router, useLocalSearchParams } from 'expo-router';
import { Pencil, SearchX, Trash2 } from 'lucide-react-native';
import { subDays } from 'date-fns';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Statistica } from '@/components/ui/Grafico';
import { Schermata } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import { streak, streakMassima } from '@/lib/abitudini';
import { INFO_AREE } from '@/lib/aree';
import { aGiornoISO } from '@/lib/date';

import { Heatmap, RigaAbitudine } from './componenti';
import { eliminaAbitudine, giorniPerAbitudine, useAbitudini, useRegistri } from './dati';

export default function SchermataAbitudine() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const abitudini = useAbitudini();
  const registri = useRegistri();
  const a = abitudini.find((x) => x.id === id);
  const [soglia30] = useState(() => aGiornoISO(subDays(new Date(), 29)));
  const giorni = useMemo(() => giorniPerAbitudine(registri).get(id ?? '') ?? [], [registri, id]);

  if (!a) {
    return (
      <Schermata safeTop={false}>
        <EmptyState
          icona={SearchX}
          titolo="Abitudine non trovata"
          azione={{ etichetta: 'Indietro', onPress: () => router.back() }}
        />
      </Schermata>
    );
  }
  const unita = a.frequenza === 'giornaliera' ? 'giorni' : 'settimane';
  const ultimi30 = giorni.filter((g) => g >= soglia30).length;

  return (
    <Schermata safeTop={false} titolo={a.nome}>
      <View className="mb-4">
        <RigaAbitudine a={a} giorni={giorni} onApri={() => undefined} />
      </View>
      <View className="mb-4 flex-row flex-wrap gap-3">
        <Statistica
          etichetta="Serie attuale"
          valore={`${streak(a, giorni)} ${unita}`}
          colore={INFO_AREE[a.area].colore}
        />
        <Statistica etichetta="Record" valore={`${streakMassima(a, giorni)} ${unita}`} />
        <Statistica etichetta="Ultimi 30 giorni" valore={`${ultimi30} volte`} />
        <Statistica etichetta="In totale" valore={`${giorni.length} volte`} />
      </View>
      <View className="mb-6 rounded-2xl border border-bordo bg-superficie p-3">
        <Text className="mb-2 text-sm font-semibold text-testo">Ultime 17 settimane</Text>
        <Heatmap giorni={giorni} colore={INFO_AREE[a.area].colore} />
      </View>
      <View className="gap-3">
        <Button
          titolo="Modifica"
          icona={Pencil}
          onPress={() => router.push({ pathname: '/abitudini/modifica', params: { id: a.id } })}
        />
        <Button
          titolo="Elimina"
          icona={Trash2}
          variante="secondario"
          onPress={async () => {
            const annulla = await eliminaAbitudine(a.id);
            router.back();
            toast({
              messaggio: 'Abitudine eliminata',
              azione: { etichetta: 'Annulla', onPress: () => void annulla() },
            });
          }}
        />
      </View>
    </Schermata>
  );
}
