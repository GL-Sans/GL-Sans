import { CalendarDays } from 'lucide-react-native';

import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';

export default function SchermataCalendario() {
  return (
    <Schermata titolo="Calendario">
      <Card>
        <EmptyState
          icona={CalendarDays}
          titolo="Calendario in arrivo"
          descrizione="Qui vedrai insieme tutti i calendari del telefono (account Google e Samsung) con le scadenze dell'app, in vista mese, settimana, giorno e agenda."
        />
      </Card>
    </Schermata>
  );
}
