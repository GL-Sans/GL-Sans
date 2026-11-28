import { router } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { SceltaChip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import type { Area, PrioritaTask, StatoTask } from '@/db/schema';
import { ELENCO_AREE } from '@/lib/aree';
import { useTema } from '@/theme/TemaProvider';

import { RigaTask } from './componenti/RigaTask';
import { ETICHETTE_PRIORITA, ETICHETTE_STATO, impostaStato, useTasks, type Task } from './dati';
import {
  contaFiltriAttivi,
  filtraTask,
  FILTRI_VUOTI,
  ordinaTask,
  taskDiOggi,
  type FiltriTask,
  type FiltroScadenza,
} from './filtri';

type Vista = 'lista' | 'oggi' | 'kanban';

const STATI: StatoTask[] = ['da_fare', 'in_corso', 'fatto'];

function Elenco({ tasks }: { tasks: Task[] }) {
  return (
    <View className="gap-2">
      {tasks.map((t) => (
        <RigaTask key={t.id} task={t} />
      ))}
    </View>
  );
}

function VistaOggi({ tasks }: { tasks: Task[] }) {
  const { scaduti, oggi } = taskDiOggi(tasks);
  if (scaduti.length === 0 && oggi.length === 0) {
    return (
      <EmptyState
        icona={Sun}
        titolo="Niente in scadenza oggi"
        descrizione="Goditi la giornata, oppure anticipa qualcosa dalla lista."
      />
    );
  }
  return (
    <View className="gap-5">
      {scaduti.length > 0 ? (
        <View>
          <Text className="mb-2 text-sm font-bold uppercase tracking-wide text-pericolo">
            Scaduti · {scaduti.length}
          </Text>
          <Elenco tasks={scaduti} />
        </View>
      ) : null}
      {oggi.length > 0 ? (
        <View>
          <Text className="mb-2 text-sm font-bold uppercase tracking-wide text-avviso">
            Oggi · {oggi.length}
          </Text>
          <Elenco tasks={oggi} />
        </View>
      ) : null}
    </View>
  );
}

function VistaKanban({ tasks }: { tasks: Task[] }) {
  const { width } = useWindowDimensions();
  const { colori } = useTema();
  const larghezza = Math.min(width * 0.82, 360);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={larghezza + 12}
      decelerationRate="fast"
      contentContainerClassName="gap-3 pr-4"
    >
      {STATI.map((stato, i) => {
        const colonna = ordinaTask(tasks.filter((t) => t.stato === stato));
        return (
          <View
            key={stato}
            style={{ width: larghezza }}
            className="rounded-2xl border border-bordo bg-rialzo p-3"
          >
            <Text className="mb-3 text-base font-bold text-testo">
              {ETICHETTE_STATO[stato]} · {colonna.length}
            </Text>
            <View className="gap-2">
              {colonna.length === 0 ? (
                <Text className="py-4 text-center text-sm text-tenue">Vuoto</Text>
              ) : null}
              {colonna.map((t) => (
                <View key={t.id}>
                  <RigaTask task={t} compatta />
                  <View className="mt-1 flex-row justify-between">
                    {i > 0 ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Sposta in ${ETICHETTE_STATO[STATI[i - 1] ?? 'da_fare']}`}
                        onPress={() => void impostaStato(t.id, STATI[i - 1] ?? 'da_fare')}
                        className="min-h-tocco flex-row items-center px-2"
                      >
                        <ChevronLeft size={16} color={colori.tenue} />
                        <Text className="text-xs text-tenue">
                          {ETICHETTE_STATO[STATI[i - 1] ?? 'da_fare']}
                        </Text>
                      </Pressable>
                    ) : (
                      <View />
                    )}
                    {i < STATI.length - 1 ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Sposta in ${ETICHETTE_STATO[STATI[i + 1] ?? 'fatto']}`}
                        onPress={() => void impostaStato(t.id, STATI[i + 1] ?? 'fatto')}
                        className="min-h-tocco flex-row items-center px-2"
                      >
                        <Text className="text-xs text-primario">
                          {ETICHETTE_STATO[STATI[i + 1] ?? 'fatto']}
                        </Text>
                        <ChevronRight size={16} color={colori.primario} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const SCADENZE: { valore: FiltroScadenza; etichetta: string }[] = [
  { valore: 'tutte', etichetta: 'Tutte' },
  { valore: 'scadute', etichetta: 'Scadute' },
  { valore: 'oggi', etichetta: 'Oggi' },
  { valore: 'settimana', etichetta: '7 giorni' },
  { valore: 'senza', etichetta: 'Senza scadenza' },
];

export default function SchermataAttivita() {
  const { colori } = useTema();
  const tutti = useTasks();
  const [vista, setVista] = useState<Vista>('lista');
  const [filtri, setFiltri] = useState<FiltriTask>(FILTRI_VUOTI);
  const [pannello, setPannello] = useState(false);
  const [mostraFatti, setMostraFatti] = useState(false);

  const filtrati = useMemo(() => ordinaTask(filtraTask(tutti, filtri)), [tutti, filtri]);
  const daMostrare =
    filtri.stato === 'fatto' || mostraFatti
      ? filtrati
      : filtrati.filter((t) => t.stato !== 'fatto');
  const nascostiFatti = filtrati.length - daMostrare.length;
  const attivi = contaFiltriAttivi(filtri);

  const nuovo = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Nuovo task"
      onPress={() => router.push('/attivita/modifica')}
      className="min-h-tocco min-w-tocco items-center justify-center rounded-full bg-primario"
    >
      <Plus size={24} color={colori.suPrimario} />
    </Pressable>
  );

  return (
    <Schermata safeTop={false} destra={nuovo} titolo="Attività">
      <Tabs
        voci={[
          { valore: 'lista', etichetta: 'Lista' },
          { valore: 'oggi', etichetta: 'Oggi' },
          { valore: 'kanban', etichetta: 'Kanban' },
        ]}
        valore={vista}
        onCambia={setVista}
        className="mb-3"
      />

      {vista !== 'oggi' ? (
        <View className="mb-3 flex-row items-center gap-2">
          <View className="min-h-tocco flex-1 flex-row items-center rounded-xl border border-bordo bg-rialzo px-3">
            <Search size={18} color={colori.tenue} />
            <TextInput
              value={filtri.testo}
              onChangeText={(testo) => setFiltri((f) => ({ ...f, testo }))}
              placeholder="Cerca nei task"
              placeholderTextColor={colori.tenue}
              className="ml-2 flex-1 py-2 text-base text-testo"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filtri"
            onPress={() => setPannello(true)}
            className={`min-h-tocco min-w-tocco flex-row items-center justify-center rounded-xl border px-3 ${attivi ? 'border-primario bg-primario' : 'border-bordo bg-rialzo'}`}
          >
            <SlidersHorizontal size={18} color={attivi ? colori.suPrimario : colori.testo} />
            {attivi ? <Text className="ml-1 font-bold text-su-primario">{attivi}</Text> : null}
          </Pressable>
        </View>
      ) : null}

      {tutti.length === 0 ? (
        <EmptyState
          icona={ListChecks}
          titolo="Nessun task"
          descrizione="Aggiungi la prima cosa da fare: puoi darle una scadenza e ricevere una notifica."
          azione={{ etichetta: 'Nuovo task', onPress: () => router.push('/attivita/modifica') }}
        />
      ) : vista === 'oggi' ? (
        <VistaOggi tasks={tutti} />
      ) : vista === 'kanban' ? (
        <VistaKanban tasks={filtrati} />
      ) : daMostrare.length === 0 ? (
        <EmptyState
          icona={Search}
          titolo="Nessun risultato"
          descrizione="Nessun task corrisponde ai filtri."
          azione={{ etichetta: 'Azzera filtri', onPress: () => setFiltri(FILTRI_VUOTI) }}
        />
      ) : (
        <Elenco tasks={daMostrare} />
      )}

      {vista === 'lista' && filtri.stato !== 'fatto' && (nascostiFatti > 0 || mostraFatti) ? (
        <Button
          titolo={mostraFatti ? 'Nascondi completati' : `Mostra completati (${nascostiFatti})`}
          variante="fantasma"
          onPress={() => setMostraFatti((v) => !v)}
          className="mt-3"
        />
      ) : null}

      <BottomSheet visibile={pannello} onChiudi={() => setPannello(false)} titolo="Filtri">
        <Text className="mb-2 text-sm font-medium text-tenue">Area</Text>
        <SceltaChip<Area | 'tutte'>
          opzioni={[
            { valore: 'tutte', etichetta: 'Tutte' },
            ...ELENCO_AREE.map((a) => ({ valore: a.id, etichetta: a.nome, colore: a.colore })),
          ]}
          valore={filtri.area ?? 'tutte'}
          onCambia={(v) => setFiltri((f) => ({ ...f, area: v === 'tutte' ? null : v }))}
        />
        <Text className="mb-2 mt-4 text-sm font-medium text-tenue">Stato</Text>
        <SceltaChip<StatoTask | 'tutti'>
          opzioni={[
            { valore: 'tutti', etichetta: 'Tutti' },
            ...STATI.map((s) => ({ valore: s, etichetta: ETICHETTE_STATO[s] })),
          ]}
          valore={filtri.stato ?? 'tutti'}
          onCambia={(v) => setFiltri((f) => ({ ...f, stato: v === 'tutti' ? null : v }))}
        />
        <Text className="mb-2 mt-4 text-sm font-medium text-tenue">Priorità</Text>
        <SceltaChip<PrioritaTask | 'tutte'>
          opzioni={[
            { valore: 'tutte', etichetta: 'Tutte' },
            ...(['alta', 'media', 'bassa'] as const).map((p) => ({
              valore: p,
              etichetta: ETICHETTE_PRIORITA[p],
            })),
          ]}
          valore={filtri.priorita ?? 'tutte'}
          onCambia={(v) => setFiltri((f) => ({ ...f, priorita: v === 'tutte' ? null : v }))}
        />
        <Text className="mb-2 mt-4 text-sm font-medium text-tenue">Scadenza</Text>
        <SceltaChip
          opzioni={SCADENZE}
          valore={filtri.scadenza}
          onCambia={(v) => setFiltri((f) => ({ ...f, scadenza: v }))}
        />
        <View className="mt-6 flex-row gap-3">
          <Button
            titolo="Azzera"
            variante="secondario"
            className="flex-1"
            onPress={() => setFiltri((f) => ({ ...FILTRI_VUOTI, testo: f.testo }))}
          />
          <Button titolo="Applica" className="flex-1" onPress={() => setPannello(false)} />
        </View>
      </BottomSheet>
    </Schermata>
  );
}
