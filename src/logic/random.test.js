import test from 'node:test';
import assert from 'node:assert/strict';
import { randomIndex } from './random.js';

function fakeCrypto(values) {
  let position = 0;
  return {
    getRandomValues(array) {
      array[0] = values[position++];
      return array;
    },
  };
}

test('randomIndex cobre os 20 índices possíveis', () => {
  const crypto = fakeCrypto(Array.from({ length: 20 }, (_, index) => index));
  const outcomes = Array.from({ length: 20 }, () => randomIndex(20, crypto));
  assert.deepEqual(outcomes, Array.from({ length: 20 }, (_, index) => index));
});

test('randomIndex descarta valores fora do intervalo uniforme', () => {
  const range = 0x1_0000_0000;
  const limit = Math.floor(range / 20) * 20;
  const crypto = fakeCrypto([limit, 0]);
  assert.equal(randomIndex(20, crypto), 0);
});

test('randomIndex rejeita comprimentos inválidos', () => {
  assert.throws(() => randomIndex(0), RangeError);
  assert.throws(() => randomIndex(1.5), RangeError);
  assert.throws(() => randomIndex(0x1_0000_0001), RangeError);
});
