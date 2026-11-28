import { addHours, startOfHour } from 'date-fns';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Text, View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/Button';
import { SceltaChip } from '@/components/ui/Chip';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { Input } from '@/components/ui/Input';
import { Interruttore } from '@/components/ui/Interruttore';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { TimePicker } from '@/components/ui/TimePicker';
import { useToast } from '@/components/ui/Toast';
import { useImpostazione } from '@/db/impostazioni';
import type { EsitoAppuntamento } from '@/db/schema';
import { formatOra } from '@/lib/date';
import { calcolaNetto } from '@/lib/folletto';
import { zodResolver } from '@/lib/form';
import { formatEuro, formatNumero, parseEuro } from '@/lib/valuta';

import {
  eliminaAppuntamento,
  ESITI,
  leggiAppuntamento,
  salvaAppuntamento,
  useClienti,
} from './dati';

const importo = z
  .string()
  .refine((t) => t.trim() === '' || (parseEuro(t) ?? -1) >= 0, 'Importo non valido');

const schema = z.object({
  clienteId: z.string().min(1, 'Scegli un cliente'),
  data: z.date({ error: 'Scegli la data' }),
  ora: z.string(),
  esito: z.enum(['programmato', 'venduto', 'non_venduto', 'rimandato', 'annullato']),
  prodotto: z.string(),
  importoVendita: importo,
  provvigioneLorda: importo,
  note: z.string(),
  nelCalendario: z.boolean(),
});
type Valori = z.infer<typeof schema>;

const testoImporto = (n: number | null) => (n === null ? '' : formatNumero(n, 2));

export default function SchermataFormAppuntamento() {
  const { id, clienteId } = useLocalSearchParams<{ id?: string; clienteId?: string }>();
  const clienti = useClienti();
  const toast = useToast();
  const conferma = useConferma();
  const imponibile = useImpostazione('follettoImponibilePct');
  const ritenuta = useImpostazione('follettoRitenutaPct');
  const [salvando, setSalvando] = useState(false);
  const inizio = startOfHour(addHours(new Date(), 1));
  const { control, handleSubmit, reset } = useForm<Valori>({
    resolver: zodResolver(schema),
    defaultValues: {
      clienteId: clienteId ?? '',
      data: inizio,
      ora: formatOra(inizio),
      esito: 'programmato',
      prodotto: '',
      importoVendita: '',
      provvigioneLorda: '',
      note: '',
      nelCalendario: true,
    },
  });
  const esito = useWatch({ control, name: 'esito' });
  const lordoTesto = useWatch({ control, name: 'provvigioneLorda' });
  const lordo = parseEuro(lordoTesto);

  useEffect(() => {
    if (!id) return;
    void leggiAppuntamento(id).then((a) => {
      if (!a) return;
      const d = new Date(a.dataOra);
      reset({
        clienteId: a.clienteId,
        data: d,
        ora: formatOra(d),
        esito: a.esito,
        prodotto: a.prodotto,
        importoVendita: testoImporto(a.importoVendita),
        provvigioneLorda: testoImporto(a.provvigioneLorda),
        note: a.note,
        nelCalendario: a.deviceEventId !== null,
      });
    });
  }, [id, reset]);

  const salva = handleSubmit(async (v) => {
    setSalvando(true);
    try {
      const [h, m] = v.ora.split(':').map(Number);
      const quando = new Date(v.data);
      quando.setHours(h ?? 9, m ?? 0, 0, 0);
      const { avviso } = await salvaAppuntamento(
        id ?? null,
        {
          clienteId: v.clienteId,
          dataOra: quando.toISOString(),
          esito: v.esito,
          prodotto: v.prodotto.trim(),
          importoVendita: parseEuro(v.importoVendita),
          provvigioneLorda: parseEuro(v.provvigioneLorda),
          note: v.note.trim(),
        },
        v.nelCalendario,
      );
      toast(
        avviso
          ? { messaggio: avviso, tipo: 'errore', durataMs: 6000 }
          : { messaggio: 'Appuntamento salvato', tipo: 'successo' },
      );
      router.back();
    } finally {
      setSalvando(false);
    }
  });

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Appuntamento' : 'Nuovo appuntamento' }} />
      <Controller
        control={control}
        name="clienteId"
        render={({ field, fieldState }) => (
          <View>
            <Select
              etichetta="Cliente"
              valore={field.value || null}
              segnaposto="Scegli un cliente"
              opzioni={clienti.map((c) => ({
                valore: c.id,
                etichetta: c.citta ? `${c.nome} · ${c.citta}` : c.nome,
              }))}
              onCambia={field.onChange}
            />
            {fieldState.error ? (
              <Text className="-mt-3 mb-3 text-sm text-pericolo">{fieldState.error.message}</Text>
            ) : null}
          </View>
        )}
      />
      <Button
        titolo="+ Nuovo cliente"
        variante="fantasma"
        piccolo
        className="-mt-2 mb-2 self-start"
        onPress={() => router.push('/folletto/cliente/modifica')}
      />
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Controller
            control={control}
            name="data"
            render={({ field }) => (
              <DatePicker
                etichetta="Data"
                valore={field.value}
                onCambia={(d) => d && field.onChange(d)}
              />
            )}
          />
        </View>
        <View className="w-28">
          <Controller
            control={control}
            name="ora"
            render={({ field }) => (
              <TimePicker etichetta="Ora" valore={field.value} onCambia={field.onChange} />
            )}
          />
        </View>
      </View>
      <Text className="mb-1.5 text-sm font-medium text-tenue">Esito</Text>
      <View className="mb-4">
        <Controller
          control={control}
          name="esito"
          render={({ field }) => (
            <SceltaChip<EsitoAppuntamento>
              opzioni={(Object.keys(ESITI) as EsitoAppuntamento[]).map((e) => ({
                valore: e,
                etichetta: ESITI[e].etichetta,
                colore: ESITI[e].colore,
              }))}
              valore={field.value}
              onCambia={field.onChange}
            />
          )}
        />
      </View>
      <Controller
        control={control}
        name="prodotto"
        render={({ field }) => (
          <Input
            etichetta="Prodotto"
            placeholder="Es. Kobold VK7"
            value={field.value}
            onChangeText={field.onChange}
          />
        )}
      />
      {esito === 'venduto' ? (
        <>
          <Controller
            control={control}
            name="importoVendita"
            render={({ field, fieldState }) => (
              <Input
                etichetta="Importo vendita"
                keyboardType="decimal-pad"
                suffisso="€"
                value={field.value}
                onChangeText={field.onChange}
                errore={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="provvigioneLorda"
            render={({ field, fieldState }) => (
              <Input
                etichetta="Provvigione lorda"
                keyboardType="decimal-pad"
                suffisso="€"
                value={field.value}
                onChangeText={field.onChange}
                errore={fieldState.error?.message}
                aiuto={
                  lordo !== null
                    ? `Netto stimato: ${formatEuro(calcolaNetto(lordo, imponibile, ritenuta))}`
                    : `Netto = lordo − lordo × ${imponibile}% × ${ritenuta}%`
                }
              />
            )}
          />
        </>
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
            style={{ minHeight: 80, textAlignVertical: 'top' }}
          />
        )}
      />
      <View className="mb-4 flex-row items-center">
        <View className="flex-1 pr-3">
          <Text className="text-base text-testo">Aggiungi anche al calendario</Text>
          <Text className="text-sm text-tenue">
            Crea l&apos;evento nel calendario predefinito e lo tiene aggiornato
          </Text>
        </View>
        <Controller
          control={control}
          name="nelCalendario"
          render={({ field }) => (
            <Interruttore
              etichetta="Aggiungi al calendario"
              valore={field.value}
              onCambia={field.onChange}
            />
          )}
        />
      </View>
      <View className="gap-3">
        <Button titolo="Salva" caricamento={salvando} onPress={() => void salva()} />
        {id ? (
          <Button
            titolo="Elimina appuntamento"
            icona={Trash2}
            variante="secondario"
            onPress={async () => {
              const ok = await conferma({
                titolo: 'Eliminare l’appuntamento?',
                messaggio: 'Se è nel calendario del telefono, verrà eliminato anche l’evento.',
                conferma: 'Elimina',
                pericoloso: true,
              });
              if (!ok) return;
              await eliminaAppuntamento(id);
              toast({ messaggio: 'Appuntamento nel cestino' });
              router.back();
            }}
          />
        ) : null}
      </View>
    </Schermata>
  );
}
