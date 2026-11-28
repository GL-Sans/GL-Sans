import { router, useLocalSearchParams } from 'expo-router';
import { CalendarClock, Pencil, Plus, SearchX, Trash2 } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EditorChecklist } from '@/components/ui/EditorChecklist';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import type { StatoObiettivo } from '@/db/schema';
import { vibrazioneSuccesso } from '@/lib/aptico';
import { INFO_AREE } from '@/lib/aree';
import { contoAllaRovescia, descriviScadenza, giorniAllaScadenza } from '@/lib/scadenze';
import { formatNumero } from '@/lib/valuta';
import { RigaTask } from '@/modules/attivita/componenti/RigaTask';
import { useTasksDiObiettivo } from '@/modules/attivita/dati';
import { useTema } from '@/theme/TemaProvider';

import {
  aggiornaMilestone,
  avanzamento,
  eliminaObiettivo,
  impostaStatoObiettivo,
  STATI_OBIETTIVO,
  useObiettivo,
} from './dati';

export default function SchermataObiettivo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { obiettivo: o, caricato } = useObiettivo(id);
  const tasks = useTasksDiObiettivo(id ?? '');
  const { colori } = useTema();
  const toast = useToast();

  if (caricato && (!o || o.deletedAt)) {
    return (
      <Schermata safeTop={false}>
        <EmptyState
          icona={SearchX}
          titolo="Obiettivo non trovato"
          azione={{ etichetta: 'Indietro', onPress: () => router.back() }}
        />
      </Schermata>
    );
  }
  if (!o) return <Schermata safeTop={false}>{null}</Schermata>;
  const pct = avanzamento(o);
  const g = giorniAllaScadenza(o.scadenza);
  const colore = INFO_AREE[o.area].colore;

  return (
    <Schermata safeTop={false} titolo={o.titolo}>
      <View className="-mt-2 mb-4 flex-row flex-wrap gap-2">
        <Badge testo={INFO_AREE[o.area].nome} colore={colore} />
        <Badge
          testo={`${formatNumero(pct * 100, 0)}% completato`}
          colore={pct >= 1 ? colori.successo : undefined}
        />
      </View>
      {o.perche ? (
        <View
          className="mb-4 rounded-2xl border-l-4 bg-superficie p-4"
          style={{ borderLeftColor: colore }}
        >
          <Text className="mb-1 text-xs font-bold uppercase tracking-wide text-tenue">Perché</Text>
          <Text className="text-base italic leading-6 text-testo">{o.perche}</Text>
        </View>
      ) : null}
      {o.scadenza ? (
        <View className="mb-4 flex-row items-center gap-2">
          <CalendarClock size={18} color={colori.tenue} />
          <Text className="text-base text-testo">
            Entro {descriviScadenza(o.scadenza).toLowerCase()}
            {g !== null && o.stato === 'attivo'
              ? ` · ${g < 0 ? 'scaduto' : contoAllaRovescia(g)}`
              : ''}
          </Text>
        </View>
      ) : null}
      <Tabs
        voci={(Object.keys(STATI_OBIETTIVO) as StatoObiettivo[]).map((s) => ({
          valore: s,
          etichetta: STATI_OBIETTIVO[s].etichetta,
        }))}
        valore={o.stato}
        onCambia={(s) => {
          if (s === 'raggiunto') vibrazioneSuccesso();
          void impostaStatoObiettivo(o.id, s);
        }}
        className="mb-4"
      />
      <EditorChecklist
        etichetta="Milestone"
        voci={o.milestone}
        onCambia={(m) => void aggiornaMilestone(o.id, m)}
        segnaposto="Aggiungi una milestone"
      />
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-base font-semibold text-testo">Task collegati ({tasks.length})</Text>
      </View>
      <View className="mb-4 gap-2">
        {tasks.map((t) => (
          <RigaTask key={t.id} task={t} compatta />
        ))}
        <Button
          titolo="Nuovo task collegato"
          icona={Plus}
          variante="secondario"
          onPress={() => router.push({ pathname: '/attivita/modifica', params: { goalId: o.id } })}
        />
      </View>
      <View className="gap-3">
        <Button
          titolo="Modifica"
          icona={Pencil}
          onPress={() => router.push({ pathname: '/obiettivi/modifica', params: { id: o.id } })}
        />
        <Button
          titolo="Elimina"
          icona={Trash2}
          variante="secondario"
          onPress={async () => {
            const annulla = await eliminaObiettivo(o.id);
            router.back();
            toast({
              messaggio: 'Obiettivo eliminato',
              azione: { etichetta: 'Annulla', onPress: () => void annulla() },
            });
          }}
        />
      </View>
    </Schermata>
  );
}
