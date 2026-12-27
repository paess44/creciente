import { cargarAtlas } from '../src/epocas/creciente-fertil/mapa/cargar';
import { motorCreciente as datos } from '../src/epocas/creciente-fertil/motor';
import { Motor } from '../src/sim/motor/motor';
import { crearZonas } from '../src/sim/motor/zonas';

export { datos };
export const zonas = crearZonas(await cargarAtlas(), datos.paisajes);
export const motor = new Motor(datos, zonas);
export function vivir(semilla: number, anios: number, m = motor) {
  const e = m.nuevo(semilla);
  for (let i = 0; i < anios; i++) m.avanzar(e);
  return e;
}
