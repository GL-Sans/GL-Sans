import { router, useLocalSearchParams } from 'expo-router';
import {
  Cake,
  CalendarClock,
  MessageSquarePlus,
  Pencil,
  SearchX,
  Trash2,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { PulsantiContatto } from '@/components/ui/PulsantiContatto';
import { Schermata } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import { formatCon, formatData } from '@/lib/date';
import { daSentire, fraseDaSentire, giorniSenzaContatto, prossimoCompleanno } from '@/lib/persone';
import { contoAllaRovescia } from '@/lib/scadenze';
import { useTema } from '@/theme/TemaProvider';

import { SheetTipoContatto } from './componenti';
import {
  eliminaInterazione,
  eliminaPersona,
  registraInterazione,
  RELAZIONI,
  TIPI_INTERAZIONE,
  useInterazioni,
  usePersone,
} from './dati';

export default function SchermataPersona() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colori } = useTema();
  const toast = useToast();
  const conferma = useConferma();
  const persone = usePersone();
  const interazioni = useInterazioni(id);
  const [sceltaTipo, setSceltaTipo] = useState(false);
  const p = persone.find((x) => x.id === id);

  if (!p) {
    return (
      <Schermata safeTop={false}>
        <EmptyState
          icona={SearchX}
          titolo="Persona non trovata"
          azione={{ etichetta: 'Indietro', onPress: () => router.back() }}
        />
      </Schermata>
    );
  }
  const c = prossimoCompleanno(p.compleanno);
  const g = giorniSenzaContatto(p);

  return (
    <Schermata safeTop={false} titolo={p.nome}>
      <Text className="-mt-2 mb-4 text-base text-tenue">
        {RELAZIONI[p.relazione]} · da sentire ogni {p.frequenzaGiorni} giorni
      </Text>
      <View className="mb-3 flex-row gap-2">
        <Button
          titolo="Sentito oggi"
          icona={MessageSquarePlus}
          className="flex-1"
          onPress={() => setSceltaTipo(true)}
        />
      </View>
      {p.telefono ? (
        <View className="mb-4">
          <PulsantiContatto telefono={p.telefono} testoWhatsApp={`Ciao ${p.nome.split(' ')[0]}!`} />
        </View>
      ) : null}
      <Card className="mb-4 gap-3">
        <View className="flex-row items-center gap-3">
          <CalendarClock size={18} color={daSentire(p) ? colori.pericolo : colori.tenue} />
          <Text
            className="flex-1 text-base"
            style={{ color: daSentire(p) ? colori.pericolo : colori.testo }}
          >
            {daSentire(p)
              ? fraseDaSentire(p)
              : p.ultimoContatto
                ? `Ultimo contatto ${g === 0 ? 'oggi' : `${g} giorni fa`} (${formatData(p.ultimoContatto)})`
                : 'Nessun contatto registrato'}
          </Text>
        </View>
        {c ? (
          <View className="flex-row items-center gap-3">
            <Cake size={18} color={colori.tenue} />
            <Text className="flex-1 text-base text-testo">
              Compleanno {formatCon(c.data, 'd MMMM')} ({contoAllaRovescia(c.giorni)})
              {c.anni !== null ? ` · compie ${c.anni} anni` : ''}
            </Text>
          </View>
        ) : null}
        {p.note ? <Text className="text-base leading-6 text-tenue">{p.note}</Text> : null}
      </Card>

      <Text className="mb-2 text-base font-semibold text-testo">
        Storico ({interazioni.length})
      </Text>
      {interazioni.length === 0 ? (
        <Text className="mb-4 text-sm text-tenue">Nessuna interazione registrata.</Text>
      ) : null}
      <View className="mb-4 overflow-hidden rounded-2xl border border-bordo bg-superficie">
        {interazioni.map((i) => (
          <View key={i.id} className="min-h-tocco flex-row items-center border-b border-bordo pl-4">
            <View className="flex-1 py-2">
              <Text className="text-base text-testo">
                {TIPI_INTERAZIONE[i.tipo]} · {formatData(i.data)}
              </Text>
              {i.note ? <Text className="text-sm text-tenue">{i.note}</Text> : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Elimina interazione"
              onPress={async () => {
                const annulla = await eliminaInterazione(i);
                toast({
                  messaggio: 'Interazione eliminata',
                  azione: { etichetta: 'Annulla', onPress: () => void annulla() },
                });
              }}
              className="min-h-tocco min-w-tocco items-center justify-center"
            >
              <Trash2 size={18} color={colori.tenue} />
            </Pressable>
          </View>
        ))}
      </View>
      <View className="gap-3">
        <Button
          titolo="Registra un contatto passato"
          variante="secondario"
          onPress={() =>
            router.push({ pathname: '/persone/interazione', params: { personId: p.id } })
          }
        />
        <Button
          titolo="Modifica"
          icona={Pencil}
          variante="secondario"
          onPress={() => router.push({ pathname: '/persone/modifica', params: { id: p.id } })}
        />
        <Button
          titolo="Elimina"
          icona={Trash2}
          variante="secondario"
          onPress={async () => {
            const ok = await conferma({
              titolo: `Eliminare ${p.nome}?`,
              conferma: 'Elimina',
              pericoloso: true,
            });
            if (!ok) return;
            const annulla = await eliminaPersona(p.id);
            router.back();
            toast({
              messaggio: 'Persona eliminata',
              azione: { etichetta: 'Annulla', onPress: () => void annulla() },
            });
          }}
        />
      </View>
      <SheetTipoContatto
        visibile={sceltaTipo}
        onChiudi={() => setSceltaTipo(false)}
        onScegli={async (t) => {
          setSceltaTipo(false);
          await registraInterazione(p.id, t);
          toast({ messaggio: 'Contatto registrato', tipo: 'successo' });
        }}
      />
    </Schermata>
  );
}
