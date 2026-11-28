import { router, useLocalSearchParams } from 'expo-router';
import { Bell, CalendarClock, Pencil, SearchX, Target, Trash2 } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EditorChecklist } from '@/components/ui/EditorChecklist';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { INFO_AREE } from '@/lib/aree';
import { formatDataOra } from '@/lib/date';
import {
  classificaScadenza,
  contoAllaRovescia,
  descriviScadenza,
  giorniAllaScadenza,
} from '@/lib/scadenze';
import { useTema } from '@/theme/TemaProvider';

import {
  aggiornaChecklist,
  eliminaTask,
  ETICHETTE_PRIORITA,
  ETICHETTE_STATO,
  impostaStato,
  useTask,
} from './dati';
import { useTitoloObiettivo } from './obiettivo';

export default function SchermataTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { task, caricato } = useTask(id);
  const { colori } = useTema();
  const toast = useToast();
  const titoloObiettivo = useTitoloObiettivo(task?.goalId ?? null);

  if (caricato && (!task || task.deletedAt)) {
    return (
      <Schermata safeTop={false}>
        <EmptyState
          icona={SearchX}
          titolo="Task non trovato"
          descrizione="Potrebbe essere stato eliminato."
          azione={{ etichetta: 'Torna indietro', onPress: () => router.back() }}
        />
      </Schermata>
    );
  }
  if (!task) return <Schermata safeTop={false}>{null}</Schermata>;

  const area = INFO_AREE[task.area];
  const giorni = giorniAllaScadenza(task.scadenza);
  const classe = task.stato === 'fatto' ? 'nessuna' : classificaScadenza(task.scadenza);

  const elimina = async () => {
    const annulla = await eliminaTask(task.id);
    router.back();
    toast({
      messaggio: 'Task eliminato',
      azione: { etichetta: 'Annulla', onPress: () => void annulla() },
    });
  };

  return (
    <Schermata safeTop={false}>
      <Text className="mb-2 text-2xl font-bold text-testo">{task.titolo}</Text>
      <View className="mb-4 flex-row flex-wrap gap-2">
        <Badge testo={area.nome} colore={area.colore} />
        <Badge
          testo={`Priorità ${ETICHETTE_PRIORITA[task.priorita].toLowerCase()}`}
          colore={task.priorita === 'alta' ? colori.pericolo : undefined}
        />
      </View>

      <Tabs
        voci={(['da_fare', 'in_corso', 'fatto'] as const).map((s) => ({
          valore: s,
          etichetta: ETICHETTE_STATO[s],
        }))}
        valore={task.stato}
        onCambia={(s) => void impostaStato(task.id, s)}
        className="mb-4"
      />

      <Card className="mb-4 gap-3">
        <View className="flex-row items-center gap-3">
          <CalendarClock size={18} color={classe === 'scaduta' ? colori.pericolo : colori.tenue} />
          <Text className="flex-1 text-base text-testo">
            {descriviScadenza(task.scadenza)}
            {giorni !== null && task.stato !== 'fatto' ? ` · ${contoAllaRovescia(giorni)}` : ''}
          </Text>
        </View>
        {task.scadenza ? (
          <View className="flex-row items-center gap-3">
            <Bell size={18} color={colori.tenue} />
            <Text className="flex-1 text-base text-testo">
              {task.notifica ? 'Notifica alla scadenza attiva' : 'Nessuna notifica'}
            </Text>
          </View>
        ) : null}
        {titoloObiettivo ? (
          <View className="flex-row items-center gap-3">
            <Target size={18} color={colori.tenue} />
            <Text className="flex-1 text-base text-testo">Obiettivo: {titoloObiettivo}</Text>
          </View>
        ) : null}
        {task.completatoIl ? (
          <Text className="text-sm text-successo">
            Completato il {formatDataOra(task.completatoIl)}
          </Text>
        ) : null}
      </Card>

      <EditorChecklist
        etichetta="Checklist"
        voci={task.checklist}
        onCambia={(v) => void aggiornaChecklist(task.id, v)}
      />

      {task.note ? (
        <Card className="mb-4">
          <Text className="mb-1 text-sm font-medium text-tenue">Note</Text>
          <Text className="text-base leading-6 text-testo">{task.note}</Text>
        </Card>
      ) : null}

      <View className="gap-3">
        <Button
          titolo="Modifica"
          icona={Pencil}
          onPress={() => router.push({ pathname: '/attivita/modifica', params: { id: task.id } })}
        />
        <Button
          titolo="Elimina"
          icona={Trash2}
          variante="secondario"
          onPress={() => void elimina()}
        />
      </View>
    </Schermata>
  );
}
