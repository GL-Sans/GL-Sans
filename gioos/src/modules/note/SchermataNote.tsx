import { router } from 'expo-router';
import { Pin, Plus, Search, StickyNote } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { INFO_AREE } from '@/lib/aree';
import { formatData } from '@/lib/date';
import { testoSemplice } from '@/lib/markdown';
import { useTema } from '@/theme/TemaProvider';

import { filtraNote, tagUsati, useNote, type Nota } from './dati';

function CardNota({ nota }: { nota: Nota }) {
  const { colori } = useTema();
  const anteprima = testoSemplice(nota.corpo);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nota.titolo || 'Nota senza titolo'}
      onPress={() => router.push(`/note/${nota.id}`)}
      className="rounded-2xl border border-bordo bg-superficie p-4 active:opacity-70"
    >
      <View className="flex-row items-start">
        <Text className="flex-1 text-base font-semibold text-testo" numberOfLines={2}>
          {nota.titolo || 'Senza titolo'}
        </Text>
        {nota.fissata ? <Pin size={16} color={colori.avviso} fill={colori.avviso} /> : null}
      </View>
      {anteprima ? (
        <Text className="mt-1 text-sm leading-5 text-tenue" numberOfLines={3}>
          {anteprima}
        </Text>
      ) : null}
      <View className="mt-2 flex-row flex-wrap items-center gap-x-2 gap-y-1">
        <Text className="text-xs text-tenue">{formatData(nota.updatedAt)}</Text>
        {nota.area ? (
          <Text className="text-xs font-medium" style={{ color: INFO_AREE[nota.area].colore }}>
            {INFO_AREE[nota.area].nome}
          </Text>
        ) : null}
        {nota.tag.map((t) => (
          <Text key={t} className="text-xs text-primario">
            #{t}
          </Text>
        ))}
      </View>
    </Pressable>
  );
}

export default function SchermataNote() {
  const { colori } = useTema();
  const note = useNote();
  const [testo, setTesto] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const tutti = useMemo(() => tagUsati(note), [note]);
  const filtrate = filtraNote(note, testo, tag);
  const fissate = filtrate.filter((n) => n.fissata);
  const altre = filtrate.filter((n) => !n.fissata);

  const nuova = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Nuova nota"
      onPress={() => router.push('/note/nuova')}
      className="min-h-tocco min-w-tocco items-center justify-center rounded-full bg-primario"
    >
      <Plus size={24} color={colori.suPrimario} />
    </Pressable>
  );

  return (
    <Schermata safeTop={false} titolo="Note" destra={nuova}>
      {note.length === 0 ? (
        <EmptyState
          icona={StickyNote}
          titolo="Nessuna nota"
          descrizione="Scrivi idee, liste e appunti in markdown, con tag e note fissate in alto."
          azione={{ etichetta: 'Nuova nota', onPress: () => router.push('/note/nuova') }}
        />
      ) : (
        <>
          <View className="mb-3 min-h-tocco flex-row items-center rounded-xl border border-bordo bg-rialzo px-3">
            <Search size={18} color={colori.tenue} />
            <TextInput
              value={testo}
              onChangeText={setTesto}
              placeholder="Cerca nelle note"
              placeholderTextColor={colori.tenue}
              className="ml-2 flex-1 py-2 text-base text-testo"
            />
          </View>
          {tutti.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-4"
              contentContainerClassName="gap-2"
            >
              <Chip etichetta="Tutte" attivo={tag === null} onPress={() => setTag(null)} />
              {tutti.map((t) => (
                <Chip
                  key={t}
                  etichetta={`#${t}`}
                  attivo={tag === t}
                  onPress={() => setTag(tag === t ? null : t)}
                />
              ))}
            </ScrollView>
          ) : null}
          {filtrate.length === 0 ? (
            <EmptyState icona={Search} titolo="Nessuna nota trovata" />
          ) : null}
          {fissate.length > 0 ? (
            <View className="mb-4">
              <Text className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-tenue">
                Fissate
              </Text>
              <View className="gap-3">
                {fissate.map((n) => (
                  <CardNota key={n.id} nota={n} />
                ))}
              </View>
            </View>
          ) : null}
          {altre.length > 0 ? (
            <View>
              {fissate.length > 0 ? (
                <Text className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-tenue">
                  Altre
                </Text>
              ) : null}
              <View className="gap-3">
                {altre.map((n) => (
                  <CardNota key={n.id} nota={n} />
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}
    </Schermata>
  );
}
