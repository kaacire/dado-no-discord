/**
 * Retorna um índice uniforme entre 0 e length - 1.
 * Usa rejection sampling para evitar o pequeno viés de `uint32 % length`.
 */
export function randomIndex(length, cryptoProvider = globalThis.crypto) {
  if (!Number.isInteger(length) || length < 1 || length > 0x1_0000_0000) {
    throw new RangeError('length precisa ser um inteiro entre 1 e 2^32.');
  }

  if (!cryptoProvider?.getRandomValues) {
    return Math.floor(Math.random() * length);
  }

  const range = 0x1_0000_0000;
  const limit = Math.floor(range / length) * length;
  const value = new Uint32Array(1);

  do {
    cryptoProvider.getRandomValues(value);
  } while (value[0] >= limit);

  return value[0] % length;
}
