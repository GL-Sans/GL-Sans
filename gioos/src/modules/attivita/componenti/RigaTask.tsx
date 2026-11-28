import { router } from 'expo-router';
import { ArrowUp, Bell, ListChecks } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { SpuntaVoce } from '@/components/ui/EditorChecklist';
import { INFO_AREE } from '@/lib/aree';
import { classificaScadenza, descriviScadenza } from '@/lib/scadenze';
import { useTema } from '@/theme/TemaProvider';

import { impostaStato, type Task } from '../dati';

type Props = { task: Task; compatta?: boolean };

/** Riga di un task con spunta rapida. */
export function RigaTask({ task, compatta = false }: Props) {
  const { colori } = useTema();
  const area = INFO_AREE[task.area];
  const fatto = task.stato === 'fatto';
  const classe = fatto ? 'nessuna' : classificaScadenza(task.scadenza);
  const coloreScadenza =
    classe === 'scaduta' ? colori.pericolo : classe === 'oggi' ? colori.avviso : colori.tenue;
  const fatte = task.checklist.filter((v) => v.fatto).length;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.titolo}
      onPress={() => router.push(`/attivita/${task.id}`)}
      className="min-h-tocco flex-row items-center rounded-xl border border-bordo bg-superficie pr-3 active:opacity-70"
    >
      <SpuntaVoce
        fatto={fatto}
        etichetta={fatto ? `Segna «${task.titolo}» come da fare` : `Completa «${task.titolo}»`}
        colore={colori.successo}
        onPress={() => void impostaStato(task.id, fatto ? 'da_fare' : 'fatto')}
      />
      <View className="flex-1 py-2.5">
        <Text
          className={`text-base ${fatto ? 'text-tenue line-through' : 'text-testo'}`}
          numberOfLines={compatta ? 2 : 3}
        >
          {task.titolo}
        </Text>
        <View className="mt-1 flex-row flex-wrap items-center gap-x-3 gap-y-1">
          <View className="flex-row items-center gap-1">
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: area.colore }} />
            <Text className="text-xs text-tenue">{area.nome}</Text>
          </View>
          {task.scadenza ? (
            <View className="flex-row items-center gap-1">
              {task.notifica ? <Bell size={11} color={coloreScadenza} /> : null}
              <Text className="text-xs font-medium" style={{ color: coloreScadenza }}>
                {classe === 'scaduta' ? 'Scaduto · ' : ''}
                {descriviScadenza(task.scadenza)}
              </Text>
            </View>
          ) : null}
          {task.checklist.length > 0 ? (
            <View className="flex-row items-center gap-1">
              <ListChecks size={12} color={colori.tenue} />
              <Text className="text-xs text-tenue">
                {fatte}/{task.checklist.length}
              </Text>
            </View>
          ) : null}
          {task.priorita === 'alta' && !fatto ? (
            <View className="flex-row items-center gap-0.5">
              <ArrowUp size={12} color={colori.pericolo} />
              <Text className="text-xs font-semibold text-pericolo">Alta</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}
