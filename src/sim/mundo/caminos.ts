import type { MundoGenerado } from './generador';

/** Cuadrícula para viajes largos: lo bastante fina para vadear y rodear lagos, lo bastante gruesa para el móvil. */
const L = 64;

/** Busca por dónde ir andando de un sitio a otro lejano. Cada cuadro se mira una sola vez. */
export class Caminos {
  private n: number;
  private alto: Float32Array;
  private hondo: Float32Array;
  private ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };

  constructor(private gen: MundoGenerado) {
    this.n = Math.floor(gen.def.lado / L);
    this.alto = new Float32Array(this.n * this.n).fill(NaN);
    this.hondo = new Float32Array(this.n * this.n);
  }
  private x(i: number): number { return ((i % this.n) + 0.5 - this.n / 2) * L; }
  private z(i: number): number { return (Math.floor(i / this.n) + 0.5 - this.n / 2) * L; }
  private cuadro(x: number, z: number): number {
    const c = (v: number) => Math.min(this.n - 2, Math.max(1, Math.floor(v / L + this.n / 2)));
    return c(z) * this.n + c(x);
  }
  private mirar(i: number): number {
    if (Number.isNaN(this.alto[i])) {
      const x = this.x(i), z = this.z(i);
      this.alto[i] = this.gen.altura(x, z);
      this.hondo[i] = this.gen.agua(x, z, this.ag).nivel - this.alto[i];
    }
    return this.alto[i];
  }
  private pasa(i: number): boolean {
    this.mirar(i);
    return this.hondo[i] < 2.6;
  }
  /** Lo que cuesta pasar de un cuadro al vecino; infinito si no se puede. */
  private paso(a: number, b: number, d: number): number {
    const p = Math.abs(this.mirar(b) - this.alto[a]) / d;
    if (this.hondo[b] > 2.6 || p > 1.15) return Infinity;
    return d * (1 + p * p * 7 + (this.hondo[b] > 0.4 ? 2.5 : 0));
  }

  buscar(ax: number, az: number, bx: number, bz: number): [number, number][] | null {
    const { n } = this;
    const a = this.cuadro(ax, az);
    this.mirar(a);
    let b = this.cuadro(bx, bz);
    // Si se señala agua honda, vale la orilla.
    if (!this.pasa(b)) {
      let mejor = -1, d0 = Infinity;
      for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
        const q = this.cuadro(bx + i * L, bz + j * L), d = Math.hypot(this.x(q) - bx, this.z(q) - bz);
        if (d < d0 && this.pasa(q)) { d0 = d; mejor = q; }
      }
      if (mejor < 0) return null;
      b = mejor;
      bx = this.x(b);
      bz = this.z(b);
    }
    const coste = new Map<number, number>([[a, 0]]);
    const de = new Map<number, number>();
    const cerrado = new Set<number>();
    const falta = (i: number) => Math.hypot(this.x(i) - bx, this.z(i) - bz) * 1.25;
    // Montículo pequeño: [nota, cuadro].
    const m: [number, number][] = [[falta(a), a]];
    const mete = (q: [number, number]) => {
      m.push(q);
      for (let i = m.length - 1; i > 0;) { const p = (i - 1) >> 1; if (m[p][0] <= m[i][0]) break; [m[p], m[i]] = [m[i], m[p]]; i = p; }
    };
    const saca = (): [number, number] => {
      const r = m[0], u = m.pop()!;
      if (m.length) {
        m[0] = u;
        for (let i = 0; ;) {
          let k = i;
          for (const h of [i * 2 + 1, i * 2 + 2]) if (h < m.length && m[h][0] < m[k][0]) k = h;
          if (k === i) break;
          [m[k], m[i]] = [m[i], m[k]];
          i = k;
        }
      }
      return r;
    };
    while (m.length) {
      const [, i] = saca();
      if (i === b) break;
      if (cerrado.has(i)) continue;
      cerrado.add(i);
      const cx = i % n, cz = Math.floor(i / n);
      if (cx < 1 || cz < 1 || cx > n - 2 || cz > n - 2) continue;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const j = i + dz * n + dx;
        if (j === i || cerrado.has(j)) continue;
        const c = coste.get(i)! + this.paso(i, j, L * Math.hypot(dx, dz));
        if (!(c < (coste.get(j) ?? Infinity))) continue;
        coste.set(j, c);
        de.set(j, i);
        mete([c + falta(j), j]);
      }
    }
    if (a !== b && !de.has(b)) return null;
    const r: [number, number][] = [[bx, bz]];
    for (let i = de.get(b); i !== undefined && i !== a; i = de.get(i)) r.push([this.x(i), this.z(i)]);
    r.push([ax, az]);
    r.reverse();
    // Un camino hecho por personas no va a escuadra.
    for (let v = 0; v < 2; v++) for (let i = 1; i < r.length - 1; i++) {
      const x = (r[i - 1][0] + 2 * r[i][0] + r[i + 1][0]) / 4, z = (r[i - 1][1] + 2 * r[i][1] + r[i + 1][1]) / 4;
      if (this.gen.agua(x, z, this.ag).nivel - this.gen.altura(x, z) < 1) r[i] = [Math.round(x), Math.round(z)];
    }
    return r;
  }
}
export const largo = (r: [number, number][]) => r.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0), 0);
