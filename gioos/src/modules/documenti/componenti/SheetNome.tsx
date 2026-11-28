import { useState } from 'react';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

type Props = {
  visibile: boolean;
  titolo: string;
  iniziale: string;
  conferma: string;
  onChiudi: () => void;
  onConferma: (nome: string) => Promise<void> | void;
};

/** Bottom sheet con un campo di testo (nuova cartella, rinomina). */
export function SheetNome({ visibile, titolo, iniziale, conferma, onChiudi, onConferma }: Props) {
  const [nome, setNome] = useState(iniziale);
  const [errore, setErrore] = useState<string | undefined>();
  const [prima, setPrima] = useState({ visibile, iniziale });
  if (prima.visibile !== visibile || prima.iniziale !== iniziale) {
    setPrima({ visibile, iniziale });
    if (visibile) {
      setNome(iniziale);
      setErrore(undefined);
    }
  }

  const invia = async () => {
    if (!nome.trim()) {
      setErrore('Inserisci un nome');
      return;
    }
    await onConferma(nome.trim());
  };

  return (
    <BottomSheet visibile={visibile} onChiudi={onChiudi} titolo={titolo}>
      <Input
        value={nome}
        onChangeText={setNome}
        autoFocus
        selectTextOnFocus
        errore={errore}
        onSubmitEditing={() => void invia()}
        returnKeyType="done"
      />
      <Button titolo={conferma} onPress={() => void invia()} className="mb-2" />
    </BottomSheet>
  );
}
