import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { EditorChecklist, type VoceLista } from '@/components/ui/EditorChecklist';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import type { Area, StatoObiettivo } from '@/db/schema';
import { ELENCO_AREE } from '@/lib/aree';
import { aGiornoISO } from '@/lib/date';
import { parseScadenza } from '@/lib/scadenze';

import { leggiObiettivo, salvaObiettivo } from './dati';

export default function SchermataFormObiettivo() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [titolo, setTitolo] = useState('');
  const [area, setArea] = useState<Area>('personale');
  const [scadenza, setScadenza] = useState<Date | null>(null);
  const [perche, setPerche] = useState('');
  const [milestone, setMilestone] = useState<VoceLista[]>([]);
  const [stato, setStato] = useState<StatoObiettivo>('attivo');
  const [errore, setErrore] = useState<string | undefined>();

  useEffect(() => {
    if (!id) return;
    void leggiObiettivo(id).then((o) => {
      if (!o) return;
      setTitolo(o.titolo);
      setArea(o.area);
      setScadenza(parseScadenza(o.scadenza)?.data ?? null);
      setPerche(o.perche);
      setMilestone(o.milestone);
      setStato(o.stato);
    });
  }, [id]);

  const salva = async () => {
    if (!titolo.trim()) {
      setErrore('Scrivi l’obiettivo');
      return;
    }
    const nuovo = await salvaObiettivo(id ?? null, {
      titolo,
      area,
      scadenza: scadenza ? aGiornoISO(scadenza) : null,
      perche,
      stato,
      milestone: milestone.filter((m) => m.testo.trim()),
    });
    if (id) router.back();
    else router.replace(`/obiettivi/${nuovo}`);
  };

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Modifica obiettivo' : 'Nuovo obiettivo' }} />
      <Input
        etichetta="Obiettivo"
        placeholder="Es. Superare il concorso"
        value={titolo}
        onChangeText={setTitolo}
        errore={errore}
        autoFocus={!id}
      />
      <Input
        etichetta="Perché è importante per te"
        value={perche}
        onChangeText={setPerche}
        multiline
        style={{ minHeight: 96, textAlignVertical: 'top' }}
        placeholder="La motivazione che ti farà andare avanti"
      />
      <Select
        etichetta="Area"
        valore={area}
        opzioni={ELENCO_AREE.map((a) => ({ valore: a.id, etichetta: a.nome, colore: a.colore }))}
        onCambia={setArea}
      />
      <DatePicker
        etichetta="Scadenza"
        valore={scadenza}
        onCambia={setScadenza}
        facoltativo
        segnaposto="Nessuna"
      />
      <EditorChecklist
        etichetta="Milestone"
        voci={milestone}
        onCambia={setMilestone}
        segnaposto="Aggiungi una milestone"
      />
      <View className="gap-3">
        <Button titolo="Salva" onPress={() => void salva()} />
        <Button titolo="Annulla" variante="secondario" onPress={() => router.back()} />
      </View>
    </Schermata>
  );
}
