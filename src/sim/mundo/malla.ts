import { BIOMAS, type Epoca } from '../datos/tipos';
import type { MundoGenerado } from './generador';
import { Ruido } from '../nucleo/ruido';
import { suave } from '../nucleo/mates';

/** Lado de la casilla más fina del terreno (m) y casillas por parcela. */
export const CASILLA = 4;
export const N = 32;
export const LADO_PARCELA = CASILLA * N;
/** Niveles de detalle: 0 = parcela de 128 m … 6 = raíz de 8192 m. */
export const NIVEL_RAIZ = 6;
export const ladoNivel = (nivel: number) => LADO_PARCELA * 2 ** nivel;

/**
 * Interpola una rejilla de alturas con la misma partición en triángulos que se
 * dibuja. La diagonal alterna como un tablero de ajedrez; así, al fundir un
 * nivel con el siguiente, los triángulos coinciden exactamente.
 */
export function enTriangulo(
  par: boolean, fx: number, fz: number, h00: number, h10: number, h01: number, h11: number,
): number {
  if (par) {
    // Diagonal (0,0)-(1,1)
    return fx >= fz ? h00 + (h10 - h00) * fx + (h11 - h10) * fz : h00 + (h11 - h01) * fx + (h01 - h00) * fz;
  }
  // Diagonal (1,0)-(0,1)
  return fx + fz <= 1
    ? h00 + (h10 - h00) * fx + (h01 - h00) * fz
    : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}

/** Altura exacta de lo que se ve en el nivel más fino: el personaje pisa esto. */
export class SueloVisible {
  private cache = new Map<number, number>();
  constructor(readonly gen: MundoGenerado) {}

  private vertice(ix: number, iz: number): number {
    const clave = (ix + 8192) * 32768 + (iz + 8192);
    let h = this.cache.get(clave);
    if (h === undefined) {
      if (this.cache.size > 40000) this.cache.clear();
      h = Math.fround(this.gen.altura(ix * CASILLA, iz * CASILLA));
      this.cache.set(clave, h);
    }
    return h;
  }

  en(x: number, z: number): number {
    const gx = x / CASILLA;
    const gz = z / CASILLA;
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    return enTriangulo(
      ((ix + iz) & 1) === 0, gx - ix, gz - iz,
      this.vertice(ix, iz), this.vertice(ix + 1, iz), this.vertice(ix, iz + 1), this.vertice(ix + 1, iz + 1),
    );
  }
}

export interface DatosParcela {
  /** x, z locales a la esquina de la parcela; y absoluta. Rejilla + faldones. */
  posiciones: Float32Array;
  /** Diferencia de altura hasta el nivel superior, para fundir sin saltos. */
  fundido: Float32Array;
  colores: Uint8Array;
  min: number;
  max: number;
}

const LADO = N + 1;
export const VERTICES = LADO * LADO + 8 * LADO;

let indices: Uint16Array | null = null;
/** Índices comunes a todas las parcelas, con faldones que tapan cualquier rendija. */
export function indicesParcela(): Uint16Array {
  if (indices) return indices;
  const l: number[] = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const a = z * LADO + x;
    const b = a + 1;
    const c = a + LADO;
    const d = c + 1;
    if (((x + z) & 1) === 0) l.push(a, c, d, a, d, b);
    else l.push(a, c, b, b, c, d);
  }
  const base = LADO * LADO;
  // Cuatro lados (norte, sur, oeste, este), cada uno con su fila de arriba y su fila de abajo.
  for (let s = 0; s < 4; s++) for (let i = 0; i < N; i++) {
    const a = base + s * LADO + i;
    const b = a + 1;
    const c = a + 4 * LADO;
    const d = c + 1;
    if (s === 0 || s === 3) l.push(a, b, c, b, d, c);
    else l.push(a, c, b, b, c, d);
  }
  indices = Uint16Array.from(l);
  return indices;
}

const hex = (c: string): [number, number, number] => [
  parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16),
];

export class ConstructorParcelas {
  private tonos: [number[], number[]][];
  private roca; private rocaOscura; private orilla; private nieve; private volcan; private arena; private sal;
  private hitoVolcan;
  private salares: { x: number; z: number; radio: number }[];
  private ruido: Ruido;
  private w = new Float32Array(BIOMAS.length);

  constructor(private gen: MundoGenerado, epoca: Epoca) {
    this.tonos = BIOMAS.map((id) => epoca.biomas.find((b) => b.id === id)!).map((b) => [hex(b.suelo[0]), hex(b.suelo[1])]);
    const c = epoca.mundo.colores;
    this.roca = hex(c.roca);
    this.rocaOscura = hex(c.rocaOscura);
    this.orilla = hex(c.orilla);
    this.nieve = hex(c.nieve);
    this.volcan = hex(c.volcan);
    this.arena = hex(c.arena);
    this.sal = hex(c.sal);
    this.salares = epoca.mundo.lagos.filter((l) => l.seco);
    const v = epoca.mundo.hitos.find((h) => h.tipo === 'volcan');
    this.hitoVolcan = v && 'radio' in v ? v : null;
    this.ruido = new Ruido(gen.semilla ^ 0xc0104);
  }

  construir(nivel: number, ix: number, iz: number): DatosParcela {
    const { gen } = this;
    const lado = ladoNivel(nivel);
    const paso = lado / N;
    const x0 = ix * lado;
    const z0 = iz * lado;
    const posiciones = new Float32Array(VERTICES * 3);
    const fundido = new Float32Array(VERTICES);
    const colores = new Uint8Array(VERTICES * 4);
    // Alturas con un vértice de margen, para calcular pendientes.
    const A = LADO + 2;
    const hs = new Float32Array(A * A);
    const F = gen.tamFactores;
    const fs = new Float32Array(A * A * F);
    for (let j = 0; j < A; j++) for (let i = 0; i < A; i++) {
      hs[j * A + i] = gen.altura(x0 + (i - 1) * paso, z0 + (j - 1) * paso);
      gen.guardarFactores(fs, (j * A + i) * F);
    }
    const H = (i: number, j: number) => hs[(j + 1) * A + i + 1];
    let min = Infinity;
    let max = -Infinity;
    for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) {
      const v = j * LADO + i;
      const h = H(i, j);
      if (h < min) min = h;
      if (h > max) max = h;
      posiciones[v * 3] = i * paso;
      posiciones[v * 3 + 1] = h;
      posiciones[v * 3 + 2] = j * paso;
      // Altura que tendría este punto en la parcela del nivel superior.
      const ox = i & 1;
      const oz = j & 1;
      let padre = h;
      if (ox && !oz) padre = (H(i - 1, j) + H(i + 1, j)) / 2;
      else if (!ox && oz) padre = (H(i, j - 1) + H(i, j + 1)) / 2;
      else if (ox && oz) {
        padre = ((((i - 1) >> 1) + ((j - 1) >> 1)) & 1) === 0
          ? (H(i - 1, j - 1) + H(i + 1, j + 1)) / 2
          : (H(i + 1, j - 1) + H(i - 1, j + 1)) / 2;
      }
      fundido[v] = padre - h;
      const p = Math.hypot(H(i + 1, j) - H(i - 1, j), H(i, j + 1) - H(i, j - 1)) / (2 * paso);
      gen.cargarFactores(x0 + i * paso, z0 + j * paso, fs, ((j + 1) * A + i + 1) * F);
      this.color(x0 + i * paso, z0 + j * paso, h, p, colores, v * 4);
    }
    const hondo = paso * 1.5 + 2;
    const base = LADO * LADO;
    for (let q = 0; q < 2; q++) for (let s = 0; s < 4; s++) for (let i = 0; i < LADO; i++) {
      const o = s === 0 ? i : s === 1 ? N * LADO + i : s === 2 ? i * LADO : i * LADO + N;
      const v = base + (q * 4 + s) * LADO + i;
      posiciones[v * 3] = posiciones[o * 3];
      posiciones[v * 3 + 1] = posiciones[o * 3 + 1] - hondo * q;
      posiciones[v * 3 + 2] = posiciones[o * 3 + 2];
      fundido[v] = fundido[o];
      for (let k = 0; k < 3; k++) colores[v * 4 + k] = colores[o * 4 + k];
    }
    return { posiciones, fundido, colores, min: min - hondo, max };
  }

  private color(x: number, z: number, h: number, pend: number, out: Uint8Array, o: number): void {
    const { gen, ruido } = this;
    const w = gen.biomas(x, z, h, pend, this.w);
    const m = 0.5 + 0.5 * ruido.octavas(x / 60, z / 60, 2);
    let r = 0;
    let g = 0;
    let b = 0;
    for (let k = 0; k < this.tonos.length; k++) {
      if (!w[k]) continue;
      const [a, c] = this.tonos[k];
      r += w[k] * (a[0] + (c[0] - a[0]) * m);
      g += w[k] * (a[1] + (c[1] - a[1]) * m);
      b += w[k] * (a[2] + (c[2] - a[2]) * m);
    }
    const hacia = (c: number[], t: number) => {
      r += (c[0] - r) * t;
      g += (c[1] - g) * t;
      b += (c[2] - b) * t;
    };
    if (this.hitoVolcan) {
      const v = this.hitoVolcan;
      hacia(this.volcan, 0.8 * (1 - suave(0.35, 0.95, Math.hypot(x - v.x, z - v.z) / v.radio + (m - 0.5) * 0.4)));
    }
    const deVolcan = r < 125;
    const kr = suave(0.55, 0.95, pend + (m - 0.5) * 0.25);
    if (kr > 0) hacia(deVolcan ? this.rocaOscura : this.roca, kr * (deVolcan ? 0.45 : 0.92));
    hacia(this.rocaOscura, kr * 0.35 * suave(120, 260, h));
    for (const q of this.salares) {
      const d = Math.hypot(x - q.x, z - q.z) / q.radio;
      if (d < 1.2) hacia(this.sal, 1 - suave(0.72, 1.02, d + (m - 0.5) * 0.2));
    }
    // En la meseta fría la nieve se queda mucho más abajo, a manchas.
    const cota = gen.def.cotaNieve - 105 * w[9];
    const nieve = suave(-25, 35, h - cota + (m - 0.5) * 90) * (1 - suave(0.95, 1.5, pend));
    hacia(this.nieve, nieve);
    const nivelAgua = gen.nivelCargado(), sal = gen.salCargada?.() ?? 0;
    const seco = h - nivelAgua;
    if (nivelAgua > 0 || seco < (w[7] > 0.3 ? 3.5 : 1.5)) hacia(w[6] + w[7] > 0.3 && nivelAgua < 20 ? this.arena : this.orilla, 0.75 * (gen.laminas ? 1 - 0.8 * w[3] : 1) * (1 - suave(0.25, w[7] > 0.3 && nivelAgua === 0 ? 3.4 : 1.3, seco)));
    if (sal > 0) hacia(this.sal, sal * (0.75 + 0.25 * m));
    const v = 0.98 + 0.04 * ((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1);
    out[o] = Math.max(0, Math.min(255, r * v));
    out[o + 1] = Math.max(0, Math.min(255, g * v));
    out[o + 2] = Math.max(0, Math.min(255, b * v));
    out[o + 3] = 255;
  }
}
