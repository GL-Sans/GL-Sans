// Nei test il database è un SQLite reale in memoria (node:sqlite) al posto di expo-sqlite.
jest.mock('@/db/client', () => jest.requireActual('./src/test/clientTest'));

// Generatore casuale crittografico: nei test uso quello di Node.
jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  return {
    randomUUID: () => nodeCrypto.randomUUID(),
    getRandomBytes: (n: number) => new Uint8Array(nodeCrypto.randomBytes(n)),
    getRandomValues: <T extends Uint8Array>(a: T) => nodeCrypto.getRandomValues(a),
  };
});
