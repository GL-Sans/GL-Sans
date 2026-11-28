import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { SceltaChip } from '@/components/ui/Chip';
import { DatePicker } from '@/components/ui/DatePicker';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useImpostazione } from '@/db/impostazioni';
import type { TipoMovimento } from '@/db/schema';
import { vibrazioneLeggera } from '@/lib/aptico';
import { aGiornoISO } from '@/lib/date';
import { formatNumero, parseEuro } from '@/lib/valuta';

import { eliminaMovimento, leggiMovimento, salvaMovimento } from './dati';

export default function SchermataMovimento() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const toast = useToast();
  const catEntrata = useImpostazione('categorieEntrata');
  const catUscita = useImpostazione('categorieUscita');
  const conti = useImpostazione('conti');
  const [tipo, setTipo] = useState<TipoMovimento>('uscita');
  const [importo, setImporto] = useState('');
  const [data, setData] = useState(new Date());
  const [categoria, setCategoria] = useState('');
  const [altraCategoria, setAltraCategoria] = useState('');
  const [conto, setConto] = useState('');
  const [note, setNote] = useState('');
  const [errori, setErrori] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    if (!id) return;
    void leggiMovimento(id).then((m) => {
      if (!m) return;
      setTipo(m.tipo);
      setImporto(formatNumero(m.importo, 2));
      setData(new Date(`${m.data}T12:00:00`));
      setCategoria(m.categoria);
      setConto(m.conto);
      setNote(m.note);
    });
  }, [id]);

  const categorie = tipo === 'entrata' ? catEntrata : catUscita;
  const elencoCategorie =
    categoria && !categorie.includes(categoria) ? [...categorie, categoria] : categorie;
  const elencoConti = conto && !conti.includes(conto) ? [...conti, conto] : conti;

  const salva = async () => {
    const v = parseEuro(importo);
    const cat = altraCategoria.trim() || categoria;
    const cto = conto || conti[0] || 'Conto';
    const e = {
      importo: v === null || v <= 0 ? 'Inserisci un importo maggiore di zero' : undefined,
      categoria: cat ? undefined : 'Scegli una categoria',
    };
    setErrori(e);
    if (e.importo || e.categoria || v === null) return;
    await salvaMovimento(id ?? null, {
      tipo,
      importo: Math.round(v * 100) / 100,
      data: aGiornoISO(data),
      categoria: cat,
      conto: cto,
      note,
    });
    vibrazioneLeggera();
    toast({ messaggio: 'Movimento salvato', tipo: 'successo' });
    router.back();
  };

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Movimento' : 'Nuovo movimento' }} />
      <Tabs
        voci={[
          { valore: 'uscita', etichetta: 'Uscita' },
          { valore: 'entrata', etichetta: 'Entrata' },
        ]}
        valore={tipo}
        onCambia={(t) => {
          setTipo(t);
          setCategoria('');
        }}
        className="mb-4"
      />
      <Input
        etichetta="Importo"
        keyboardType="decimal-pad"
        suffisso="€"
        value={importo}
        onChangeText={setImporto}
        errore={errori.importo}
        autoFocus={!id}
        placeholder="0,00"
      />
      <DatePicker etichetta="Data" valore={data} onCambia={(d) => d && setData(d)} />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Categoria</Text>
      <View className="mb-2">
        <SceltaChip
          opzioni={elencoCategorie.map((c) => ({ valore: c, etichetta: c }))}
          valore={altraCategoria.trim() ? null : categoria}
          onCambia={(c) => {
            setCategoria(c);
            setAltraCategoria('');
          }}
        />
      </View>
      <Input
        placeholder="…oppure scrivi una nuova categoria"
        value={altraCategoria}
        onChangeText={setAltraCategoria}
        errore={errori.categoria}
      />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Conto</Text>
      <View className="mb-4">
        <SceltaChip
          opzioni={elencoConti.map((c) => ({ valore: c, etichetta: c }))}
          valore={conto || conti[0] || null}
          onCambia={setConto}
        />
      </View>
      <Input etichetta="Note" value={note} onChangeText={setNote} placeholder="Facoltative" />
      <View className="gap-3">
        <Button titolo="Salva" onPress={() => void salva()} />
        {id ? (
          <Button
            titolo="Elimina"
            icona={Trash2}
            variante="secondario"
            onPress={async () => {
              const annulla = await eliminaMovimento(id);
              router.back();
              toast({
                messaggio: 'Movimento eliminato',
                azione: { etichetta: 'Annulla', onPress: () => void annulla() },
              });
            }}
          />
        ) : null}
      </View>
    </Schermata>
  );
}
