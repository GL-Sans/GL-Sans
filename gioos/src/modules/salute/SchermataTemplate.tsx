import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { SceltaChip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import type { TipoAllenamento } from '@/db/schema';

import { daRighe, EditorEsercizi, inRighe, type RigaEsercizio } from './componenti/EditorEsercizi';
import { eliminaTemplate, leggiTemplate, salvaTemplate, TIPI_ALLENAMENTO } from './dati';

export default function SchermataTemplate() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const toast = useToast();
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoAllenamento>('palestra');
  const [righe, setRighe] = useState<RigaEsercizio[]>([]);
  const [errore, setErrore] = useState<string | undefined>();

  useEffect(() => {
    if (id)
      void leggiTemplate(id).then((t) => {
        if (!t) return;
        setNome(t.nome);
        setTipo(t.tipo);
        setRighe(inRighe(t.esercizi));
      });
  }, [id]);

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Template' : 'Nuovo template' }} />
      <Input
        etichetta="Nome"
        placeholder="Es. Petto e tricipiti"
        value={nome}
        onChangeText={setNome}
        errore={errore}
      />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Tipo</Text>
      <View className="mb-4">
        <SceltaChip<TipoAllenamento>
          opzioni={(Object.keys(TIPI_ALLENAMENTO) as TipoAllenamento[])
            .filter((t) => t !== 'corsa')
            .map((t) => ({ valore: t, etichetta: TIPI_ALLENAMENTO[t] }))}
          valore={tipo}
          onCambia={setTipo}
        />
      </View>
      <EditorEsercizi righe={righe} onCambia={setRighe} />
      <View className="gap-3">
        <Button
          titolo="Salva template"
          onPress={async () => {
            if (!nome.trim()) {
              setErrore('Dai un nome al template');
              return;
            }
            await salvaTemplate(id ?? null, { nome, tipo, esercizi: daRighe(righe) });
            router.back();
          }}
        />
        {id ? (
          <Button
            titolo="Elimina template"
            icona={Trash2}
            variante="secondario"
            onPress={async () => {
              const annulla = await eliminaTemplate(id);
              router.back();
              toast({
                messaggio: 'Template eliminato',
                azione: { etichetta: 'Annulla', onPress: () => void annulla() },
              });
            }}
          />
        ) : null}
      </View>
    </Schermata>
  );
}
