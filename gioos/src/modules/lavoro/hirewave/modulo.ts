import { Briefcase } from 'lucide-react-native';

import { INFO_AREE } from '@/lib/aree';

import type { DefinizioneModulo } from '../../tipi';

export const moduloHirewave: DefinizioneModulo = {
  id: 'hirewave',
  nome: 'HireWave',
  descrizione: 'To-do, scadenze, contatti e KPI',
  icona: Briefcase,
  colore: INFO_AREE.hirewave.colore,
  area: 'hirewave',
  sezione: 'schede',
  rotta: '/hirewave',
  pronto: false,
};
