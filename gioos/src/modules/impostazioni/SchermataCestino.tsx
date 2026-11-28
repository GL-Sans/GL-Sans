import { router } from 'expo-router';
import { RotateCcw, Trash2 } from 'lucide-react-native';
import { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import {
  DESCRIZIONE_TABELLE,
  eliminaDefinitivamente,
  elencoCestino,
  ripristina,
  spostaNelCestino,
  svuotaCestino,
  useDatiDb,
  type ElementoCestino,
} from '@/db/cestino';
import { formatData, formatDataOra } from '@/lib/date';
import { useTema } from '@/theme/TemaProvider';

/** Rende leggibile l'etichetta (le date ISO diventano gg/mm/aaaa). */
function etichettaLeggibile(e: ElementoCestino): string {
  const t = e.etichetta ?? '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return formatData(t);
  if (/^\d{4}-\d{2}-\d{2}T/.test(t)) return formatDataOra(t);
  return t.trim() === '' ? '(senza titolo)' : t;
}

export default function SchermataCestino() {
  const { colori } = useTema();
  const toast = useToast();
  const conferma = useConferma();
  const carica = useCallback(() => elencoCestino(), []);
  const { dati: elementi, errore } = useDatiDb(carica, []);

  const onRipristina = async (e: ElementoCestino) => {
    await ripristina(e.tabella, e.id);
    toast({
      messaggio: 'Elemento ripristinato',
      tipo: 'successo',
      azione: { etichetta: 'Annulla', onPress: () => void spostaNelCestino(e.tabella, e.id) },
    });
  };

  const onElimina = async (e: ElementoCestino) => {
    const ok = await conferma({
      titolo: 'Eliminare definitivamente?',
      messaggio: `«${etichettaLeggibile(e)}» verrà cancellato per sempre.`,
      conferma: 'Elimina',
      pericoloso: true,
    });
    if (!ok) return;
    await eliminaDefinitivamente(e.tabella, e.id);
    toast({ messaggio: 'Eliminato definitivamente' });
  };

  const onSvuota = async () => {
    const ok = await conferma({
      titolo: 'Svuotare il cestino?',
      messaggio: `${elementi.length} elementi verranno cancellati per sempre. Non si può annullare.`,
      conferma: 'Svuota',
      pericoloso: true,
    });
    if (!ok) return;
    const n = await svuotaCestino();
    toast({ messaggio: `Cestino svuotato (${n} elementi)` });
  };

  if (errore) {
    return (
      <Schermata safeTop={false}>
        <Text className="text-base text-pericolo">
          Impossibile leggere il cestino: {errore.message}
        </Text>
      </Schermata>
    );
  }

  if (elementi.length === 0) {
    return (
      <Schermata safeTop={false}>
        <EmptyState
          icona={Trash2}
          titolo="Il cestino è vuoto"
          descrizione="Gli elementi che elimini finiscono qui e puoi ripristinarli quando vuoi."
          azione={{ etichetta: 'Torna alle impostazioni', onPress: () => router.back() }}
        />
      </Schermata>
    );
  }

  return (
    <Schermata safeTop={false}>
      <Button
        titolo="Svuota cestino"
        variante="pericolo"
        icona={Trash2}
        onPress={onSvuota}
        className="mb-4"
      />
      <View className="gap-3">
        {elementi.map((e) => (
          <Card key={`${e.tabella}:${e.id}`} className="flex-row items-center">
            <View className="flex-1">
              <Text className="text-base font-medium text-testo" numberOfLines={2}>
                {etichettaLeggibile(e)}
              </Text>
              <Text className="mt-0.5 text-sm text-tenue">
                {DESCRIZIONE_TABELLE[e.tabella].nome} · eliminato il {formatDataOra(e.deletedAt)}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ripristina"
              onPress={() => void onRipristina(e)}
              className="min-h-tocco min-w-tocco items-center justify-center"
            >
              <RotateCcw size={22} color={colori.primario} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Elimina definitivamente"
              onPress={() => void onElimina(e)}
              className="min-h-tocco min-w-tocco items-center justify-center"
            >
              <Trash2 size={22} color={colori.pericolo} />
            </Pressable>
          </Card>
        ))}
      </View>
    </Schermata>
  );
}
