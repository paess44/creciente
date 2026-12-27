import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';
import { crearAzar } from '../sim/nucleo/azar';

/** Lado de la textura, en píxeles. */
const L = 256;

/** Ruido suave que casa por los bordes. `celdas` debe dividir a L. */
function manchas(azar: () => number, celdas: number): (x: number, y: number) => number {
  const v = Array.from({ length: celdas * celdas }, azar);
  const s = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const u = (x / L) * celdas, w = (y / L) * celdas, i = Math.floor(u), j = Math.floor(w), a = s(u - i), b = s(w - j);
    const q = (p: number, r: number) => v[(((r % celdas) + celdas) % celdas) * celdas + (((p % celdas) + celdas) % celdas)];
    return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
  };
}

let hecha: DataTexture | null = null;
/**
 * Alturas de detalle, todas dibujadas por código: R briznas de hierba, G tierra con piedrecitas, B manchas grandes, A hojas y vetas.
 * Una sola textura para suelo, árboles y rocas: en el móvil cada lectura cuenta.
 */
export function texturaMundo(): DataTexture {
  if (hecha) return hecha;
  const azar = crearAzar(7411), n = L * L, R = new Float32Array(n).fill(0.18), G = new Float32Array(n), A = new Float32Array(n).fill(0.1);
  const en = (x: number, y: number) => ((y % L) + L) % L * L + ((x % L) + L) % L;
  // Briznas: trazos cortos que nacen oscuros y acaban claros, en matas.
  const mata = manchas(azar, 16);
  for (let k = 0; k < 5200; k++) {
    const x = azar() * L, y = azar() * L, g = -Math.PI / 2 + (azar() - 0.5) * 1.5 + (mata(x, y) - 0.5) * 2.4, l = 7 + azar() * 13, luz = 0.45 + azar() * 0.55;
    for (let t = 0; t < l; t += 0.6) {
      const q = t / l, i = en(Math.round(x + Math.cos(g) * t), Math.round(y + Math.sin(g) * t));
      R[i] = Math.max(R[i] * 0.5, luz * (0.25 + 0.75 * q));
      if (q < 0.55) R[en(Math.round(x + Math.cos(g) * t) + 1, Math.round(y + Math.sin(g) * t))] *= 0.72;
    }
  }
  // Tierra: grano, terrones y piedras redondas con su sombra.
  const g1 = manchas(azar, 64), g2 = manchas(azar, 16), g3 = manchas(azar, 128);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) G[y * L + x] = 0.2 + 0.22 * g1(x, y) + 0.16 * g2(x, y) + 0.14 * g3(x, y);
  const bulto = (m: Float32Array, cuantos: number, r0: number, r1: number, alto: number) => {
    for (let k = 0; k < cuantos; k++) {
      const cx = azar() * L, cy = azar() * L, r = r0 + (azar() ** 2) * (r1 - r0), e = 0.7 + azar() * 0.5, h = alto * (0.7 + azar() * 0.3);
      for (let y = -Math.ceil(r) - 2; y <= r + 2; y++) for (let x = -Math.ceil(r) - 2; x <= r + 2; x++) {
        const d = Math.hypot(x, y / e) / r, i = en(Math.floor(cx + x), Math.floor(cy + y));
        if (d < 1) m[i] = Math.max(m[i] * 0.6, h * (0.55 + 0.45 * Math.sqrt(1 - d * d)));
        else if (d < 1.35) m[i] *= 0.62;
      }
    }
  };
  bulto(G, 210, 1.5, 7, 1);
  bulto(A, 1500, 5, 11, 1);
  const b1 = manchas(azar, 4), b2 = manchas(azar, 8), b3 = manchas(azar, 32);
  const px = new Uint8Array(n * 4);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x, v = [R[i], G[i], b1(x, y) * 0.5 + b2(x, y) * 0.33 + b3(x, y) * 0.17, A[i]];
    for (let k = 0; k < 4; k++) px[i * 4 + k] = Math.round(Math.min(1, Math.max(0, v[k])) * 255);
  }
  hecha = new DataTexture(px, L, L, RGBAFormat);
  hecha.wrapS = hecha.wrapT = RepeatWrapping;
  hecha.magFilter = LinearFilter;
  hecha.minFilter = LinearMipmapLinearFilter;
  hecha.generateMipmaps = true;
  hecha.needsUpdate = true;
  return hecha;
}
