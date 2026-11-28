import { Stack } from 'expo-router';
import { Text } from 'react-native';

import { ListaEditabile } from '@/components/ui/ListaEditabile';
import { Schermata } from '@/components/ui/Schermata';
import { salvaImpostazione, useImpostazione } from '@/db/impostazioni';

export default function SchermataCategorie() {
  const entrate = useImpostazione('categorieEntrata');
  const uscite = useImpostazione('categorieUscita');
  const conti = useImpostazione('conti');
  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: 'Categorie e conti' }} />
      <Text className="mb-4 text-sm text-tenue">
        I movimenti già registrati mantengono la loro categoria anche se la rimuovi da qui.
      </Text>
      <ListaEditabile
        etichetta="Categorie di uscita"
        voci={uscite}
        onCambia={(v) => void salvaImpostazione('categorieUscita', v)}
        segnaposto="Nuova categoria di uscita"
      />
      <ListaEditabile
        etichetta="Categorie di entrata"
        voci={entrate}
        onCambia={(v) => void salvaImpostazione('categorieEntrata', v)}
        segnaposto="Nuova categoria di entrata"
      />
      <ListaEditabile
        etichetta="Conti"
        voci={conti}
        onCambia={(v) => void salvaImpostazione('conti', v)}
        segnaposto="Nuovo conto"
      />
    </Schermata>
  );
}
