import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import type { TipoHirewave } from '@/db/schema';
import { aGiornoISO } from '@/lib/date';
import { zodResolver } from '@/lib/form';
import { parseScadenza } from '@/lib/scadenze';
import { formatNumero, parseNumero } from '@/lib/valuta';

import { eliminaVoce, leggiVoce, salvaVoce, TIPI } from './dati';

const schema = z
  .object({
    tipo: z.enum(['todo', 'scadenza', 'contatto', 'kpi']),
    titolo: z.string().trim().min(1, 'Campo obbligatorio'),
    data: z.date().nullable(),
    valore: z.string(),
    note: z.string(),
    contatto: z.string(),
  })
  .superRefine((v, ctx) => {
    if ((v.tipo === 'scadenza' || v.tipo === 'kpi') && !v.data)
      ctx.addIssue({ code: 'custom', path: ['data'], message: 'Scegli la data' });
    if (v.tipo === 'kpi' && parseNumero(v.valore) === null)
      ctx.addIssue({ code: 'custom', path: ['valore'], message: 'Inserisci un numero' });
  });
type Valori = z.infer<typeof schema>;

const ETICHETTA_TITOLO: Record<TipoHirewave, string> = {
  todo: 'Cosa fare',
  scadenza: 'Scadenza',
  contatto: 'Nome',
  kpi: 'Nome del KPI',
};

export default function SchermataFormHirewave() {
  const params = useLocalSearchParams<{ id?: string; tipo?: TipoHirewave; titolo?: string }>();
  const toast = useToast();
  const [fatto, setFatto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const { control, handleSubmit, reset } = useForm<Valori>({
    resolver: zodResolver(schema),
    defaultValues: {
      tipo: params.tipo ?? 'todo',
      titolo: params.titolo ?? '',
      data: params.tipo === 'kpi' ? new Date() : null,
      valore: '',
      note: '',
      contatto: '',
    },
  });
  const tipo = useWatch({ control, name: 'tipo' });

  useEffect(() => {
    if (!params.id) return;
    void leggiVoce(params.id).then((v) => {
      if (!v) return;
      setFatto(v.fatto);
      reset({
        tipo: v.tipo,
        titolo: v.titolo,
        data: parseScadenza(v.data)?.data ?? null,
        valore: v.valore === null ? '' : formatNumero(v.valore, Number.isInteger(v.valore) ? 0 : 2),
        note: v.note,
        contatto: v.contatto,
      });
    });
  }, [params.id, reset]);

  const salva = handleSubmit(async (v) => {
    setSalvando(true);
    try {
      await salvaVoce(params.id ?? null, {
        tipo: v.tipo,
        titolo: v.titolo,
        data: v.data && v.tipo !== 'contatto' ? aGiornoISO(v.data) : null,
        valore: v.tipo === 'kpi' ? parseNumero(v.valore) : null,
        note: v.note,
        fatto: v.tipo === 'todo' ? fatto : false,
        contatto: v.tipo === 'contatto' ? v.contatto : '',
      });
      toast({ messaggio: 'Salvato', tipo: 'successo' });
      router.back();
    } finally {
      setSalvando(false);
    }
  });

  return (
    <Schermata safeTop={false}>
      <Stack.Screen
        options={{ title: params.id ? 'Modifica' : `Nuovo: ${TIPI[tipo].singolare}` }}
      />
      {!params.id ? (
        <Controller
          control={control}
          name="tipo"
          render={({ field }) => (
            <Tabs
              voci={(Object.keys(TIPI) as TipoHirewave[]).map((t) => ({
                valore: t,
                etichetta: TIPI[t].etichetta,
              }))}
              valore={field.value}
              onCambia={field.onChange}
              className="mb-4"
            />
          )}
        />
      ) : null}
      <Controller
        control={control}
        name="titolo"
        render={({ field, fieldState }) => (
          <Input
            etichetta={ETICHETTA_TITOLO[tipo]}
            value={field.value}
            onChangeText={field.onChange}
            errore={fieldState.error?.message}
            placeholder={tipo === 'kpi' ? 'Es. Candidati contattati' : undefined}
          />
        )}
      />
      {tipo !== 'contatto' ? (
        <Controller
          control={control}
          name="data"
          render={({ field, fieldState }) => (
            <DatePicker
              etichetta={tipo === 'todo' ? 'Entro il (facoltativo)' : 'Data'}
              valore={field.value}
              onCambia={field.onChange}
              facoltativo={tipo === 'todo'}
              segnaposto={tipo === 'todo' ? 'Nessuna' : undefined}
              errore={fieldState.error?.message}
            />
          )}
        />
      ) : null}
      {tipo === 'kpi' ? (
        <Controller
          control={control}
          name="valore"
          render={({ field, fieldState }) => (
            <Input
              etichetta="Valore"
              keyboardType="decimal-pad"
              value={field.value}
              onChangeText={field.onChange}
              errore={fieldState.error?.message}
            />
          )}
        />
      ) : null}
      {tipo === 'contatto' ? (
        <Controller
          control={control}
          name="contatto"
          render={({ field }) => (
            <Input
              etichetta="Telefono o email"
              value={field.value}
              onChangeText={field.onChange}
              autoCapitalize="none"
            />
          )}
        />
      ) : null}
      <Controller
        control={control}
        name="note"
        render={({ field }) => (
          <Input
            etichetta={tipo === 'contatto' ? 'Azienda, ruolo, note' : 'Note'}
            value={field.value}
            onChangeText={field.onChange}
            multiline
            style={{ minHeight: 80, textAlignVertical: 'top' }}
          />
        )}
      />
      {params.id && tipo === 'todo' ? (
        <Button
          titolo={fatto ? 'Segna come da fare' : 'Segna come fatto'}
          variante="secondario"
          onPress={() => setFatto((f) => !f)}
          className="mb-3"
        />
      ) : null}
      <View className="gap-3">
        <Button titolo="Salva" caricamento={salvando} onPress={() => void salva()} />
        {params.id ? (
          <Button
            titolo="Elimina"
            icona={Trash2}
            variante="secondario"
            onPress={async () => {
              const id = params.id;
              if (!id) return;
              const annulla = await eliminaVoce(id);
              router.back();
              toast({
                messaggio: 'Eliminato',
                azione: { etichetta: 'Annulla', onPress: () => void annulla() },
              });
            }}
          />
        ) : null}
      </View>
    </Schermata>
  );
}
