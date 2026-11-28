import { Fragment } from 'react';
import { Linking, Text, View } from 'react-native';

import { parseMarkdown, type Inline } from '@/lib/markdown';

import { SpuntaVoce } from './EditorChecklist';

function Linea({ nodi }: { nodi: Inline[] }) {
  return (
    <>
      {nodi.map((n, i) => {
        switch (n.tipo) {
          case 'grassetto':
            return (
              <Text key={i} className="font-bold">
                {n.testo}
              </Text>
            );
          case 'corsivo':
            return (
              <Text key={i} className="italic">
                {n.testo}
              </Text>
            );
          case 'barrato':
            return (
              <Text key={i} className="line-through">
                {n.testo}
              </Text>
            );
          case 'codice':
            return (
              <Text key={i} className="rounded bg-rialzo font-mono text-sm">{` ${n.testo} `}</Text>
            );
          case 'link':
            return (
              <Text
                key={i}
                className="text-primario underline"
                onPress={() => void Linking.openURL(n.url)}
              >
                {n.testo}
              </Text>
            );
          default:
            return <Fragment key={i}>{n.testo}</Fragment>;
        }
      })}
    </>
  );
}

type Props = {
  sorgente: string;
  /** Se presente, le voci di checklist sono spuntabili (riceve la riga sorgente). */
  onSpunta?: (riga: number) => void;
};

/** Anteprima markdown con lo stile dell'app. */
export function Markdown({ sorgente, onSpunta }: Props) {
  const blocchi = parseMarkdown(sorgente);
  return (
    <View className="gap-3">
      {blocchi.map((b, i) => {
        switch (b.tipo) {
          case 'titolo':
            return (
              <Text
                key={i}
                className={`font-bold text-testo ${b.livello === 1 ? 'text-2xl' : b.livello === 2 ? 'text-xl' : 'text-lg'}`}
              >
                <Linea nodi={b.contenuto} />
              </Text>
            );
          case 'paragrafo':
            return (
              <Text key={i} className="text-base leading-6 text-testo">
                <Linea nodi={b.contenuto} />
              </Text>
            );
          case 'citazione':
            return (
              <View key={i} className="border-l-4 border-primario pl-3">
                <Text className="text-base italic leading-6 text-tenue">
                  <Linea nodi={b.contenuto} />
                </Text>
              </View>
            );
          case 'codice':
            return (
              <View key={i} className="rounded-lg bg-rialzo p-3">
                <Text className="font-mono text-sm text-testo">{b.testo}</Text>
              </View>
            );
          case 'linea':
            return <View key={i} className="my-1 h-px bg-bordo" />;
          case 'elenco':
            return (
              <View key={i} className="gap-1">
                {b.voci.map((v, j) => (
                  <View key={j} className="flex-row items-start">
                    {v.spunta !== null ? (
                      <View className="-ml-3 -mt-3">
                        <SpuntaVoce
                          fatto={v.spunta}
                          etichetta="Voce della checklist"
                          onPress={() => onSpunta?.(v.riga)}
                        />
                      </View>
                    ) : (
                      <Text className="w-6 text-base leading-6 text-tenue">
                        {b.numerato ? `${j + 1}.` : '•'}
                      </Text>
                    )}
                    <Text
                      className={`flex-1 text-base leading-6 ${v.spunta ? 'text-tenue line-through' : 'text-testo'}`}
                    >
                      <Linea nodi={v.contenuto} />
                    </Text>
                  </View>
                ))}
              </View>
            );
        }
      })}
    </View>
  );
}
