import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Text, View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { EditorChecklist } from '@/components/ui/EditorChecklist';
import { Input } from '@/components/ui/Input';
import { Interruttore } from '@/components/ui/Interruttore';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { TimePicker } from '@/components/ui/TimePicker';
import { useToast } from '@/components/ui/Toast';
import { AREE } from '@/db/schema';
import { ELENCO_AREE } from '@/lib/aree';
import { zodResolver } from '@/lib/form';
import { richiediPermessoNotifiche } from '@/lib/notifiche';
import { componiScadenza, parseScadenza } from '@/lib/scadenze';
import { formatOra } from '@/lib/date';

import { aggiornaTask, creaTask, ETICHETTE_PRIORITA, ETICHETTE_STATO, leggiTask } from './dati';
import { useObiettiviAttivi } from './obiettivo';

const schema = z.object({
  titolo: z.string().trim().min(1, 'Inserisci un titolo'),
  area: z.enum(AREE),
  priorita: z.enum(['alta', 'media', 'bassa']),
  stato: z.enum(['da_fare', 'in_corso', 'fatto']),
  data: z.date().nullable(),
  orario: z.string().nullable(),
  notifica: z.boolean(),
  checklist: z.array(z.object({ id: z.string(), testo: z.string(), fatto: z.boolean() })),
  note: z.string(),
  goalId: z.string().nullable(),
});

type Valori = z.infer<typeof schema>;

const VUOTO: Valori = {
  titolo: '',
  area: 'personale',
  priorita: 'media',
  stato: 'da_fare',
  data: null,
  orario: null,
  notifica: false,
  checklist: [],
  note: '',
  goalId: null,
};

export default function SchermataFormTask() {
  const { id, goalId } = useLocalSearchParams<{ id?: string; goalId?: string }>();
  const toast = useToast();
  const obiettivi = useObiettiviAttivi();
  const [salvando, setSalvando] = useState(false);
  const { control, handleSubmit, reset, setValue } = useForm<Valori>({
    resolver: zodResolver(schema),
    defaultValues: { ...VUOTO, goalId: goalId ?? null },
  });
  const data = useWatch({ control, name: 'data' });

  useEffect(() => {
    if (!id) return;
    void leggiTask(id).then((t) => {
      if (!t) return;
      const info = parseScadenza(t.scadenza);
      reset({
        titolo: t.titolo,
        area: t.area,
        priorita: t.priorita,
        stato: t.stato,
        data: info?.data ?? null,
        orario: info?.conOrario ? formatOra(info.data) : null,
        notifica: t.notifica,
        checklist: t.checklist,
        note: t.note,
        goalId: t.goalId,
      });
    });
  }, [id, reset]);

  const salva = handleSubmit(async (v) => {
    setSalvando(true);
    try {
      const dati = {
        titolo: v.titolo,
        area: v.area,
        priorita: v.priorita,
        stato: v.stato,
        scadenza: v.data ? componiScadenza(v.data, v.orario) : null,
        notifica: v.data ? v.notifica : false,
        checklist: v.checklist.filter((c) => c.testo.trim() !== ''),
        note: v.note.trim(),
        goalId: v.goalId,
      };
      if (id) await aggiornaTask(id, dati);
      else await creaTask(dati);
      toast({ messaggio: id ? 'Task aggiornato' : 'Task creato', tipo: 'successo' });
      router.back();
    } catch (e) {
      toast({ messaggio: `Errore: ${e instanceof Error ? e.message : String(e)}`, tipo: 'errore' });
    } finally {
      setSalvando(false);
    }
  });

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Modifica task' : 'Nuovo task' }} />
      <Controller
        control={control}
        name="titolo"
        render={({ field, fieldState }) => (
          <Input
            etichetta="Titolo"
            placeholder="Cosa devi fare?"
            value={field.value}
            onChangeText={field.onChange}
            errore={fieldState.error?.message}
            autoFocus={!id}
          />
        )}
      />
      <Controller
        control={control}
        name="area"
        render={({ field }) => (
          <Select
            etichetta="Area"
            valore={field.value}
            opzioni={ELENCO_AREE.map((a) => ({
              valore: a.id,
              etichetta: a.nome,
              colore: a.colore,
            }))}
            onCambia={field.onChange}
          />
        )}
      />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Priorità</Text>
      <Controller
        control={control}
        name="priorita"
        render={({ field }) => (
          <Tabs
            voci={(['alta', 'media', 'bassa'] as const).map((p) => ({
              valore: p,
              etichetta: ETICHETTE_PRIORITA[p],
            }))}
            valore={field.value}
            onCambia={field.onChange}
            className="mb-4"
          />
        )}
      />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Stato</Text>
      <Controller
        control={control}
        name="stato"
        render={({ field }) => (
          <Tabs
            voci={(['da_fare', 'in_corso', 'fatto'] as const).map((s) => ({
              valore: s,
              etichetta: ETICHETTE_STATO[s],
            }))}
            valore={field.value}
            onCambia={field.onChange}
            className="mb-4"
          />
        )}
      />
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Controller
            control={control}
            name="data"
            render={({ field }) => (
              <DatePicker
                etichetta="Scadenza"
                valore={field.value}
                onCambia={field.onChange}
                facoltativo
                segnaposto="Nessuna"
              />
            )}
          />
        </View>
        {data ? (
          <View className="w-32">
            <Controller
              control={control}
              name="orario"
              render={({ field }) => (
                <TimePicker
                  etichetta="Orario"
                  valore={field.value}
                  onCambia={field.onChange}
                  segnaposto="—"
                />
              )}
            />
          </View>
        ) : null}
      </View>
      {data ? (
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-base text-testo">Notifica alla scadenza</Text>
            <Text className="text-sm text-tenue">
              All&apos;orario indicato, oppure alle 9:00 del giorno
            </Text>
          </View>
          <Controller
            control={control}
            name="notifica"
            render={({ field }) => (
              <Interruttore
                etichetta="Notifica alla scadenza"
                valore={field.value}
                onCambia={async (v) => {
                  if (v && !(await richiediPermessoNotifiche())) {
                    toast({
                      messaggio:
                        'Permesso notifiche negato: attivalo dalle impostazioni di Android',
                      tipo: 'errore',
                    });
                    setValue('notifica', false);
                    return;
                  }
                  field.onChange(v);
                }}
              />
            )}
          />
        </View>
      ) : null}
      <Controller
        control={control}
        name="checklist"
        render={({ field }) => (
          <EditorChecklist etichetta="Checklist" voci={field.value} onCambia={field.onChange} />
        )}
      />
      {obiettivi.length > 0 ? (
        <Controller
          control={control}
          name="goalId"
          render={({ field }) => (
            <Select
              etichetta="Obiettivo collegato"
              valore={field.value ?? 'nessuno'}
              opzioni={[
                { valore: 'nessuno', etichetta: 'Nessuno' },
                ...obiettivi.map((g) => ({ valore: g.id, etichetta: g.titolo })),
              ]}
              onCambia={(v) => field.onChange(v === 'nessuno' ? null : v)}
            />
          )}
        />
      ) : null}
      <Controller
        control={control}
        name="note"
        render={({ field }) => (
          <Input
            etichetta="Note"
            value={field.value}
            onChangeText={field.onChange}
            multiline
            style={{ minHeight: 96, textAlignVertical: 'top' }}
            placeholder="Facoltative"
          />
        )}
      />
      <View className="mt-2 gap-3">
        <Button
          titolo={id ? 'Salva' : 'Crea task'}
          caricamento={salvando}
          onPress={() => void salva()}
        />
        <Button titolo="Annulla" variante="secondario" onPress={() => router.back()} />
      </View>
    </Schermata>
  );
}
