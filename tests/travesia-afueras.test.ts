import { test } from 'vitest';
import { cruzar } from './travesia';

test.each([[1, 'al lago alto', 3500, -3350], [77, 'al oasis', 2560, 3800], [2024, 'al mar', -4250, 1000], [5, 'a los cedros', -3000, -3400]] as const)('semilla %i: del centro %s, a pie', (s, _n, x, z) => {
  // En la sierra la cámara de cerca salta algo más que en el centro.
  // Al lago se sale por el este, sin subir a Los Cuernos.
  cruzar(s, s === 1 ? 2050 : -130, s === 1 ? -500 : 330, x, z, 2);
}, 120000);
