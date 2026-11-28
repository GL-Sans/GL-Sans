import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Text, View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/Button';
import { SceltaChip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import type { StatoConcorso } from '@/db/schema';
import { zodResolver } from '@/lib/form';

import { leggiConcorso, salvaConcorso, STATI_CONCORSO } from './dati';

const schema = z.object({
  nome: z.string().trim().min(1, 'Inserisci il nome del concorso'),
  ente: z.string(),
  stato: z.enum(['preparazione', 'iscritto', 'in_corso', 'superato', 'non_superato']),
  note: z.string(),
});
type Valori = z.infer<typeof schema>;

export default function SchermataFormConcorso() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [salvando, setSalvando] = useState(false);
  const { control, handleSubmit, reset } = useForm<Valori>({
    resolver: zodResolver(schema),
    defaultValues: { nome: '', ente: '', stato: 'preparazione', note: '' },
  });

  useEffect(() => {
    if (id)
      void leggiConcorso(id).then(
        (c) => c && reset({ nome: c.nome, ente: c.ente, stato: c.stato, note: c.note }),
      );
  }, [id, reset]);

  const salva = handleSubmit(async (v) => {
    setSalvando(true);
    try {
      const nuovo = await salvaConcorso(id ?? null, v);
      if (id) router.back();
      else router.replace(`/studio/concorso/${nuovo}`);
    } finally {
      setSalvando(false);
    }
  });

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Modifica concorso' : 'Nuovo concorso' }} />
      <Controller
        control={control}
        name="nome"
        render={({ field, fieldState }) => (
          <Input
            etichetta="Nome"
            placeholder="Es. Funzionario amministrativo"
            value={field.value}
            onChangeText={field.onChange}
            errore={fieldState.error?.message}
            autoFocus={!id}
          />
        )}
      />
      <Controller
        control={control}
        name="ente"
        render={({ field }) => (
          <Input
            etichetta="Ente"
            placeholder="Es. Regione Lazio"
            value={field.value}
            onChangeText={field.onChange}
          />
        )}
      />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Stato</Text>
      <View className="mb-4">
        <Controller
          control={control}
          name="stato"
          render={({ field }) => (
            <SceltaChip<StatoConcorso>
              opzioni={(Object.keys(STATI_CONCORSO) as StatoConcorso[]).map((s) => ({
                valore: s,
                etichetta: STATI_CONCORSO[s].etichetta,
                colore: STATI_CONCORSO[s].colore,
              }))}
              valore={field.value}
              onCambia={field.onChange}
            />
          )}
        />
      </View>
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
            placeholder="Bando, materie, link…"
          />
        )}
      />
      <View className="mt-2 gap-3">
        <Button titolo="Salva" caricamento={salvando} onPress={() => void salva()} />
        <Button titolo="Annulla" variante="secondario" onPress={() => router.back()} />
      </View>
    </Schermata>
  );
}
