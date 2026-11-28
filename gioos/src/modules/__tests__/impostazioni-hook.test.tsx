import { renderHook } from '@testing-library/react-native';

import { useImpostazione } from '@/db/impostazioni';

// Simula la riga salvata nel database: la query restituisce sempre lo stesso testo JSON.
const riga = { valore: '["cal-1","cal-2"]', deletedAt: null };
jest.mock('drizzle-orm/expo-sqlite', () => ({
  useLiveQuery: () => ({ data: [riga], updatedAt: new Date(0), error: undefined }),
}));

describe('useImpostazione', () => {
  it('restituisce lo stesso riferimento finché il valore salvato non cambia (niente ricaricamenti a catena)', async () => {
    const { result, rerender } = await renderHook(() => useImpostazione('calendariNascosti'));
    const primo = result.current;
    expect(primo).toEqual(['cal-1', 'cal-2']);
    await rerender({});
    await rerender({});
    expect(result.current).toBe(primo);
  });

  it('cambia riferimento quando cambia il valore salvato', async () => {
    const { result, rerender } = await renderHook(() => useImpostazione('calendariNascosti'));
    const primo = result.current;
    riga.valore = '["cal-3"]';
    await rerender({});
    expect(result.current).toEqual(['cal-3']);
    expect(result.current).not.toBe(primo);
  });
});
