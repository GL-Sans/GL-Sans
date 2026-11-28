import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  ExternalLink,
  FolderInput,
  PencilLine,
  SearchX,
  Share2,
  Trash2,
} from 'lucide-react-native';
import { useState } from 'react';
import { Image, Text, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { EditorTag } from '@/components/ui/EditorTag';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import type { Area } from '@/db/schema';
import { apriConAppDiSistema, condividiFile, fileArchivio } from '@/lib/archivio';
import { ELENCO_AREE } from '@/lib/aree';
import { formatDataOra } from '@/lib/date';
import { formatDimensione, tipoFile } from '@/lib/formati';

import { antenati } from './albero';
import { IconaFile } from './componenti/IconaFile';
import { SheetNome } from './componenti/SheetNome';
import { SheetSposta } from './componenti/SheetSposta';
import {
  aggiornaEtichetteDocumento,
  eliminaDocumento,
  rinominaDocumento,
  spostaDocumento,
  useCartelle,
  useDocumenti,
  useDocumento,
} from './dati';

export default function SchermataDocumento() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { documento: d, caricato } = useDocumento(id);
  const cartelle = useCartelle();
  const tutti = useDocumenti();
  const toast = useToast();
  const conferma = useConferma();
  const { width } = useWindowDimensions();
  const [rinomina, setRinomina] = useState(false);
  const [sposta, setSposta] = useState(false);

  if (caricato && (!d || d.deletedAt)) {
    return (
      <Schermata safeTop={false}>
        <EmptyState
          icona={SearchX}
          titolo="Documento non trovato"
          azione={{ etichetta: 'Indietro', onPress: () => router.back() }}
        />
      </Schermata>
    );
  }
  if (!d) return <Schermata safeTop={false}>{null}</Schermata>;

  const immagine = tipoFile(d.mime, d.nome) === 'immagine';
  const percorso = antenati(cartelle, d.cartellaId).map((c) => c.nome);
  const suggerimenti = [...new Set(tutti.flatMap((x) => x.tag))];

  const esegui = async (f: () => Promise<void>) => {
    try {
      await f();
    } catch (e) {
      toast({
        messaggio: `Operazione non riuscita: ${e instanceof Error ? e.message : String(e)}`,
        tipo: 'errore',
      });
    }
  };

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: '' }} />
      <View className="mb-4 items-center">
        {immagine ? (
          <Image
            source={{ uri: fileArchivio(d.percorsoFile).uri }}
            style={{ width: width - 32, height: width - 32, borderRadius: 16 }}
            resizeMode="contain"
            accessibilityLabel={d.nome}
          />
        ) : (
          <IconaFile mime={d.mime} nome={d.nome} percorso={d.percorsoFile} dimensione={96} />
        )}
      </View>
      <Text className="mb-1 text-xl font-bold text-testo">{d.nome}</Text>
      <Text className="mb-4 text-sm text-tenue">
        {formatDimensione(d.dimensione)} · {d.mime} · importato il {formatDataOra(d.createdAt)}
        {'\n'}In: Documenti{percorso.length ? ` › ${percorso.join(' › ')}` : ''}
      </Text>
      <View className="mb-4 flex-row gap-3">
        <Button
          titolo="Apri"
          icona={ExternalLink}
          className="flex-1"
          onPress={() => void esegui(() => apriConAppDiSistema(d.percorsoFile, d.mime, d.nome))}
        />
        <Button
          titolo="Condividi"
          icona={Share2}
          variante="secondario"
          className="flex-1"
          onPress={() => void esegui(() => condividiFile(d.percorsoFile, d.mime, d.nome))}
        />
      </View>
      <Card className="mb-4">
        <EditorTag
          tag={d.tag}
          suggerimenti={suggerimenti}
          onCambia={(tag) => void aggiornaEtichetteDocumento(d.id, tag, d.area)}
        />
        <Select<Area | 'nessuna'>
          etichetta="Area"
          valore={d.area ?? 'nessuna'}
          opzioni={[
            { valore: 'nessuna', etichetta: 'Nessuna' },
            ...ELENCO_AREE.map((a) => ({ valore: a.id, etichetta: a.nome, colore: a.colore })),
          ]}
          onCambia={(v) => void aggiornaEtichetteDocumento(d.id, d.tag, v === 'nessuna' ? null : v)}
        />
      </Card>
      <View className="gap-3">
        <Button
          titolo="Rinomina"
          icona={PencilLine}
          variante="secondario"
          onPress={() => setRinomina(true)}
        />
        <Button
          titolo="Sposta"
          icona={FolderInput}
          variante="secondario"
          onPress={() => setSposta(true)}
        />
        <Button
          titolo="Elimina"
          icona={Trash2}
          variante="secondario"
          onPress={async () => {
            const ok = await conferma({
              titolo: 'Eliminare il file?',
              messaggio: `«${d.nome}» andrà nel cestino.`,
              conferma: 'Elimina',
              pericoloso: true,
            });
            if (!ok) return;
            const annulla = await eliminaDocumento(d.id);
            router.back();
            toast({
              messaggio: 'File nel cestino',
              azione: { etichetta: 'Annulla', onPress: () => void annulla() },
            });
          }}
        />
      </View>
      <SheetNome
        visibile={rinomina}
        titolo="Rinomina"
        iniziale={d.nome}
        conferma="Salva"
        onChiudi={() => setRinomina(false)}
        onConferma={async (n) => {
          await rinominaDocumento(d.id, n);
          setRinomina(false);
        }}
      />
      <SheetSposta
        visibile={sposta}
        cartelle={cartelle}
        attuale={d.cartellaId}
        onChiudi={() => setSposta(false)}
        onScegli={async (dest) => {
          setSposta(false);
          await spostaDocumento(d.id, dest);
          toast({ messaggio: 'Spostato', tipo: 'successo' });
        }}
      />
    </Schermata>
  );
}
