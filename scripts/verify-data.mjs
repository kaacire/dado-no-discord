import assert from 'node:assert/strict';
import { NICHES } from '../src/data/niches.js';

assert.equal(NICHES.length, 20, 'O dado deve ter exatamente 20 nichos.');
assert.equal(new Set(NICHES).size, 20, 'Não pode haver nichos duplicados.');
assert.ok(NICHES.every((name) => typeof name === 'string' && name.trim().length > 0));
console.log('Validação concluída: 20 nichos únicos e não vazios.');
