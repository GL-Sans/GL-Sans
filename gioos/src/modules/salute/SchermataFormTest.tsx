import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { aGiornoISO } from '@/lib/date';
import { riepilogoTest } from '@/lib/salute';
import { formatNumero, parseNumero } from '@/lib/valuta';

import { eliminaTest, leggiTest, salvaTest, useTestFisici } from './dati';

export default function SchermataFormTest() {
  const { id, nome: nomeParam } = useLocalSearchParams<{ id?: string; nome?: string }>();
  const toast = useToast();
  const tutti = useTestFisici();
  const riepilogo = useMemo(() => riepilogoTest(tutti), [tutti]);
  const [nome, setNome] = useState(nomeParam ?? '');
  const [data, setData] = useState(new Date());
  const [valore, setValore] = useState('');
  const [unita, setUnita] = useState('');
  const [obiettivo, setObiettivo] = useState('');
  const [miglioreAlto, setMiglioreAlto] = useState(true);
  const [errori, setErrori] = useState<Record<string, string | undefined>>({});

  // Precompila unità, obiettivo e direzione dal test esistente con lo stesso nome.
  const esistente = riepilogo.find((r) => r.nome.toLowerCase() === nome.trim().toLowerCase());
  const [precompilato, setPrecompilato] = useState<string | null>(null);
  if (!id && esistente && precompilato !== esistente.nome) {
    setPrecompilato(esistente.nome);
    setUnita(esistente.unita);
    setObiettivo(
      esistente.obiettivo !== null ? formatNumero(esistente.obiettivo, 2).replace(/,00$/, '') : '',
    );
    setMiglioreAlto(esistente.miglioreAlto);
  }

  useEffect(() => {
    if (!id) return;
    void leggiTest(id).then((t) => {
      if (!t) return;
      setPrecompilato(t.nome);
      setNome(t.nome);
      setData(new Date(`${t.data}T12:00:00`));
      setValore(formatNumero(t.valore, Number.isInteger(t.valore) ? 0 : 2));
      setUnita(t.unita);
      setObiettivo(
        t.obiettivo !== null
          ? formatNumero(t.obiettivo, Number.isInteger(t.obiettivo) ? 0 : 2)
          : '',
      );
      setMiglioreAlto(t.miglioreAlto);
    });
  }, [id]);

  const proposte = riepilogo
    .map((r) => r.nome)
    .filter(
      (n) =>
        n.toLowerCase() !== nome.trim().toLowerCase() &&
        n.toLowerCase().includes(nome.trim().toLowerCase()),
    );

  const salva = async () => {
    const v = parseNumero(valore);
    const o = obiettivo.trim() ? parseNumero(obiettivo) : null;
    const e = {
      nome: nome.trim() ? undefined : 'Inserisci il nome del test',
      valore: v === null ? 'Inserisci un numero' : undefined,
      unita: unita.trim() ? undefined : 'Es. rip, s, km, kg',
      obiettivo: obiettivo.trim() && o === null ? 'Numero non valido' : undefined,
    };
    setErrori(e);
    if (Object.values(e).some(Boolean) || v === null) return;
    await salvaTest(id ?? null, {
      nome,
      data: aGiornoISO(data),
      valore: v,
      unita,
      obiettivo: o,
      miglioreAlto,
    });
    toast({ messaggio: 'Test salvato', tipo: 'successo' });
    router.back();
  };

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Test fisico' : 'Nuovo test fisico' }} />
      <Input
        etichetta="Test"
        placeholder="Es. Trazioni, 5 km, Plank"
        value={nome}
        onChangeText={setNome}
        errore={errori.nome}
      />
      {proposte.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mt-2 mb-4"
          contentContainerClassName="gap-2"
        >
          {proposte.map((p) => (
            <Pressable
              key={p}
              accessibilityRole="button"
              onPress={() => setNome(p)}
              className="min-h-9 justify-center rounded-full border border-bordo px-3"
            >
              <Text className="text-sm text-tenue">{p}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <DatePicker etichetta="Data" valore={data} onCambia={(d) => d && setData(d)} />
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Input
            etichetta="Valore"
            keyboardType="decimal-pad"
            value={valore}
            onChangeText={setValore}
            errore={errori.valore}
          />
        </View>
        <View className="w-28">
          <Input
            etichetta="Unità"
            value={unita}
            onChangeText={setUnita}
            errore={errori.unita}
            autoCapitalize="none"
          />
        </View>
      </View>
      <Input
        etichetta="Obiettivo (facoltativo)"
        keyboardType="decimal-pad"
        value={obiettivo}
        onChangeText={setObiettivo}
        errore={errori.obiettivo}
      />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Il risultato migliore è</Text>
      <Tabs
        voci={[
          { valore: 'alto', etichetta: 'Più alto (rip, kg)' },
          { valore: 'basso', etichetta: 'Più basso (tempi)' },
        ]}
        valore={miglioreAlto ? 'alto' : 'basso'}
        onCambia={(v) => setMiglioreAlto(v === 'alto')}
        className="mb-4"
      />
      <View className="gap-3">
        <Button titolo="Salva" onPress={() => void salva()} />
        {id ? (
          <Button
            titolo="Elimina"
            icona={Trash2}
            variante="secondario"
            onPress={async () => {
              const annulla = await eliminaTest(id);
              router.back();
              toast({
                messaggio: 'Misura eliminata',
                azione: { etichetta: 'Annulla', onPress: () => void annulla() },
              });
            }}
          />
        ) : null}
      </View>
    </Schermata>
  );
}
