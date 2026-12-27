import { MITAD, P, REJILLA, type Atlas } from '../mundo/real/atlas';
import type { DatosMotor, PaisajeMotor, ZonaFija } from './tipos';

/** Zonas por lado. Cada una mide 750 m de juego: unos 87 km de los de verdad. */
export const LADO = 16;
export const zonaEn = (x: number, z: number): number => {
  const c = (v: number) => Math.max(0, Math.min(LADO - 1, Math.floor(((v + MITAD) / (MITAD * 2)) * LADO)));
  return c(z) * LADO + c(x);
};
const SUMAS = ['caza', 'pesca', 'plantas', 'pasto', 'cereal', 'crias', 'bosque', 'suelo', 'riego'] as const;

/** Reparte el mapa real en zonas. Cada una es la mezcla de los paisajes que tiene dentro. */
export function crearZonas(atlas: Pick<Atlas, 'paisajes'>, paisajes: DatosMotor['paisajes']): ZonaFija[] {
  const paso = REJILLA / LADO, ids = Object.entries(P);
  const r: ZonaFija[] = [];
  for (let fila = 0; fila < LADO; fila++) for (let col = 0; col < LADO; col++) {
    const cuenta = new Map<number, number>();
    for (let j = 0; j < paso; j++) for (let i = 0; i < paso; i++) {
      const p = atlas.paisajes[(fila * paso + j) * REJILLA + col * paso + i];
      cuenta.set(p, (cuenta.get(p) ?? 0) + 1);
    }
    const z = { id: r.length, col, fila, x: ((col + 0.5) / LADO - 0.5) * MITAD * 2, z: ((fila + 0.5) / LADO - 0.5) * MITAD * 2, paisaje: null, tierra: 0, vecinas: [] } as unknown as ZonaFija;
    for (const s of SUMAS) z[s] = 0;
    let mas = 0;
    for (const [nombre, k] of ids) {
      const parte = (cuenta.get(k) ?? 0) / (paso * paso), q: PaisajeMotor | null = paisajes[nombre];
      if (!parte || !q) continue;
      for (const s of SUMAS) z[s] += q[s] * parte;
      if (nombre === 'lago') continue;
      z.tierra += parte;
      if (parte > mas) { mas = parte; z.paisaje = nombre; }
    }
    // El agua de un río da vida a toda la zona aunque ocupe poco.
    const rio = Math.min(1, ((cuenta.get(P.rio) ?? 0) / (paso * paso)) * 4), ribera = paisajes.rio;
    if (ribera && rio > 0) for (const s of ['pesca', 'riego', 'plantas'] as const) z[s] += (Math.max(z[s], ribera[s]) - z[s]) * rio * 0.6;
    r.push(z);
  }
  for (const z of r) {
    if (z.tierra < 0.25) continue;
    for (let f = -1; f <= 1; f++) for (let c = -1; c <= 1; c++) {
      const col = z.col + c, fila = z.fila + f;
      if ((!c && !f) || col < 0 || fila < 0 || col >= LADO || fila >= LADO) continue;
      const v = r[fila * LADO + col];
      if (v.tierra >= 0.25) z.vecinas.push(v.id);
    }
  }
  return r;
}
export const separacion = (a: ZonaFija, b: ZonaFija): number => Math.max(Math.abs(a.col - b.col), Math.abs(a.fila - b.fila));
export const habitable = (z: ZonaFija): boolean => z.paisaje !== null && z.tierra >= 0.25;
