import type { Area } from '@/db/schema';

export type InfoArea = { id: Area; nome: string; colore: string };

export const INFO_AREE: Record<Area, InfoArea> = {
  folletto: { id: 'folletto', nome: 'Folletto', colore: '#F59E0B' },
  hirewave: { id: 'hirewave', nome: 'HireWave', colore: '#0EA5E9' },
  studio: { id: 'studio', nome: 'Studio', colore: '#8B5CF6' },
  salute: { id: 'salute', nome: 'Salute', colore: '#10B981' },
  personale: { id: 'personale', nome: 'Personale', colore: '#EC4899' },
};

export const ELENCO_AREE: InfoArea[] = Object.values(INFO_AREE);
