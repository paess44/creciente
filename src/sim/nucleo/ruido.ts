import { crearAzar } from './azar';

const GX = new Float64Array(16);
const GZ = new Float64Array(16);
for (let i = 0; i < 16; i++) {
  GX[i] = Math.cos((i / 16) * Math.PI * 2);
  GZ[i] = Math.sin((i / 16) * Math.PI * 2);
}

/** Ruido de gradiente 2D con semilla. Devuelve valores aproximados en [-1, 1]. */
export class Ruido {
  private p = new Uint8Array(512);

  constructor(semilla: number) {
    const azar = crearAzar(semilla);
    const base = new Uint8Array(256);
    for (let i = 0; i < 256; i++) base[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      const t = base[i];
      base[i] = base[j];
      base[j] = t;
    }
    for (let i = 0; i < 512; i++) this.p[i] = base[i & 255];
  }

  en(x: number, z: number): number {
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const fx = x - xi;
    const fz = z - zi;
    const X = xi & 255;
    const Z = zi & 255;
    const p = this.p;
    const a = p[X] + Z;
    const b = p[X + 1] + Z;
    const g00 = p[a] & 15;
    const g01 = p[a + 1] & 15;
    const g10 = p[b] & 15;
    const g11 = p[b + 1] & 15;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const n00 = GX[g00] * fx + GZ[g00] * fz;
    const n10 = GX[g10] * (fx - 1) + GZ[g10] * fz;
    const n01 = GX[g01] * fx + GZ[g01] * (fz - 1);
    const n11 = GX[g11] * (fx - 1) + GZ[g11] * (fz - 1);
    const n0 = n00 + (n10 - n00) * u;
    const n1 = n01 + (n11 - n01) * u;
    return (n0 + (n1 - n0) * v) * 1.5;
  }

  /** Suma de octavas, aproximadamente en [-1, 1]. */
  octavas(x: number, z: number, n: number): number {
    let s = 0;
    let amp = 1;
    let tot = 0;
    for (let i = 0; i < n; i++) {
      s += this.en(x, z) * amp;
      tot += amp;
      amp *= 0.5;
      // Giro + escala: evita que las octavas se alineen con la rejilla.
      const nx = x * 1.62 - z * 1.18 + 17.3;
      z = x * 1.18 + z * 1.62 - 9.1;
      x = nx;
    }
    return s / tot;
  }

  /** Crestas afiladas en [0, 1], para sierras. */
  crestas(x: number, z: number, n: number): number {
    let s = 0;
    let amp = 1;
    let tot = 0;
    let previo = 1;
    for (let i = 0; i < n; i++) {
      let v = 1 - Math.min(1, Math.abs(this.en(x, z)) * 1.25);
      v *= v;
      s += v * amp * previo;
      tot += amp;
      previo = v;
      amp *= 0.5;
      const nx = x * 1.62 - z * 1.18 + 5.7;
      z = x * 1.18 + z * 1.62 + 31.4;
      x = nx;
    }
    return s / tot;
  }
}
