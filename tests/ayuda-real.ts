import { cargarAtlas } from '../src/epocas/creciente-fertil/mapa/cargar';
import { epocaDe, EPOCA_INICIAL } from '../src/epocas';
import { GeneradorReal } from '../src/sim/mundo/real/generador-real';
import { montarCon } from './montaje';

export const epoca = epocaDe(EPOCA_INICIAL, 'real')!;
export const atlas = await cargarAtlas();
export const LIMITE = epoca.mundo.lado / 2 - 8;
const hechos = new Map<number, GeneradorReal>();
export function montar(semilla: number) {
  let gen = hechos.get(semilla);
  if (!gen) hechos.set(semilla, (gen = new GeneradorReal(epoca, semilla, atlas)));
  return montarCon(gen, epoca, LIMITE);
}
/** Metros hasta el agua dulce más cercana. */
export function aguaDulce(gen: GeneradorReal, x: number, z: number, max = 400): number {
  const ag = { nivel: 0, corrienteX: 0, corrienteZ: 0, salada: false };
  for (let r = 0; r < max; r += 4) for (let k = 0; k < 40; k++) {
    const px = x + Math.sin(k * 0.157) * r, pz = z + Math.cos(k * 0.157) * r;
    if (gen.agua(px, pz, ag).nivel > gen.altura(px, pz) + 0.1 && !ag.salada) return r;
  }
  return Infinity;
}
