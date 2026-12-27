import { hashEnteros } from '../nucleo/azar';
import type { DatosMotor } from './tipos';

const azar = (...n: [number, number, number, number]) => (hashEnteros(...n) / 4294967296) * 2 - 1;
/** Va y viene despacio, entre -1 y 1. */
function ola(semilla: number, t: number, canal: number): number {
  const i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f);
  return azar(semilla, i, canal, 5) * (1 - s) + azar(semilla, i + 1, canal, 5) * s;
}
export interface Clima { /** Este año. */ lluvia: number; /** Lo normal en esa época. */ normal: number; /** Lo normal en estas décadas. */ lento: number }

/** El tiempo que hace. Depende solo de la semilla, el año y lo al sur que se esté (de 0 a 1). */
export function climaDe(d: DatosMotor, semilla: number, anio: number, sur: number): Clima {
  const y = d.anioInicial + anio, c = d.clima;
  let k = 0;
  while (k < c.length - 2 && y >= c[k + 1][0]) k++;
  const u = Math.max(0, Math.min(1, (y - c[k][0]) / (c[k + 1][0] - c[k][0])));
  const normal = c[k][1] + (c[k + 1][1] - c[k][1]) * u;
  const mezcla = (f: (canal: number) => number) => f(1) * (1 - sur) + f(2) * sur;
  const lento = normal * (1 + 0.09 * mezcla((q) => ola(semilla, anio / 170, q)) + 0.13 * mezcla((q) => ola(semilla, anio / 28, q + 10)));
  return { normal, lento, lluvia: Math.max(0.3, lento * (1 + 0.16 * mezcla((q) => azar(semilla, anio, q + 20, 9)))) };
}
