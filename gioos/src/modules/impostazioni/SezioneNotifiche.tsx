import { useCallback, useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Interruttore } from '@/components/ui/Interruttore';
import { Sezione } from '@/components/ui/Schermata';
import { TimePicker } from '@/components/ui/TimePicker';
import { useToast } from '@/components/ui/Toast';
import { salvaImpostazione, useImpostazione, type ChiaveImpostazione } from '@/db/impostazioni';
import { notificaDiProva, permessoNotifiche, richiediPermessoNotifiche } from '@/lib/notifiche';
import { useAlRitornoInPrimoPiano } from '@/modules/calendario/stato';
import { riprogrammaNotifiche } from '@/modules/notifiche-app';
import { trovaModulo } from '@/modules/registry';

function RigaInterruttore({
  titolo,
  descrizione,
  valore,
  onCambia,
}: {
  titolo: string;
  descrizione: string;
  valore: boolean;
  onCambia: (v: boolean) => void;
}) {
  return (
    <View className="mb-3 flex-row items-center">
      <View className="flex-1 pr-3">
        <Text className="text-base text-testo">{titolo}</Text>
        <Text className="text-sm text-tenue">{descrizione}</Text>
      </View>
      <Interruttore etichetta={titolo} valore={valore} onCambia={onCambia} />
    </View>
  );
}

export function SezioneNotifiche() {
  const toast = useToast();
  const [permesso, setPermesso] = useState<{ concesso: boolean; puoChiedere: boolean } | null>(
    null,
  );
  const riepilogo = useImpostazione('riepilogoMattutino');
  const orario = useImpostazione('orarioRiepilogo');
  const serale = useImpostazione('notificaPersoneSera');
  const orarioSerale = useImpostazione('orarioSerale');
  const personePronte = trovaModulo('persone')?.pronto === true;

  const aggiorna = useCallback(() => {
    permessoNotifiche()
      .then(setPermesso)
      .catch(() => setPermesso({ concesso: false, puoChiedere: false }));
  }, []);
  useEffect(aggiorna, [aggiorna]);
  useAlRitornoInPrimoPiano(aggiorna);

  const salva = async <K extends ChiaveImpostazione>(
    k: K,
    v: Parameters<typeof salvaImpostazione<K>>[1],
  ) => {
    await salvaImpostazione(k, v);
    await riprogrammaNotifiche();
  };

  const attivaSeServe = async (v: boolean): Promise<boolean> => {
    if (!v) return true;
    const ok = await richiediPermessoNotifiche();
    aggiorna();
    if (!ok) toast({ messaggio: 'Permesso notifiche negato', tipo: 'errore' });
    return ok;
  };

  return (
    <Sezione titolo="Notifiche">
      <View className="rounded-2xl border border-bordo bg-superficie p-4">
        {permesso && !permesso.concesso ? (
          <View className="mb-4">
            <Text className="mb-3 text-sm text-avviso">
              Le notifiche sono disattivate: promemoria e scadenze non verranno mostrati.
            </Text>
            {permesso.puoChiedere ? (
              <Button
                titolo="Attiva notifiche"
                onPress={() =>
                  void richiediPermessoNotifiche().then(() => {
                    aggiorna();
                    void riprogrammaNotifiche();
                  })
                }
              />
            ) : (
              <Button
                titolo="Apri impostazioni di sistema"
                variante="secondario"
                onPress={() => void Linking.openSettings()}
              />
            )}
          </View>
        ) : null}
        <RigaInterruttore
          titolo="Riepilogo mattutino"
          descrizione="Es. «Oggi: 3 eventi, 2 task, senti Marco»"
          valore={riepilogo}
          onCambia={async (v) => {
            if (await attivaSeServe(v)) await salva('riepilogoMattutino', v);
          }}
        />
        {riepilogo ? (
          <TimePicker
            etichetta="Orario del riepilogo"
            valore={orario}
            onCambia={(o) => void salva('orarioRiepilogo', o)}
          />
        ) : null}
        {personePronte ? (
          <>
            <RigaInterruttore
              titolo="Persone da sentire (sera)"
              descrizione="Una notifica serale con chi non senti da troppo tempo"
              valore={serale}
              onCambia={async (v) => {
                if (await attivaSeServe(v)) await salva('notificaPersoneSera', v);
              }}
            />
            {serale ? (
              <TimePicker
                etichetta="Orario serale"
                valore={orarioSerale}
                onCambia={(o) => void salva('orarioSerale', o)}
              />
            ) : null}
          </>
        ) : null}
        <Button
          titolo="Invia una notifica di prova"
          variante="secondario"
          onPress={async () => {
            if (await attivaSeServe(true)) {
              await notificaDiProva();
              toast({ messaggio: 'Arriverà tra 3 secondi' });
            }
          }}
        />
      </View>
    </Sezione>
  );
}
