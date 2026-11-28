import { Check, RotateCcw } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Interruttore } from '@/components/ui/Interruttore';
import { Schermata, Sezione } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { salvaImpostazione, useImpostazione } from '@/db/impostazioni';
import { GuidaSincronizzazione } from '@/modules/calendario/componenti/GuidaSincronizzazione';
import { PermessoCalendario } from '@/modules/calendario/componenti/PermessoCalendario';
import {
  notificaCambioCalendario,
  useCalendariDevice,
  usePermessoCalendario,
  type CalendarioConPreferenze,
} from '@/modules/calendario/stato';
import { useTema } from '@/theme/TemaProvider';

const PALETTE = [
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#EAB308',
  '#84CC16',
  '#22C55E',
  '#10B981',
  '#14B8A6',
  '#06B6D4',
  '#0EA5E9',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#A855F7',
  '#D946EF',
  '#EC4899',
  '#F43F5E',
  '#64748B',
];

export default function SchermataCalendari() {
  const { colori: tema } = useTema();
  const permesso = usePermessoCalendario();
  const { calendari, errore } = useCalendariDevice(permesso.concesso);
  const nascosti = useImpostazione('calendariNascosti');
  const coloriPersonali = useImpostazione('coloriCalendari');
  const predefinito = useImpostazione('calendarioPredefinito');
  const unisci = useImpostazione('unisciDuplicatiCalendario');
  const [perColore, setPerColore] = useState<CalendarioConPreferenze | null>(null);

  const gruppi = useMemo(() => {
    const m = new Map<string, CalendarioConPreferenze[]>();
    for (const c of calendari) {
      const k = c.account;
      m.set(k, [...(m.get(k) ?? []), c]);
    }
    return [...m.entries()];
  }, [calendari]);

  const scrivibili = calendari.filter((c) => c.modificabile);

  const cambiaVisibilita = async (id: string, visibile: boolean) => {
    const nuovi = visibile ? nascosti.filter((n) => n !== id) : [...new Set([...nascosti, id])];
    await salvaImpostazione('calendariNascosti', nuovi);
    notificaCambioCalendario();
  };

  const cambiaColore = async (id: string, colore: string | null) => {
    const nuovi = { ...coloriPersonali };
    if (colore) nuovi[id] = colore;
    else delete nuovi[id];
    await salvaImpostazione('coloriCalendari', nuovi);
    notificaCambioCalendario();
    setPerColore(null);
  };

  if (permesso.caricato && !permesso.concesso) {
    return (
      <Schermata safeTop={false}>
        <PermessoCalendario
          puoChiedere={permesso.puoChiedere}
          onRichiedi={() => void permesso.richiedi()}
        />
      </Schermata>
    );
  }

  return (
    <Schermata safeTop={false}>
      {errore ? <Text className="mb-4 text-sm text-pericolo">{errore}</Text> : null}

      <Sezione titolo="Nuovi eventi">
        <Select
          etichetta="Calendario predefinito"
          valore={predefinito && scrivibili.some((c) => c.id === predefinito) ? predefinito : null}
          segnaposto="Il primo calendario modificabile"
          opzioni={scrivibili.map((c) => ({
            valore: c.id,
            etichetta: `${c.titolo} · ${c.account}`,
            colore: c.colore,
          }))}
          onCambia={(id) => void salvaImpostazione('calendarioPredefinito', id)}
        />
      </Sezione>

      <Sezione titolo="Duplicati">
        <View className="flex-row items-center rounded-2xl border border-bordo bg-superficie px-4 py-3">
          <View className="flex-1 pr-3">
            <Text className="text-base text-testo">Unisci eventi duplicati</Text>
            <Text className="mt-0.5 text-sm text-tenue">
              Lo stesso evento in più calendari (stesso titolo, inizio e fine) compare una volta
              sola con «in 2 calendari».
            </Text>
          </View>
          <Interruttore
            etichetta="Unisci eventi duplicati"
            valore={unisci}
            onCambia={(v) =>
              void salvaImpostazione('unisciDuplicatiCalendario', v).then(notificaCambioCalendario)
            }
          />
        </View>
      </Sezione>

      {permesso.concesso && calendari.length === 0 ? <GuidaSincronizzazione /> : null}

      {gruppi.map(([account, lista]) => (
        <Sezione key={account} titolo={`${account} · ${lista[0]?.tipoAccount ?? ''}`}>
          <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
            {lista.map((c, i) => (
              <View
                key={c.id}
                className={`min-h-tocco flex-row items-center px-2 ${i < lista.length - 1 ? 'border-b border-bordo' : ''}`}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Colore di ${c.titolo}`}
                  onPress={() => setPerColore(c)}
                  className="min-h-tocco min-w-tocco items-center justify-center"
                >
                  <View className="h-6 w-6 rounded-full" style={{ backgroundColor: c.colore }} />
                </Pressable>
                <View className="flex-1 py-3">
                  <Text className={`text-base ${c.visibile ? 'text-testo' : 'text-tenue'}`}>
                    {c.titolo}
                  </Text>
                  <Text className="text-xs text-tenue">
                    {c.modificabile ? 'Modificabile' : 'Sola lettura'}
                    {predefinito === c.id ? ' · predefinito' : ''}
                  </Text>
                </View>
                <View className="pr-2">
                  <Interruttore
                    etichetta={`Mostra ${c.titolo}`}
                    valore={c.visibile}
                    onCambia={(v) => void cambiaVisibilita(c.id, v)}
                  />
                </View>
              </View>
            ))}
          </View>
        </Sezione>
      ))}

      <BottomSheet
        visibile={perColore !== null}
        onChiudi={() => setPerColore(null)}
        titolo={perColore ? `Colore di «${perColore.titolo}»` : ''}
      >
        <Text className="mb-3 text-sm text-tenue">
          Il colore cambia solo dentro GioOS, non sul telefono.
        </Text>
        <View className="flex-row flex-wrap gap-3">
          {PALETTE.map((col) => (
            <Pressable
              key={col}
              accessibilityRole="button"
              accessibilityLabel={`Colore ${col}`}
              onPress={() => perColore && void cambiaColore(perColore.id, col)}
              className="h-12 w-12 items-center justify-center rounded-full"
              style={{ backgroundColor: col }}
            >
              {perColore?.colore === col ? <Check size={22} color="#FFFFFF" /> : null}
            </Pressable>
          ))}
        </View>
        {perColore ? (
          <Button
            titolo="Ripristina colore originale"
            icona={RotateCcw}
            variante="secondario"
            className="mt-5"
            onPress={() => void cambiaColore(perColore.id, null)}
          />
        ) : null}
        <View className="h-2" style={{ backgroundColor: tema.superficie }} />
      </BottomSheet>
    </Schermata>
  );
}
