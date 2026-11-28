import { Plus, X } from 'lucide-react-native';
import { Pressable, Text, TextInput, View } from 'react-native';

import type { Esercizio } from '@/db/schema';
import { formatNumero, parseNumero } from '@/lib/valuta';
import { useTema } from '@/theme/TemaProvider';

export type RigaEsercizio = {
  chiave: string;
  nome: string;
  serie: string;
  ripetizioni: string;
  peso: string;
};

export function inRighe(esercizi: Esercizio[]): RigaEsercizio[] {
  return esercizi.map((e, i) => ({
    chiave: `${i}-${e.nome}`,
    nome: e.nome,
    serie: String(e.serie),
    ripetizioni: String(e.ripetizioni),
    peso: e.pesoKg === undefined ? '' : formatNumero(e.pesoKg, Number.isInteger(e.pesoKg) ? 0 : 1),
  }));
}

/** Converte le righe del form in esercizi validi (ignora le righe senza nome). */
export function daRighe(righe: RigaEsercizio[]): Esercizio[] {
  return righe
    .filter((r) => r.nome.trim() !== '')
    .map((r) => {
      const peso = parseNumero(r.peso);
      return {
        nome: r.nome.trim(),
        serie: Math.max(0, Math.round(Number(r.serie) || 0)),
        ripetizioni: Math.max(0, Math.round(Number(r.ripetizioni) || 0)),
        ...(peso !== null ? { pesoKg: peso } : {}),
      };
    });
}

type Props = { righe: RigaEsercizio[]; onCambia: (r: RigaEsercizio[]) => void };

export function EditorEsercizi({ righe, onCambia }: Props) {
  const { colori } = useTema();
  const aggiorna = (chiave: string, campo: keyof RigaEsercizio, valore: string) =>
    onCambia(righe.map((r) => (r.chiave === chiave ? { ...r, [campo]: valore } : r)));
  const campo = (r: RigaEsercizio, k: 'serie' | 'ripetizioni' | 'peso', etichetta: string) => (
    <View className="flex-1">
      <Text className="mb-0.5 text-xs text-tenue">{etichetta}</Text>
      <TextInput
        value={r[k]}
        onChangeText={(v) => aggiorna(r.chiave, k, v)}
        keyboardType={k === 'peso' ? 'decimal-pad' : 'number-pad'}
        accessibilityLabel={`${etichetta} ${r.nome}`}
        className="min-h-tocco rounded-lg border border-bordo bg-superficie px-2 text-center text-base text-testo"
      />
    </View>
  );

  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-sm font-medium text-tenue">Esercizi</Text>
      <View className="gap-2">
        {righe.map((r) => (
          <View key={r.chiave} className="rounded-xl border border-bordo bg-rialzo p-2">
            <View className="flex-row items-center">
              <TextInput
                value={r.nome}
                onChangeText={(v) => aggiorna(r.chiave, 'nome', v)}
                placeholder="Esercizio (es. Squat)"
                placeholderTextColor={colori.tenue}
                className="min-h-tocco flex-1 px-1 text-base text-testo"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Rimuovi ${r.nome || 'esercizio'}`}
                onPress={() => onCambia(righe.filter((x) => x.chiave !== r.chiave))}
                className="min-h-tocco min-w-tocco items-center justify-center"
              >
                <X size={18} color={colori.tenue} />
              </Pressable>
            </View>
            <View className="flex-row gap-2">
              {campo(r, 'serie', 'Serie')}
              {campo(r, 'ripetizioni', 'Ripetizioni')}
              {campo(r, 'peso', 'Kg')}
            </View>
          </View>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          onCambia([
            ...righe,
            { chiave: `${Date.now()}`, nome: '', serie: '3', ripetizioni: '10', peso: '' },
          ])
        }
        className="mt-2 min-h-tocco flex-row items-center justify-center rounded-xl border border-dashed border-bordo"
      >
        <Plus size={18} color={colori.primario} />
        <Text className="ml-1 font-semibold text-primario">Aggiungi esercizio</Text>
      </Pressable>
    </View>
  );
}
