import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CalendarPlus, MapPin, Pencil, SearchX, Trash2 } from 'lucide-react-native';
import { Linking, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { PulsantiContatto } from '@/components/ui/PulsantiContatto';
import { Schermata } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import { calcolaNetto } from '@/lib/folletto';
import { formatEuro } from '@/lib/valuta';
import { useImpostazione } from '@/db/impostazioni';
import { useTema } from '@/theme/TemaProvider';

import { RigaAppuntamento } from './componenti/RigaAppuntamento';
import { eliminaCliente, useAppuntamenti, useClienti } from './dati';

export default function SchermataCliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienti = useClienti();
  const appuntamenti = useAppuntamenti();
  const { colori } = useTema();
  const toast = useToast();
  const conferma = useConferma();
  const imponibile = useImpostazione('follettoImponibilePct');
  const ritenuta = useImpostazione('follettoRitenutaPct');
  const c = clienti.find((x) => x.id === id);
  const suoi = appuntamenti.filter((a) => a.clienteId === id);

  if (!c) {
    return (
      <Schermata safeTop={false}>
        <EmptyState
          icona={SearchX}
          titolo="Cliente non trovato"
          azione={{ etichetta: 'Indietro', onPress: () => router.back() }}
        />
      </Schermata>
    );
  }

  const lordo = suoi
    .filter((a) => a.esito === 'venduto')
    .reduce((s, a) => s + (a.provvigioneLorda ?? 0), 0);
  const indirizzo = [c.indirizzo, c.citta].filter(Boolean).join(', ');

  return (
    <Schermata safeTop={false} titolo={c.nome}>
      <Stack.Screen options={{ title: '' }} />
      <View className="mb-4">
        <PulsantiContatto telefono={c.telefono} />
      </View>
      <Card className="mb-4 gap-2">
        {c.telefono ? <Text className="text-base text-testo">Tel. {c.telefono}</Text> : null}
        {indirizzo ? (
          <Text
            className="text-base text-primario"
            onPress={() => void Linking.openURL(`geo:0,0?q=${encodeURIComponent(indirizzo)}`)}
          >
            <MapPin size={14} color={colori.primario} /> {indirizzo}
          </Text>
        ) : null}
        {c.note ? <Text className="text-base leading-6 text-tenue">{c.note}</Text> : null}
        {lordo > 0 ? (
          <Text className="text-sm text-successo">
            Provvigioni: {formatEuro(lordo)} lordi ·{' '}
            {formatEuro(calcolaNetto(lordo, imponibile, ritenuta))} netti
          </Text>
        ) : null}
      </Card>
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-base font-semibold text-testo">Appuntamenti ({suoi.length})</Text>
      </View>
      <View className="mb-4 gap-2">
        {suoi.map((a) => (
          <RigaAppuntamento key={a.id} app={a} cliente={c.nome} />
        ))}
        <Button
          titolo="Nuovo appuntamento"
          icona={CalendarPlus}
          variante="secondario"
          onPress={() =>
            router.push({ pathname: '/folletto/appuntamento', params: { clienteId: c.id } })
          }
        />
      </View>
      <View className="gap-3">
        <Button
          titolo="Modifica cliente"
          icona={Pencil}
          onPress={() =>
            router.push({ pathname: '/folletto/cliente/modifica', params: { id: c.id } })
          }
        />
        <Button
          titolo="Elimina cliente"
          icona={Trash2}
          variante="secondario"
          onPress={async () => {
            const ok = await conferma({
              titolo: 'Eliminare il cliente?',
              messaggio: suoi.length
                ? 'Gli appuntamenti restano nello storico e nelle statistiche.'
                : undefined,
              conferma: 'Elimina',
              pericoloso: true,
            });
            if (!ok) return;
            const annulla = await eliminaCliente(c.id);
            router.back();
            toast({
              messaggio: 'Cliente eliminato',
              azione: { etichetta: 'Annulla', onPress: () => void annulla() },
            });
          }}
        />
      </View>
    </Schermata>
  );
}
