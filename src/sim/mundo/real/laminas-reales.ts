import { Cosido, laminasDeRios, type LaminaAgua } from '../laminas';
import { MITAD, celdaDe, type Atlas } from './atlas';
import type { MundoGenerado } from '../generador';

const T = 160, FINO = 16;
/** Hasta dónde se dibuja agua más allá del borde del mapa. */
const FUERA = 2600;

/** Ríos, mar, lagos, marismas y oasis del mapa real. */
export function laminasReales(gen: MundoGenerado & { atlas: Atlas; oasis: { x: number; z: number; radio: number; nivel: number }[] }): LaminaAgua[] {
  const salida = laminasDeRios(gen, false);
  const { cuerpo, cuerpos } = gen.atlas;
  const L = Math.ceil((MITAD + FUERA) / T);
  // Qué masas de agua toca cada cuadro; por fuera del borde sigue la de la orilla.
  const cuadros: Map<number, [number, number][]> = new Map();
  for (let j = -L; j < L; j++) for (let i = -L; i < L; i++) {
    const ids = new Set<number>();
    for (let b = 0; b <= 14; b++) for (let a = 0; a <= 14; a++) {
      const id = cuerpo[celdaDe(i * T + (a * T) / 14, j * T + (b * T) / 14)];
      if (id) ids.add(id);
    }
    for (const id of ids) {
      let l = cuadros.get(id);
      if (!l) cuadros.set(id, (l = []));
      l.push([i * T, j * T]);
    }
  }
  for (const [id, l] of cuadros) {
    const { nivel, tipo } = cuerpos[id - 1];
    // Por zonas: lo que no se ve desde donde estás no se dibuja.
    // Un valle vecino puede quedar más bajo que el lago: ahí no hay agua que dibujar.
    const moja = (x: number, z: number) => cuerpo[celdaDe(x, z)] === id;
    const zonas = new Map<string, Cosido>();
    for (const [x, z] of l) {
      const k = `${Math.floor(x / 1920)},${Math.floor(z / 1920)}`;
      let c = zonas.get(k);
      if (!c) zonas.set(k, (c = new Cosido(gen, nivel)));
      let max = -Infinity, min = Infinity, llena = true;
      for (let b = 0; b <= 5; b++) for (let a = 0; a <= 5; a++) {
        const h = gen.altura(x + a * 32, z + b * 32);
        max = Math.max(max, h);
        llena &&= moja(x + a * 32, z + b * 32);
        min = Math.min(min, h);
      }
      if (min > nivel + 1.5) continue;
      const lejos = Math.max(Math.abs(x + T / 2), Math.abs(z + T / 2)) > MITAD + 200;
      c.poner(x, z, T, llena && max < nivel - 2.4 ? 1 : lejos ? 4 : tipo === 'marisma' ? 11 : FINO, moja);
    }
    for (const c of zonas.values()) salida.push(...c.cerrar());
  }
  for (const o of gen.oasis) {
    const c = new Cosido(gen, o.nivel), R = o.radio * 1.3 + 12;
    c.poner(o.x - R, o.z - R, R * 2, Math.ceil((R * 2) / 5));
    salida.push(...c.cerrar());
  }
  return salida;
}
