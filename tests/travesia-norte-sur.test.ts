import { expect, test } from 'vitest';
import { L, cruzar } from './travesia';

test.each([1, 77, 2024])('semilla %i: de norte a sur por la montaña', (s) => {
  const r = cruzar(s, 900, -L, 300, L);
  expect(r.rodeos).toBeLessThan(12);
}, 120000);
