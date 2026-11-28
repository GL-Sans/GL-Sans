import { router } from 'expo-router';
import { Search } from 'lucide-react-native';
import { View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { GruppoRighe, Riga } from '@/components/ui/Riga';
import { Schermata } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import { moduliPerSezione } from '@/modules/registry';

export default function SchermataAltro() {
  const toast = useToast();
  const moduli = moduliPerSezione('altro');

  return (
    <Schermata titolo="Altro">
      <View className="mb-4">
        <GruppoRighe>
          <Riga titolo="Cerca ovunque" sottotitolo="Task, note, persone, documenti, eventi…" icona={Search} onPress={() => router.push('/cerca')} ultima />
        </GruppoRighe>
      </View>
      <GruppoRighe>
        {moduli.map((m, i) => (
          <Riga
            key={m.id}
            titolo={m.nome}
            sottotitolo={m.descrizione}
            icona={m.icona}
            coloreIcona={m.colore}
            ultima={i === moduli.length - 1}
            destra={m.pronto ? undefined : <Badge testo="In arrivo" />}
            onPress={() =>
              m.pronto
                ? router.push(m.rotta)
                : toast({ messaggio: `${m.nome} sarà disponibile in un prossimo aggiornamento` })
            }
          />
        ))}
      </GruppoRighe>
    </Schermata>
  );
}
