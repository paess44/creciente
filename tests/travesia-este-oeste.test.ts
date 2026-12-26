import { expect, test } from 'vitest';
import { L, cruzar } from './travesia';

test.each([1, 77, 2024])('semilla %i: de oeste a este, a pie', (s) => {
  const r = cruzar(s, -L, 200, L, 200);
  expect(r.rodeos).toBeLessThan(12);
}, 120000);
