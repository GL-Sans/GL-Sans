import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  ChevronRight,
  EllipsisVertical,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Search,
  Upload,
} from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import { useDatiDb } from '@/db/cestino';
import { apriConAppDiSistema, condividiFile } from '@/lib/archivio';
import { formatData } from '@/lib/date';
import { formatDimensione } from '@/lib/formati';
import { useTema } from '@/theme/TemaProvider';

import { antenati } from './albero';
import { IconaFile } from './componenti/IconaFile';
import { SheetNome } from './componenti/SheetNome';
import { SheetSposta } from './componenti/SheetSposta';
import {
  creaCartella,
  eliminaCartella,
  eliminaDocumento,
  importaDocumenti,
  rinominaCartella,
  rinominaDocumento,
  spazioOccupato,
  spostaCartella,
  spostaDocumento,
  useCartelle,
  useDocumenti,
  type Cartella,
  type Documento,
} from './dati';

type Selezionato =
  { tipo: 'cartella'; cartella: Cartella } | { tipo: 'documento'; documento: Documento };

export default function SchermataDocumenti() {
  const { cartella: param } = useLocalSearchParams<{ cartella?: string }>();
  const cartellaId = param && param.length > 0 ? param : null;
  const { colori } = useTema();
  const toast = useToast();
  const conferma = useConferma();
  const cartelle = useCartelle();
  const documenti = useDocumenti();
  const [testo, setTesto] = useState('');
  const [importando, setImportando] = useState(false);
  const [nuovaCartella, setNuovaCartella] = useState(false);
  const [menu, setMenu] = useState<Selezionato | null>(null);
  const [rinomina, setRinomina] = useState<Selezionato | null>(null);
  const [sposta, setSposta] = useState<Selezionato | null>(null);
  const caricaSpazio = useCallback(() => spazioOccupato(), []);
  const { dati: spazio } = useDatiDb(caricaSpazio, { attivi: 0, cestino: 0, numero: 0 });

  const percorso = antenati(cartelle, cartellaId);
  const corrente = percorso[percorso.length - 1];
  const q = testo.trim().toLowerCase();
  const sottocartelle = cartelle.filter((c) => c.parentId === cartellaId);
  const qui = useMemo(
    () =>
      q
        ? documenti.filter((d) => `${d.nome} ${d.tag.join(' ')}`.toLowerCase().includes(q))
        : documenti.filter((d) => d.cartellaId === cartellaId),
    [documenti, cartellaId, q],
  );
  const contenuto = (id: string) =>
    cartelle.filter((c) => c.parentId === id).length +
    documenti.filter((d) => d.cartellaId === id).length;

  const importa = async () => {
    setImportando(true);
    try {
      const n = await importaDocumenti(cartellaId);
      if (n > 0)
        toast({ messaggio: n === 1 ? 'File importato' : `${n} file importati`, tipo: 'successo' });
    } catch (e) {
      toast({
        messaggio: `Importazione non riuscita: ${e instanceof Error ? e.message : String(e)}`,
        tipo: 'errore',
      });
    } finally {
      setImportando(false);
    }
  };

  const elimina = async (s: Selezionato) => {
    setMenu(null);
    try {
      if (s.tipo === 'cartella') {
        const annulla = await eliminaCartella(s.cartella.id);
        toast({
          messaggio: 'Cartella eliminata',
          azione: { etichetta: 'Annulla', onPress: () => void annulla() },
        });
      } else {
        const ok = await conferma({
          titolo: 'Eliminare il file?',
          messaggio: `«${s.documento.nome}» andrà nel cestino. Il file viene cancellato dal telefono quando svuoti il cestino.`,
          conferma: 'Elimina',
          pericoloso: true,
        });
        if (!ok) return;
        const annulla = await eliminaDocumento(s.documento.id);
        toast({
          messaggio: 'File nel cestino',
          azione: { etichetta: 'Annulla', onPress: () => void annulla() },
        });
      }
    } catch (e) {
      toast({ messaggio: e instanceof Error ? e.message : String(e), tipo: 'errore' });
    }
  };

  const azioniMenu = (
    s: Selezionato,
  ): { etichetta: string; azione: () => void; pericolo?: boolean }[] => [
    ...(s.tipo === 'documento'
      ? [
          {
            etichetta: 'Apri',
            azione: () =>
              void apriConAppDiSistema(
                s.documento.percorsoFile,
                s.documento.mime,
                s.documento.nome,
              ),
          },
          {
            etichetta: 'Condividi',
            azione: () =>
              void condividiFile(s.documento.percorsoFile, s.documento.mime, s.documento.nome),
          },
          {
            etichetta: 'Dettagli e tag',
            azione: () => router.push(`/documenti/${s.documento.id}`),
          },
        ]
      : []),
    { etichetta: 'Rinomina', azione: () => setRinomina(s) },
    { etichetta: 'Sposta', azione: () => setSposta(s) },
    { etichetta: 'Elimina', azione: () => void elimina(s), pericolo: true },
  ];

  const vuota = sottocartelle.length === 0 && qui.length === 0;

  return (
    <Schermata safeTop={false} titolo={corrente?.nome ?? 'Documenti'}>
      <Stack.Screen options={{ title: '' }} />
      {percorso.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mt-2 mb-3"
          contentContainerClassName="items-center"
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/documenti')}
            className="min-h-tocco justify-center pr-1"
          >
            <Text className="text-sm text-primario">Documenti</Text>
          </Pressable>
          {percorso.map((c) => (
            <View key={c.id} className="flex-row items-center">
              <ChevronRight size={14} color={colori.tenue} />
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/documenti', params: { cartella: c.id } })}
                className="min-h-tocco justify-center px-1"
              >
                <Text
                  className={`text-sm ${c.id === cartellaId ? 'font-semibold text-testo' : 'text-primario'}`}
                >
                  {c.nome}
                </Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}

      <View className="mb-3 flex-row gap-3">
        <Button
          titolo="Importa file"
          icona={Upload}
          caricamento={importando}
          onPress={() => void importa()}
          className="flex-1"
        />
        <Button
          titolo="Cartella"
          icona={FolderPlus}
          variante="secondario"
          onPress={() => setNuovaCartella(true)}
        />
      </View>

      <View className="mb-4 min-h-tocco flex-row items-center rounded-xl border border-bordo bg-rialzo px-3">
        <Search size={18} color={colori.tenue} />
        <TextInput
          value={testo}
          onChangeText={setTesto}
          placeholder="Cerca in tutti i documenti"
          placeholderTextColor={colori.tenue}
          className="ml-2 flex-1 py-2 text-base text-testo"
        />
      </View>

      {vuota ? (
        <EmptyState
          icona={q ? Search : FolderOpen}
          titolo={q ? 'Nessun documento trovato' : 'Cartella vuota'}
          descrizione={
            q
              ? undefined
              : 'Importa PDF, foto e altri file dal telefono: vengono copiati nello spazio privato di GioOS.'
          }
          azione={q ? undefined : { etichetta: 'Importa file', onPress: () => void importa() }}
        />
      ) : (
        <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
          {!q
            ? sottocartelle.map((c) => (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: '/documenti', params: { cartella: c.id } })
                  }
                  onLongPress={() => setMenu({ tipo: 'cartella', cartella: c })}
                  className="min-h-tocco flex-row items-center border-b border-bordo pl-4 active:bg-rialzo"
                >
                  <View
                    className="h-11 w-11 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${colori.avviso}22` }}
                  >
                    <Folder size={22} color={colori.avviso} />
                  </View>
                  <View className="ml-3 flex-1 py-3">
                    <Text className="text-base text-testo">{c.nome}</Text>
                    <Text className="text-xs text-tenue">{contenuto(c.id)} elementi</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Azioni per ${c.nome}`}
                    onPress={() => setMenu({ tipo: 'cartella', cartella: c })}
                    className="min-h-tocco min-w-tocco items-center justify-center"
                  >
                    <EllipsisVertical size={20} color={colori.tenue} />
                  </Pressable>
                </Pressable>
              ))
            : null}
          {qui.map((d) => (
            <Pressable
              key={d.id}
              accessibilityRole="button"
              onPress={() => router.push(`/documenti/${d.id}`)}
              onLongPress={() => setMenu({ tipo: 'documento', documento: d })}
              className="min-h-tocco flex-row items-center border-b border-bordo pl-4 active:bg-rialzo"
            >
              <IconaFile mime={d.mime} nome={d.nome} percorso={d.percorsoFile} />
              <View className="ml-3 flex-1 py-3">
                <Text className="text-base text-testo" numberOfLines={2}>
                  {d.nome}
                </Text>
                <Text className="text-xs text-tenue">
                  {formatDimensione(d.dimensione)} · {formatData(d.createdAt)}
                  {d.tag.length ? ` · ${d.tag.map((t) => `#${t}`).join(' ')}` : ''}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Azioni per ${d.nome}`}
                onPress={() => setMenu({ tipo: 'documento', documento: d })}
                className="min-h-tocco min-w-tocco items-center justify-center"
              >
                <EllipsisVertical size={20} color={colori.tenue} />
              </Pressable>
            </Pressable>
          ))}
        </View>
      )}

      <View className="mt-6 flex-row items-center justify-center gap-2">
        <HardDrive size={16} color={colori.tenue} />
        <Text className="text-sm text-tenue">
          {formatDimensione(spazio.attivi)} in {spazio.numero} file
          {spazio.cestino > 0 ? ` · ${formatDimensione(spazio.cestino)} nel cestino` : ''}
        </Text>
      </View>

      <BottomSheet
        visibile={menu !== null}
        onChiudi={() => setMenu(null)}
        titolo={menu ? (menu.tipo === 'cartella' ? menu.cartella.nome : menu.documento.nome) : ''}
      >
        {menu
          ? azioniMenu(menu).map((a) => (
              <Pressable
                key={a.etichetta}
                accessibilityRole="button"
                onPress={() => {
                  setMenu(null);
                  a.azione();
                }}
                className="min-h-tocco justify-center border-b border-bordo"
              >
                <Text className={`text-base ${a.pericolo ? 'text-pericolo' : 'text-testo'}`}>
                  {a.etichetta}
                </Text>
              </Pressable>
            ))
          : null}
      </BottomSheet>

      <SheetNome
        visibile={nuovaCartella}
        titolo="Nuova cartella"
        iniziale=""
        conferma="Crea"
        onChiudi={() => setNuovaCartella(false)}
        onConferma={async (nome) => {
          await creaCartella(nome, cartellaId);
          setNuovaCartella(false);
        }}
      />
      <SheetNome
        visibile={rinomina !== null}
        titolo="Rinomina"
        iniziale={
          rinomina
            ? rinomina.tipo === 'cartella'
              ? rinomina.cartella.nome
              : rinomina.documento.nome
            : ''
        }
        conferma="Salva"
        onChiudi={() => setRinomina(null)}
        onConferma={async (nome) => {
          if (rinomina?.tipo === 'cartella') await rinominaCartella(rinomina.cartella.id, nome);
          else if (rinomina?.tipo === 'documento')
            await rinominaDocumento(rinomina.documento.id, nome);
          setRinomina(null);
        }}
      />
      <SheetSposta
        visibile={sposta !== null}
        cartelle={cartelle}
        attuale={
          sposta
            ? sposta.tipo === 'cartella'
              ? sposta.cartella.parentId
              : sposta.documento.cartellaId
            : null
        }
        escludi={sposta?.tipo === 'cartella' ? sposta.cartella.id : undefined}
        onChiudi={() => setSposta(null)}
        onScegli={async (dest) => {
          const s = sposta;
          setSposta(null);
          try {
            if (s?.tipo === 'cartella') await spostaCartella(s.cartella.id, dest);
            else if (s?.tipo === 'documento') await spostaDocumento(s.documento.id, dest);
            toast({ messaggio: 'Spostato', tipo: 'successo' });
          } catch (e) {
            toast({ messaggio: e instanceof Error ? e.message : String(e), tipo: 'errore' });
          }
        }}
      />
    </Schermata>
  );
}
