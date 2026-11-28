import { router } from 'expo-router';
import { CalendarPlus, Plus, Search, Store, UserPlus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { PulsantiContatto } from '@/components/ui/PulsantiContatto';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import { INFO_AREE } from '@/lib/aree';
import { useTema } from '@/theme/TemaProvider';

import { RigaAppuntamento } from './componenti/RigaAppuntamento';
import { useAppuntamenti, useClienti } from './dati';
import { StatisticheFolletto } from './Statistiche';

type Vista = 'appuntamenti' | 'clienti' | 'statistiche';

export default function SchermataFolletto() {
  const { colori } = useTema();
  const clienti = useClienti();
  const appuntamenti = useAppuntamenti();
  const [vista, setVista] = useState<Vista>('appuntamenti');
  const [quando, setQuando] = useState<'prossimi' | 'passati'>('prossimi');
  const [testo, setTesto] = useState('');
  const nomi = useMemo(() => new Map(clienti.map((c) => [c.id, c.nome])), [clienti]);
  const adesso = new Date().toISOString();
  const elenco = appuntamenti.filter((a) =>
    quando === 'prossimi' ? a.dataOra >= adesso.slice(0, 10) : a.dataOra < adesso.slice(0, 10),
  );
  const prossimi = [...elenco].sort((a, b) =>
    quando === 'prossimi' ? a.dataOra.localeCompare(b.dataOra) : b.dataOra.localeCompare(a.dataOra),
  );
  const q = testo.trim().toLowerCase();
  const clientiFiltrati = clienti.filter(
    (c) => !q || `${c.nome} ${c.citta} ${c.telefono} ${c.note}`.toLowerCase().includes(q),
  );

  const nuovo = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={vista === 'clienti' ? 'Nuovo cliente' : 'Nuovo appuntamento'}
      onPress={() =>
        router.push(vista === 'clienti' ? '/folletto/cliente/modifica' : '/folletto/appuntamento')
      }
      className="min-h-tocco min-w-tocco items-center justify-center rounded-full"
      style={{ backgroundColor: INFO_AREE.folletto.colore }}
    >
      <Plus size={24} color="#FFFFFF" />
    </Pressable>
  );

  return (
    <Schermata
      safeTop={false}
      titolo="Folletto"
      destra={vista === 'statistiche' ? undefined : nuovo}
    >
      <Tabs
        voci={[
          { valore: 'appuntamenti', etichetta: 'Appuntamenti' },
          { valore: 'clienti', etichetta: 'Clienti' },
          { valore: 'statistiche', etichetta: 'Statistiche' },
        ]}
        valore={vista}
        onCambia={setVista}
        className="mb-4"
      />

      {vista === 'appuntamenti' ? (
        <>
          <Tabs
            voci={[
              { valore: 'prossimi', etichetta: 'Prossimi' },
              { valore: 'passati', etichetta: 'Passati' },
            ]}
            valore={quando}
            onCambia={setQuando}
            className="mb-3"
          />
          {prossimi.length === 0 ? (
            <EmptyState
              icona={CalendarPlus}
              titolo={
                quando === 'prossimi'
                  ? 'Nessun appuntamento in programma'
                  : 'Nessun appuntamento passato'
              }
              descrizione={
                clienti.length === 0
                  ? 'Aggiungi prima un cliente, poi fissa la dimostrazione.'
                  : 'Fissa una dimostrazione: puoi aggiungerla anche al calendario del telefono.'
              }
              azione={{
                etichetta: clienti.length === 0 ? 'Nuovo cliente' : 'Nuovo appuntamento',
                onPress: () =>
                  router.push(
                    clienti.length === 0 ? '/folletto/cliente/modifica' : '/folletto/appuntamento',
                  ),
              }}
            />
          ) : (
            <View className="gap-2">
              {prossimi.map((a) => (
                <RigaAppuntamento key={a.id} app={a} cliente={nomi.get(a.clienteId)} />
              ))}
            </View>
          )}
        </>
      ) : vista === 'clienti' ? (
        <>
          <View className="mb-3 min-h-tocco flex-row items-center rounded-xl border border-bordo bg-rialzo px-3">
            <Search size={18} color={colori.tenue} />
            <TextInput
              value={testo}
              onChangeText={setTesto}
              placeholder="Cerca per nome, città, telefono"
              placeholderTextColor={colori.tenue}
              className="ml-2 flex-1 py-2 text-base text-testo"
            />
          </View>
          {clientiFiltrati.length === 0 ? (
            <EmptyState
              icona={q ? Search : UserPlus}
              titolo={q ? 'Nessun cliente trovato' : 'Nessun cliente'}
              azione={
                q
                  ? undefined
                  : {
                      etichetta: 'Nuovo cliente',
                      onPress: () => router.push('/folletto/cliente/modifica'),
                    }
              }
            />
          ) : (
            <View className="gap-2">
              {clientiFiltrati.map((c) => (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  onPress={() => router.push(`/folletto/cliente/${c.id}`)}
                  className="flex-row items-center rounded-xl border border-bordo bg-superficie p-3 active:opacity-70"
                >
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-testo">{c.nome}</Text>
                    <Text className="text-sm text-tenue">
                      {[c.citta, c.telefono].filter(Boolean).join(' · ') || 'Nessun recapito'}
                    </Text>
                  </View>
                  <PulsantiContatto telefono={c.telefono} compatti />
                </Pressable>
              ))}
            </View>
          )}
        </>
      ) : appuntamenti.length === 0 ? (
        <EmptyState
          icona={Store}
          titolo="Ancora nessun dato"
          descrizione="Le statistiche si basano sugli esiti degli appuntamenti."
        />
      ) : (
        <StatisticheFolletto appuntamenti={appuntamenti} />
      )}
    </Schermata>
  );
}
