import test from 'node:test';
import assert from 'node:assert/strict';
import { letra, sortear, lerSalvo } from '../app/regras.js';

test('faixas B I N G O', () => {
  const faixas = { B: [1, 15], I: [16, 30], N: [31, 45], G: [46, 60], O: [61, 75] };
  for (const [l, [de, ate]] of Object.entries(faixas))
    for (let n = de; n <= ate; n++) assert.equal(letra(n), l, `${n}`);
});
test('uma partida sorteia as 75 sem repetir e depois acaba', () => {
  const s = [];
  for (let n; (n = sortear(s)); ) s.push(n);
  assert.deepEqual([...s].sort((a, b) => a - b), Array.from({ length: 75 }, (_, i) => i + 1));
  assert.equal(sortear(s), null);
});
test('primeira bola é equilibrada', () => {
  const c = Array(76).fill(0);
  for (let i = 0; i < 75000; i++) c[sortear([])]++;
  assert.equal(c[0], 0);
  // média 1000, desvio ~31: 6 desvios de folga
  assert.ok(c.slice(1).every((x) => x > 810 && x < 1190), String(c));
});
test('jogo salvo inválido é descartado', () => {
  assert.deepEqual(lerSalvo('[3,75]'), [3, 75]);
  for (const ruim of [null, '', '{', '{}', '[0]', '[76]', '[3,3]', '["3"]', '[1.5]']) assert.deepEqual(lerSalvo(ruim), []);
});
