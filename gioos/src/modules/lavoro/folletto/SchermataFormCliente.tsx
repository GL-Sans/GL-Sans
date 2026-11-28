import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import { zodResolver } from '@/lib/form';

import { leggiCliente, salvaCliente } from './dati';

const schema = z.object({
  nome: z.string().trim().min(1, 'Inserisci il nome'),
  telefono: z
    .string()
    .refine((t) => t.trim() === '' || t.replace(/\D/g, '').length >= 6, 'Numero non valido'),
  citta: z.string(),
  indirizzo: z.string(),
  note: z.string(),
});
type Valori = z.infer<typeof schema>;

export default function SchermataFormCliente() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const toast = useToast();
  const [salvando, setSalvando] = useState(false);
  const { control, handleSubmit, reset } = useForm<Valori>({
    resolver: zodResolver(schema),
    defaultValues: { nome: '', telefono: '', citta: '', indirizzo: '', note: '' },
  });

  useEffect(() => {
    if (id)
      void leggiCliente(id).then(
        (c) =>
          c &&
          reset({
            nome: c.nome,
            telefono: c.telefono,
            citta: c.citta,
            indirizzo: c.indirizzo,
            note: c.note,
          }),
      );
  }, [id, reset]);

  const salva = handleSubmit(async (v) => {
    setSalvando(true);
    try {
      await salvaCliente(id ?? null, v);
      toast({ messaggio: id ? 'Cliente aggiornato' : 'Cliente aggiunto', tipo: 'successo' });
      router.back();
    } finally {
      setSalvando(false);
    }
  });

  const campo = (
    name: keyof Valori,
    etichetta: string,
    extra: Partial<Parameters<typeof Input>[0]> = {},
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Input
          etichetta={etichetta}
          value={field.value}
          onChangeText={field.onChange}
          errore={fieldState.error?.message}
          {...extra}
        />
      )}
    />
  );

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Modifica cliente' : 'Nuovo cliente' }} />
      {campo('nome', 'Nome', { placeholder: 'Es. Famiglia Rossi', autoFocus: !id })}
      {campo('telefono', 'Telefono', { keyboardType: 'phone-pad', placeholder: '+39 …' })}
      {campo('citta', 'Città')}
      {campo('indirizzo', 'Indirizzo')}
      {campo('note', 'Note', {
        multiline: true,
        style: { minHeight: 80, textAlignVertical: 'top' },
      })}
      <View className="mt-2 gap-3">
        <Button titolo="Salva" caricamento={salvando} onPress={() => void salva()} />
        <Button titolo="Annulla" variante="secondario" onPress={() => router.back()} />
      </View>
    </Schermata>
  );
}
