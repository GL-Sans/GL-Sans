import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { Button } from './Button';

export type OpzioniConferma = {
  titolo: string;
  messaggio?: string;
  conferma?: string;
  annulla?: string;
  pericoloso?: boolean;
};

type Props = OpzioniConferma & {
  visibile: boolean;
  onConferma: () => void;
  onAnnulla: () => void;
};

/** Finestra di conferma (es. prima di eliminare). */
export function ConfirmDialog({
  visibile,
  titolo,
  messaggio,
  conferma = 'Conferma',
  annulla = 'Annulla',
  pericoloso = false,
  onConferma,
  onAnnulla,
}: Props) {
  return (
    <Modal visible={visibile} transparent animationType="fade" onRequestClose={onAnnulla}>
      <Pressable
        accessibilityLabel={annulla}
        onPress={onAnnulla}
        className="flex-1 items-center justify-center px-6"
        style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      >
        <Pressable className="w-full max-w-md rounded-3xl border border-bordo bg-superficie p-5">
          <Text className="text-lg font-bold text-testo">{titolo}</Text>
          {messaggio ? (
            <Text className="mt-2 text-base leading-6 text-tenue">{messaggio}</Text>
          ) : null}
          <View className="mt-6 flex-row justify-end gap-3">
            <Button titolo={annulla} variante="secondario" onPress={onAnnulla} />
            <Button
              titolo={conferma}
              variante={pericoloso ? 'pericolo' : 'primario'}
              onPress={onConferma}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

type Richiesta = OpzioniConferma & { risolvi: (ok: boolean) => void };

const ConfermaContext = createContext<((o: OpzioniConferma) => Promise<boolean>) | null>(null);

/** Permette di chiedere conferma con `await conferma({...})` da qualsiasi schermata. */
export function ConfermaProvider({ children }: { children: ReactNode }) {
  const [richiesta, setRichiesta] = useState<Richiesta | null>(null);
  const ref = useRef<Richiesta | null>(null);

  const chiedi = useCallback(
    (o: OpzioniConferma) =>
      new Promise<boolean>((risolvi) => {
        ref.current?.risolvi(false);
        const r = { ...o, risolvi };
        ref.current = r;
        setRichiesta(r);
      }),
    [],
  );

  const chiudi = (ok: boolean) => {
    ref.current?.risolvi(ok);
    ref.current = null;
    setRichiesta(null);
  };

  return (
    <ConfermaContext.Provider value={chiedi}>
      {children}
      <ConfirmDialog
        visibile={richiesta !== null}
        titolo={richiesta?.titolo ?? ''}
        messaggio={richiesta?.messaggio}
        conferma={richiesta?.conferma}
        annulla={richiesta?.annulla}
        pericoloso={richiesta?.pericoloso}
        onConferma={() => chiudi(true)}
        onAnnulla={() => chiudi(false)}
      />
    </ConfermaContext.Provider>
  );
}

export function useConferma(): (o: OpzioniConferma) => Promise<boolean> {
  const v = useContext(ConfermaContext);
  if (!v) throw new Error('useConferma deve essere usato dentro ConfermaProvider');
  return v;
}
