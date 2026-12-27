import { BIOMAS, type Epoca } from '../datos/tipos';
import { limitar } from '../nucleo/mates';
import type { MundoGenerado } from './generador';

/** El mapa se dibuja en baldosas de `PX` píxeles, `BALDOSAS` por lado. */
export const BALDOSAS = 24;
export const PX = 64;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Una baldosa del mapa: color de cada bioma, relieve sombreado desde el noroeste y agua. */
export function plano(gen: MundoGenerado, epoca: Epoca, i: number, j: number): Uint8ClampedArray<ArrayBuffer> {
  const m = epoca.mundo;
  const paso = m.lado / (BALDOSAS * PX);
  const x0 = -m.lado / 2 + i * PX * paso;
  const z0 = -m.lado / 2 + j * PX * paso;
  const n = PX + 1;
  const h = new Float32Array(n * n);
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) h[b * n + a] = gen.altura(x0 + a * paso, z0 + b * paso);
  const tonos = BIOMAS.map((id) => rgb(epoca.biomas.find((q) => q.id === id)!.suelo[0]));
  const oscuro = BIOMAS.map((id) => (id === 'bosque' ? 0.78 : id === 'cedros' ? 0.82 : 1));
  const roca = rgb(m.colores.roca);
  const nieve = rgb(m.colores.nieve);
  const sal = rgb(m.colores.sal);
  const volcan = rgb(m.colores.volcan);
  const cono = m.hitos.find((q) => q.tipo === 'volcan') as { x: number; z: number; radio: number } | undefined;
  const ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
  const w = new Float32Array(BIOMAS.length);
  const out = new Uint8ClampedArray(PX * PX * 4);
  for (let b = 0; b < PX; b++) for (let a = 0; a < PX; a++) {
    const y = h[b * n + a];
    const x = x0 + a * paso;
    const z = z0 + b * paso;
    const dx = (h[b * n + a + 1] - y) / paso;
    const dz = (h[(b + 1) * n + a] - y) / paso;
    const pend = Math.hypot(dx, dz);
    const o = (b * PX + a) * 4;
    const prof = gen.agua(x, z, ag).nivel - y;
    let c = [0, 0, 0];
    if (prof > 0) {
      const k = limitar(prof / 2.5, 0, 1);
      c = [94 - 30 * k, 154 - 34 * k, 170 - 18 * k];
    } else {
      gen.biomas(x, z, y, pend, w);
      for (let q = 0; q < BIOMAS.length; q++) for (let k = 0; k < 3; k++) c[k] += tonos[q][k] * oscuro[q] * w[q];
      const mez = (d: number[], t: number) => { for (let k = 0; k < 3; k++) c[k] += (d[k] - c[k]) * t; };
      mez(roca, limitar((pend - 0.6) / 0.7, 0, 0.8));
      if (cono) mez(volcan, 0.75 * limitar(1.15 - Math.hypot(x - cono.x, z - cono.z) / cono.radio, 0, 1));
      for (const q of m.lagos) if (q.seco) mez(sal, limitar(3.4 - 3.4 * Math.hypot(x - q.x, z - q.z) / q.radio, 0, 0.95));
      mez(nieve, limitar((y - m.cotaNieve + 105 * w[9]) / 25, 0, 0.9));
      const luz = limitar(1 + (dx + dz) * 0.42, 0.62, 1.28);
      // Curvas de nivel suaves cada 25 m.
      const curva = Math.floor(y / 25) !== Math.floor(h[b * n + a + 1] / 25) || Math.floor(y / 25) !== Math.floor(h[(b + 1) * n + a] / 25) ? 0.88 : 1;
      c = c.map((v) => v * luz * curva);
    }
    out[o] = c[0];
    out[o + 1] = c[1];
    out[o + 2] = c[2];
    out[o + 3] = 255;
  }
  return out;
}
