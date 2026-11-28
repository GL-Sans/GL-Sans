import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form';
import type { z } from 'zod';

/**
 * Collega uno schema zod a react-hook-form (equivalente minimo di @hookform/resolvers,
 * per i form "piatti" dell'app).
 */
export function zodResolver<T extends FieldValues>(schema: z.ZodType<T>): Resolver<T> {
  return async (values) => {
    const esito = schema.safeParse(values);
    if (esito.success) return { values: esito.data, errors: {} };
    const errori: Record<string, { type: string; message: string }> = {};
    for (const problema of esito.error.issues) {
      const chiave = problema.path.map(String).join('.');
      if (chiave && !errori[chiave])
        errori[chiave] = { type: problema.code, message: problema.message };
    }
    return { values: {}, errors: errori as FieldErrors<T> };
  };
}
