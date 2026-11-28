import { router } from 'expo-router';
import { ListChecks } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { classificaScadenza } from '@/lib/scadenze';
import { CardWidget, VuotoWidget } from '@/modules/dashboard/widget/CardWidget';

import { RigaTask } from './componenti/RigaTask';
import { useTasks } from './dati';
import { ordinaTask } from './filtri';

/** Task scaduti (rosso), di oggi e dei prossimi 3 giorni, con spunta rapida. */
export function WidgetAttivita() {
  const tasks = useTasks();
  const aperti = ordinaTask(tasks.filter((t) => t.stato !== 'fatto'));
  const gruppi = [
    { titolo: 'Scaduti', classe: 'scaduta', colore: 'text-pericolo' },
    { titolo: 'Oggi', classe: 'oggi', colore: 'text-avviso' },
    { titolo: 'Prossimi 3 giorni', classe: 'prossimi3', colore: 'text-tenue' },
  ] as const;
  const totale = gruppi.reduce(
    (n, g) => n + aperti.filter((t) => classificaScadenza(t.scadenza) === g.classe).length,
    0,
  );

  return (
    <CardWidget
      titolo="Attività"
      icona={ListChecks}
      azione={{ etichetta: 'Tutte', onPress: () => router.push('/attivita') }}
    >
      {totale === 0 ? <VuotoWidget testo="Niente in scadenza nei prossimi giorni" /> : null}
      {gruppi.map((g) => {
        const lista = aperti.filter((t) => classificaScadenza(t.scadenza) === g.classe);
        if (lista.length === 0) return null;
        return (
          <View key={g.classe} className="mb-2">
            <Text className={`mb-1.5 text-xs font-bold uppercase tracking-wide ${g.colore}`}>
              {g.titolo} · {lista.length}
            </Text>
            <View className="gap-1.5">
              {lista.slice(0, 5).map((t) => (
                <RigaTask key={t.id} task={t} compatta />
              ))}
            </View>
          </View>
        );
      })}
    </CardWidget>
  );
}
