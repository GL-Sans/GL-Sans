import { addDays, subDays } from 'date-fns';

import { aGiornoISO } from '@/lib/date';
import { uuid } from '@/lib/uuid';

import { db, sqlite } from './client';
import {
  body,
  exams,
  follettoAppointments,
  follettoClients,
  goals,
  habitLogs,
  habits,
  hirewaveItems,
  meals,
  notes,
  people,
  physicalTests,
  quizResults,
  sleep,
  studySessions,
  TABELLE,
  tasks,
  transactions,
  workouts,
} from './schema';

/**
 * Dati di esempio per lo sviluppo. Usati SOLO quando __DEV__ è true
 * (il pulsante non esiste nella build di release).
 */
export async function caricaDatiDemo(): Promise<void> {
  const oggi = new Date();
  const g = (delta: number) => aGiornoISO(addDays(oggi, delta));
  const ora = (delta: number, h: number) => {
    const d = addDays(oggi, delta);
    d.setHours(h, 0, 0, 0);
    return d.toISOString();
  };

  await db.transaction(async (tx) => {
    await tx.insert(tasks).values([
      {
        id: uuid(),
        titolo: 'Rinnovare assicurazione auto',
        area: 'personale',
        scadenza: g(-1),
        priorita: 'alta',
      },
      {
        id: uuid(),
        titolo: 'Ripassare diritto amministrativo',
        area: 'studio',
        scadenza: g(0),
        priorita: 'media',
      },
      {
        id: uuid(),
        titolo: 'Preparare report KPI',
        area: 'hirewave',
        scadenza: g(2),
        priorita: 'media',
        stato: 'in_corso',
        checklist: [
          { id: uuid(), testo: 'Raccogliere dati', fatto: true },
          { id: uuid(), testo: 'Grafici', fatto: false },
        ],
      },
    ]);

    await tx
      .insert(notes)
      .values([
        {
          id: uuid(),
          titolo: 'Idee weekend',
          corpo: '- Trekking\n- Cena con amici',
          tag: ['svago'],
          fissata: true,
        },
      ]);

    const clienteId = uuid();
    await tx
      .insert(follettoClients)
      .values([
        { id: clienteId, nome: 'Famiglia Rossi', telefono: '+39 333 1234567', citta: 'Roma' },
      ]);
    await tx
      .insert(follettoAppointments)
      .values([{ id: uuid(), clienteId, dataOra: ora(1, 18), prodotto: 'Kobold VK7' }]);

    await tx.insert(hirewaveItems).values([
      { id: uuid(), tipo: 'scadenza', titolo: 'Consegna proposta cliente', data: g(5) },
      { id: uuid(), tipo: 'kpi', titolo: 'Candidati contattati', data: g(-7), valore: 42 },
    ]);

    const examId = uuid();
    await tx.insert(exams).values([
      {
        id: examId,
        nome: 'Concorso Funzionario',
        ente: 'Regione Lazio',
        stato: 'iscritto',
        fasi: [{ id: uuid(), nome: 'Prova preselettiva', data: g(20), luogo: 'Fiera di Roma' }],
      },
    ]);
    await tx
      .insert(studySessions)
      .values([
        { id: uuid(), examId, materia: 'Diritto amministrativo', data: g(-1), durataMinuti: 90 },
      ]);
    await tx
      .insert(quizResults)
      .values([
        {
          id: uuid(),
          examId,
          materia: 'Logica',
          data: g(-2),
          corrette: 34,
          totale: 40,
          durataMinuti: 30,
        },
      ]);

    await tx.insert(workouts).values([
      {
        id: uuid(),
        data: g(-1),
        tipo: 'palestra',
        durataMinuti: 60,
        esercizi: [{ nome: 'Panca piana', serie: 4, ripetizioni: 8, pesoKg: 70 }],
        sensazione: 4,
      },
      {
        id: uuid(),
        data: g(-3),
        tipo: 'corsa',
        durataMinuti: 35,
        distanzaKm: 6.2,
        tempoSecondi: 2100,
        sensazione: 3,
      },
    ]);
    await tx
      .insert(physicalTests)
      .values([
        {
          id: uuid(),
          nome: 'Trazioni',
          data: g(-10),
          valore: 12,
          unita: 'rip',
          obiettivo: 15,
          miglioreAlto: true,
        },
      ]);
    await tx
      .insert(meals)
      .values([
        { id: uuid(), data: g(0), pasto: 'pranzo', descrizione: 'Pasta al pomodoro e insalata' },
      ]);
    await tx.insert(sleep).values([{ id: uuid(), data: g(0), ore: 7.5, qualita: 4 }]);
    await tx.insert(body).values([{ id: uuid(), data: g(0), pesoKg: 78.4 }]);

    await tx.insert(transactions).values([
      {
        id: uuid(),
        data: g(-2),
        tipo: 'entrata',
        importo: 1850,
        categoria: 'Stipendio',
        conto: 'Conto corrente',
      },
      {
        id: uuid(),
        data: g(-1),
        tipo: 'uscita',
        importo: 64.3,
        categoria: 'Spesa',
        conto: 'Carta',
      },
    ]);

    await tx.insert(people).values([
      {
        id: uuid(),
        nome: 'Marco',
        relazione: 'amico',
        telefono: '+39 340 0000000',
        frequenzaGiorni: 7,
        ultimoContatto: aGiornoISO(subDays(oggi, 12)),
      },
    ]);

    const habitId = uuid();
    await tx.insert(habits).values([{ id: habitId, nome: 'Leggere 20 minuti', area: 'personale' }]);
    await tx.insert(habitLogs).values([
      { id: uuid(), habitId, data: g(-1) },
      { id: uuid(), habitId, data: g(-2) },
    ]);

    await tx.insert(goals).values([
      {
        id: uuid(),
        titolo: 'Superare il concorso',
        area: 'studio',
        scadenza: g(90),
        perche: 'Stabilità e crescita professionale',
        milestone: [{ id: uuid(), testo: 'Finire il manuale', fatto: false }],
      },
    ]);
  });
}

/** Cancella TUTTI i dati dell'app (solo sviluppo). */
export async function azzeraDatabase(): Promise<void> {
  await sqlite.withTransactionAsync(async () => {
    for (const nome of Object.keys(TABELLE)) {
      await sqlite.runAsync(`DELETE FROM ${nome}`);
    }
  });
}
