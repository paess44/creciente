import { expect, test } from 'vitest';
import { L, cruzar } from './travesia';

test.each([1, 77])('semilla %i: de la cumbre a la marisma, nadando y trepando', (s) => {
  const r = cruzar(s, L, -L, -L, L);
  expect(r.segundos.nadar ?? 0).toBeGreaterThan(20);
  expect(r.segundos.trepar ?? 0).toBeGreaterThan(20);
}, 120000);
