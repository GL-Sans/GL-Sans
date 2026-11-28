import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Bold, Heading, Italic, List, ListChecks, Pin, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EditorTag } from '@/components/ui/EditorTag';
import { Markdown } from '@/components/ui/Markdown';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import type { Area } from '@/db/schema';
import { ELENCO_AREE } from '@/lib/aree';
import { invertiSpunta } from '@/lib/markdown';
import { useTema } from '@/theme/TemaProvider';

import {
  aggiornaNota,
  creaNota,
  eliminaNota,
  leggiNota,
  tagUsati,
  useNote,
  type DatiNota,
} from './dati';

const VUOTA: DatiNota = { titolo: '', corpo: '', tag: [], area: null, fissata: false };

/** Inserisce del testo nella posizione del cursore. */
function inserisci(
  corpo: string,
  sel: { start: number; end: number },
  prima: string,
  dopo = '',
  aCapo = false,
): string {
  const selezionato = corpo.slice(sel.start, sel.end);
  const inizioRiga = aCapo && sel.start > 0 && corpo[sel.start - 1] !== '\n' ? '\n' : '';
  return `${corpo.slice(0, sel.start)}${inizioRiga}${prima}${selezionato}${dopo}${corpo.slice(sel.end)}`;
}

export default function SchermataNota() {
  const params = useLocalSearchParams<{ id: string }>();
  const { colori } = useTema();
  const toast = useToast();
  const tutte = useNote();
  const suggerimenti = useMemo(() => tagUsati(tutte), [tutte]);
  const [id, setId] = useState<string | null>(
    params.id && params.id !== 'nuova' ? params.id : null,
  );
  const [dati, setDati] = useState<DatiNota>(VUOTA);
  const [caricata, setCaricata] = useState(id === null);
  const [vista, setVista] = useState<'modifica' | 'anteprima'>(id ? 'anteprima' : 'modifica');
  const [stato, setStato] = useState<'salvata' | 'modificata' | 'salvataggio'>('salvata');
  const [selezione, setSelezione] = useState({ start: 0, end: 0 });
  const creazione = useRef<Promise<string> | null>(null);

  useEffect(() => {
    if (!id || caricata) return;
    void leggiNota(id).then((n) => {
      if (n)
        setDati({ titolo: n.titolo, corpo: n.corpo, tag: n.tag, area: n.area, fissata: n.fissata });
      setCaricata(true);
    });
  }, [id, caricata]);

  // Salvataggio automatico 700 ms dopo l'ultima modifica.
  useEffect(() => {
    if (stato !== 'modificata') return;
    const t = setTimeout(async () => {
      setStato('salvataggio');
      if (id) {
        await aggiornaNota(id, dati);
      } else if (dati.titolo.trim() || dati.corpo.trim()) {
        creazione.current ??= creaNota(dati);
        const nuovo = await creazione.current;
        setId(nuovo);
      }
      setStato('salvata');
    }, 700);
    return () => clearTimeout(t);
  }, [dati, stato, id]);

  // Se si esce con modifiche in attesa, salva subito.
  const ultimo = useRef({ dati, id, stato });
  useEffect(() => {
    ultimo.current = { dati, id, stato };
  });
  useEffect(
    () => () => {
      const { dati: d, id: i, stato: s } = ultimo.current;
      if (s !== 'modificata') return;
      if (i) void aggiornaNota(i, d);
      else if (!creazione.current && (d.titolo.trim() || d.corpo.trim())) void creaNota(d);
    },
    [],
  );

  const cambia = (parziale: Partial<DatiNota>) => {
    setDati((d) => ({ ...d, ...parziale }));
    setStato('modificata');
  };

  const strumenti: { icona: typeof Bold; etichetta: string; azione: () => void }[] = [
    {
      icona: Heading,
      etichetta: 'Titolo',
      azione: () => cambia({ corpo: inserisci(dati.corpo, selezione, '## ', '', true) }),
    },
    {
      icona: Bold,
      etichetta: 'Grassetto',
      azione: () => cambia({ corpo: inserisci(dati.corpo, selezione, '**', '**') }),
    },
    {
      icona: Italic,
      etichetta: 'Corsivo',
      azione: () => cambia({ corpo: inserisci(dati.corpo, selezione, '*', '*') }),
    },
    {
      icona: List,
      etichetta: 'Elenco',
      azione: () => cambia({ corpo: inserisci(dati.corpo, selezione, '- ', '', true) }),
    },
    {
      icona: ListChecks,
      etichetta: 'Checklist',
      azione: () => cambia({ corpo: inserisci(dati.corpo, selezione, '- [ ] ', '', true) }),
    },
  ];

  const elimina = async () => {
    if (!id) {
      router.back();
      return;
    }
    const annulla = await eliminaNota(id);
    router.back();
    toast({
      messaggio: 'Nota eliminata',
      azione: { etichetta: 'Annulla', onPress: () => void annulla() },
    });
  };

  const destraHeader = () => (
    <View className="flex-row">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dati.fissata ? 'Sblocca dalla cima' : 'Fissa in alto'}
        onPress={() => cambia({ fissata: !dati.fissata })}
        className="min-h-tocco min-w-tocco items-center justify-center"
      >
        <Pin
          size={22}
          color={dati.fissata ? colori.avviso : colori.tenue}
          fill={dati.fissata ? colori.avviso : 'transparent'}
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Elimina nota"
        onPress={() => void elimina()}
        className="min-h-tocco min-w-tocco items-center justify-center"
      >
        <Trash2 size={22} color={colori.tenue} />
      </Pressable>
    </View>
  );

  if (!caricata) return <Schermata safeTop={false}>{null}</Schermata>;

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: '', headerRight: destraHeader }} />
      <TextInput
        value={dati.titolo}
        onChangeText={(titolo) => cambia({ titolo })}
        placeholder="Titolo"
        placeholderTextColor={colori.tenue}
        className="mb-3 text-2xl font-bold text-testo"
        autoFocus={!id}
      />
      <Tabs
        voci={[
          { valore: 'modifica', etichetta: 'Modifica' },
          { valore: 'anteprima', etichetta: 'Anteprima' },
        ]}
        valore={vista}
        onCambia={setVista}
        className="mb-3"
      />
      {vista === 'modifica' ? (
        <>
          <View className="mb-2 flex-row gap-1">
            {strumenti.map((s) => (
              <Pressable
                key={s.etichetta}
                accessibilityRole="button"
                accessibilityLabel={s.etichetta}
                onPress={s.azione}
                className="min-h-tocco min-w-tocco items-center justify-center rounded-lg bg-rialzo"
              >
                <s.icona size={18} color={colori.testo} />
              </Pressable>
            ))}
          </View>
          <TextInput
            value={dati.corpo}
            onChangeText={(corpo) => cambia({ corpo })}
            onSelectionChange={(e) => setSelezione(e.nativeEvent.selection)}
            multiline
            placeholder={'Scrivi in markdown: # titolo, **grassetto**, - elenco, - [ ] da fare'}
            placeholderTextColor={colori.tenue}
            className="mb-4 min-h-[260px] rounded-xl border border-bordo bg-rialzo p-3 text-base leading-6 text-testo"
            style={{ textAlignVertical: 'top' }}
          />
        </>
      ) : (
        <View className="mb-4 min-h-[120px] rounded-xl border border-bordo bg-superficie p-4">
          {dati.corpo.trim() ? (
            <Markdown
              sorgente={dati.corpo}
              onSpunta={(riga) => cambia({ corpo: invertiSpunta(dati.corpo, riga) })}
            />
          ) : (
            <Text className="text-base text-tenue">Nota vuota</Text>
          )}
        </View>
      )}
      <EditorTag tag={dati.tag} onCambia={(tag) => cambia({ tag })} suggerimenti={suggerimenti} />
      <Select<Area | 'nessuna'>
        etichetta="Area"
        valore={dati.area ?? 'nessuna'}
        opzioni={[
          { valore: 'nessuna', etichetta: 'Nessuna' },
          ...ELENCO_AREE.map((a) => ({ valore: a.id, etichetta: a.nome, colore: a.colore })),
        ]}
        onCambia={(v) => cambia({ area: v === 'nessuna' ? null : v })}
      />
      <Text className="mb-3 text-center text-xs text-tenue">
        {stato === 'salvata'
          ? id
            ? 'Salvata'
            : 'Scrivi qualcosa per salvare'
          : stato === 'salvataggio'
            ? 'Salvataggio…'
            : 'Modifiche non ancora salvate'}
      </Text>
      <Button titolo="Fatto" variante="secondario" onPress={() => router.back()} />
    </Schermata>
  );
}
