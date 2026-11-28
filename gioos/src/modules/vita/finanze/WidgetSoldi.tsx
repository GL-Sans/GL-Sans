import { router } from 'expo-router';
import { Wallet } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { chiaveMese, riepilogoMese, statoBudget } from '@/lib/finanze';
import { formatEuro } from '@/lib/valuta';
import { CardWidget } from '@/modules/dashboard/widget/CardWidget';
import { useTema } from '@/theme/TemaProvider';

import { useBudget, useMovimenti } from './dati';

/** Entrate, uscite e saldo del mese, budget sforati. */
export function WidgetSoldi() {
  const { colori } = useTema();
  const movimenti = useMovimenti();
  const budget = useBudget();
  const mese = chiaveMese(new Date());
  const r = riepilogoMese(movimenti, mese);
  const sforati = statoBudget(budget, movimenti, mese).filter((b) => b.sforato);
  return (
    <CardWidget
      titolo="Soldi del mese"
      icona={Wallet}
      colore="#84CC16"
      azione={{ etichetta: '+ Movimento', onPress: () => router.push('/finanze/movimento') }}
    >
      <View className="flex-row">
        {[
          { e: 'Entrate', v: r.entrate, c: colori.successo },
          { e: 'Uscite', v: r.uscite, c: colori.pericolo },
          { e: 'Saldo', v: r.saldo, c: r.saldo >= 0 ? colori.successo : colori.pericolo },
        ].map((x) => (
          <View key={x.e} className="flex-1">
            <Text className="text-xs text-tenue">{x.e}</Text>
            <Text className="text-base font-bold" style={{ color: x.c }}>
              {formatEuro(x.v)}
            </Text>
          </View>
        ))}
      </View>
      {sforati.length > 0 ? (
        <Text className="mt-2 text-sm text-pericolo">
          Budget sforati:{' '}
          {sforati.map((b) => `${b.categoria} (+${formatEuro(b.speso - b.limite)})`).join(', ')}
        </Text>
      ) : null}
    </CardWidget>
  );
}
