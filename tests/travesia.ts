import { expect } from 'vitest';
import { Camara } from '../src/camara/camara';
import { SIN_ORDENES } from '../src/sim/personaje/personaje';
import { epoca, montar } from './ayuda';

/**
 * Un jugador automático cruza el mundo hacia un punto. Empuja el joystick
 * hacia la meta y, si se atasca, rodea como haría una persona.
 */
export function cruzar(semilla: number, ax: number, az: number, bx: number, bz: number, salto = 0.9) {
  const m = montar(semilla);
  const p = m.nacer(ax, az);
  const cam = new Camara();
  const ajustes = { sensibilidad: 1, invertirY: false, seguir: true };
  cam.colocar(p.e.x, p.e.y, p.e.z);
  const modos: Record<string, number> = {};
  let rodeo = 0, lado = 1, rodeos = 0, pasos = 0, saltoCam = 0;
  let marca = { t: 0, d: Infinity };
  const DT = 1 / 60;
  const fin = 60 * 60 * 45;
  while (pasos < fin) {
    const dx = bx - p.e.x, dz = bz - p.e.z, d = Math.hypot(dx, dz);
    if (d < 6) break;
    if (pasos % 20 === 0) m.cargar(p.e.x, p.e.z);
    if (pasos - marca.t > 240) {
      if (marca.d - d < 1 && rodeo <= 0) { rodeo = 200 + rodeos * 6; lado = -lado; rodeos++; }
      marca = { t: pasos, d };
    }
    let a = Math.atan2(dx, dz);
    if (rodeo > 0) { a += lado * 1.35; rodeo--; }
    p.paso({ ...SIN_ORDENES, x: Math.sin(a), z: Math.cos(a), fuerza: 1 }, DT);
    const g = m.solido.apoyo(p.e.x, p.e.z, p.e.y);
    if (!(p.e.y >= g - 0.02) || p.e.y > g + 60) throw new Error(`mal apoyado en ${p.e.x},${p.e.z}: y=${p.e.y} suelo=${g} ${p.e.modo}`);
    if (pasos % 2 === 0) {
      const oy = cam.oy, ox = cam.ox, oz = cam.oz;
      cam.actualizar(DT * 2, m.solido, p.e.x, p.e.y, p.e.z, { rumbo: p.e.rumbo, velocidad: Math.hypot(p.e.vx, p.e.vz), alturaOjos: 1.5, pendiente: p.pendiente }, ajustes);
      if (cam.oy < m.suelo.en(cam.ox, cam.oz)) throw new Error(`cámara bajo tierra en ${cam.ox},${cam.oz}`);
      if (pasos > 10) saltoCam = Math.max(saltoCam, Math.hypot(cam.ox - ox, cam.oy - oy, cam.oz - oz));
    }
    modos[p.e.modo] = (modos[p.e.modo] ?? 0) + DT;
    pasos++;
  }
  const llego = Math.hypot(bx - p.e.x, bz - p.e.z) < 6;
  const r = { semilla, llego, minutos: +(pasos / 3600).toFixed(1), rodeos, saltoCam: +saltoCam.toFixed(2), donde: [p.e.x | 0, p.e.y | 0, p.e.z | 0], segundos: Object.fromEntries(Object.entries(modos).map(([k, v]) => [k, Math.round(v)])) };
  console.log(JSON.stringify(r));
  // Peor desplazamiento de cámara en un fotograma a 30 fps: sin saltos bruscos.
  expect(r.saltoCam).toBeLessThan(salto);
  expect(r.llego, JSON.stringify(r)).toBe(true);
  return r;
}
/** Borde de los 4 km del centro. */
export const L = epoca.mundo.nucleo - 12;
