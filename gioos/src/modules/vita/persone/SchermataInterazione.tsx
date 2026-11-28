import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { SceltaChip } from '@/components/ui/Chip';
import { DatePicker } from '@/components/ui/DatePicker';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import type { TipoInterazione } from '@/db/schema';
import { aGiornoISO } from '@/lib/date';
import { ordinaDaSentire } from '@/lib/persone';
import { Users } from 'lucide-react-native';

import { registraInterazione, TIPI_INTERAZIONE, usePersone } from './dati';

export default function SchermataInterazione() {
  const params = useLocalSearchParams<{ personId?: string }>();
  const toast = useToast();
  const persone = ordinaDaSentire(usePersone());
  const [personId, setPersonId] = useState<string | null>(params.personId ?? null);
  const [tipo, setTipo] = useState<TipoInterazione>('chiamata');
  const [data, setData] = useState(new Date());
  const [note, setNote] = useState('');

  if (persone.length === 0) {
    return (
      <Schermata safeTop={false}>
        <EmptyState
          icona={Users}
          titolo="Nessuna persona"
          azione={{
            etichetta: 'Aggiungi persona',
            onPress: () => router.replace('/persone/modifica'),
          }}
        />
      </Schermata>
    );
  }

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: 'Nuova interazione' }} />
      <Select
        etichetta="Persona"
        valore={personId}
        segnaposto="Con chi?"
        opzioni={persone.map((p) => ({ valore: p.id, etichetta: p.nome }))}
        onCambia={setPersonId}
      />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Tipo</Text>
      <View className="mb-4">
        <SceltaChip<TipoInterazione>
          opzioni={(Object.keys(TIPI_INTERAZIONE) as TipoInterazione[]).map((t) => ({
            valore: t,
            etichetta: TIPI_INTERAZIONE[t],
          }))}
          valore={tipo}
          onCambia={setTipo}
        />
      </View>
      <DatePicker etichetta="Data" valore={data} onCambia={(d) => d && setData(d)} />
      <Input
        etichetta="Note"
        value={note}
        onChangeText={setNote}
        placeholder="Di cosa avete parlato?"
      />
      <Button
        titolo="Salva"
        onPress={async () => {
          if (!personId) {
            toast({ messaggio: 'Scegli la persona', tipo: 'errore' });
            return;
          }
          await registraInterazione(personId, tipo, aGiornoISO(data), note);
          toast({ messaggio: 'Interazione registrata', tipo: 'successo' });
          router.back();
        }}
      />
    </Schermata>
  );
}
