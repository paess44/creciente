import type { MundoGenerado } from './generador';

/** Trozo de superficie de agua listo para dibujar. */
export interface LaminaAgua {
  posiciones: Float32Array;
  /** Por vértice: profundidad (m), corriente x, corriente z. */
  datos: Float32Array;
  indices: Uint16Array;
}

const TRAMOS = 48;
/** Más juntas hacia las orillas: ahí el fondo se curva y la línea del agua tiene que caer en su sitio. */
const A_LO_ANCHO = [-1, -0.94, -0.88, -0.82, -0.74, -0.5, 0, 0.5, 0.74, 0.82, 0.88, 0.94, 1];

/** Cintas de los ríos: siguen el cauce y su desnivel. */
export function laminasDeRios(gen: MundoGenerado, hastaElMar = true): LaminaAgua[] {
  const salida: LaminaAgua[] = [];
  const ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
  for (const r of gen.rios) {
    // En la marisma el agua ya está a cota 0 y la cubre la lámina plana.
    let fin = r.x.length - 1;
    if (hastaElMar) while (fin > 0 && r.nivel[fin - 1] < 0.06) fin--;
    for (let i0 = 0; i0 < fin; i0 += TRAMOS) {
      const i1 = Math.min(fin, i0 + TRAMOS);
      const n = i1 - i0 + 1;
      const W = A_LO_ANCHO.length;
      const posiciones = new Float32Array(n * W * 3);
      const datos = new Float32Array(n * W * 3);
      const indices: number[] = [];
      for (let k = 0; k < n; k++) {
        const i = i0 + k;
        const a = Math.max(0, i - 1);
        const b = Math.min(r.x.length - 1, i + 1);
        const l = Math.hypot(r.x[b] - r.x[a], r.z[b] - r.z[a]);
        const dx = (r.x[b] - r.x[a]) / l;
        const dz = (r.z[b] - r.z[a]) / l;
        for (let j = 0; j < W; j++) {
          const d = A_LO_ANCHO[j] * (r.ancho[i] + 2.6);
          const x = r.x[i] - dz * d;
          const z = r.z[i] + dx * d;
          const v = (k * W + j) * 3;
          posiciones[v] = x;
          let y = r.nivel[i];
          // En una curva cerrada de un rápido, la orilla de dentro ya es la del agua de más abajo.
          if (!hastaElMar) { const n = gen.agua(x, z, ag).nivel; if (n > y - 12 && n < y) y = n; }
          posiciones[v + 1] = y;
          posiciones[v + 2] = z;
          datos[v] = y - gen.altura(x, z);
          const vel = 0.6 + Math.min(1.4, ((r.nivel[a] - r.nivel[b]) / l) * 25);
          datos[v + 1] = dx * vel;
          datos[v + 2] = dz * vel;
          if (k < n - 1 && j < W - 1) {
            const o = k * W + j;
            indices.push(o, o + 1, o + W, o + 1, o + W + 1, o + W);
          }
        }
      }
      salida.push({ posiciones, datos, indices: Uint16Array.from(indices) });
    }
  }
  return salida;
}

const PASO = 10;
const LADO = 16;
const T = PASO * LADO;

/** Junta cuadrados de agua plana en pocas láminas: cada una es un dibujado. */
export class Cosido {
  readonly laminas: LaminaAgua[] = [];
  private p: number[] = [];
  private d: number[] = [];
  private i: number[] = [];
  constructor(private gen: MundoGenerado, private nivel: number) {}
  /** Un cuadrado de `lado` metros con `n` casillas por lado. `moja`: dónde hay de esta agua; sin ella, en todo lo que quede por debajo. */
  poner(x0: number, z0: number, lado: number, n: number, moja?: (x: number, z: number) => boolean): void {
    const W = n + 1, base = this.p.length / 3, q = lado / n;
    if (base + W * W > 60000) this.cerrar();
    const o = this.p.length / 3;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = x0 + i * q, z = z0 + j * q;
      this.p.push(x, this.nivel, z);
      this.d.push(this.nivel - this.gen.altura(x, z), 0.12, 0.08);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = o + j * W + i;
      if (Math.max(this.d[a * 3], this.d[(a + 1) * 3], this.d[(a + W) * 3], this.d[(a + W + 1) * 3]) < -1.2) continue;
      if (moja) {
        const x = x0 + i * q, z = z0 + j * q;
        if (!moja(x, z) || !moja(x + q, z) || !moja(x, z + q) || !moja(x + q, z + q)) continue;
      }
      this.i.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
  }
  cerrar(): LaminaAgua[] {
    if (this.i.length) this.laminas.push({ posiciones: Float32Array.from(this.p), datos: Float32Array.from(this.d), indices: Uint16Array.from(this.i) });
    this.p = []; this.d = []; this.i = [];
    return this.laminas;
  }
}

/** El mar y los lagos: casillas finas en la orilla y grandes donde ya es hondo. `cubre`: cuadros de marisma que ya quedan bajo el mar. */
export function laminasDeMar(gen: MundoGenerado, cubre: Set<string>): LaminaAgua[] {
  const salida: LaminaAgua[] = [];
  const G = T * 4;
  const x1 = -gen.def.mar + 700;
  for (let z0 = -14 * G; z0 < 14 * G; z0 += G * 4) {
    const c = new Cosido(gen, 0);
    for (let z = z0; z < z0 + G * 4; z += G) for (let x = -28 * G; x < x1; x += G) {
      const lejos = x < -11000 || Math.abs(z) > 8192;
      if (lejos || -x > gen.def.mar + 2000) { c.poner(x, z, G, 1); continue; }
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const a = x + i * T, b = z + j * T;
        let min = Infinity, max = -Infinity;
        for (let u = 0; u <= 4; u++) for (let v = 0; v <= 4; v++) {
          const h = gen.altura(a + u * 40, b + v * 40);
          min = Math.min(min, h);
          max = Math.max(max, h);
        }
        if (min > 1.2) continue;
        cubre.add(`${Math.round(a / T)},${Math.round(b / T)}`);
        c.poner(a, b, T, max < -2.6 ? 1 : LADO);
      }
    }
    salida.push(...c.cerrar());
  }
  for (const l of gen.def.lagos) {
    if (l.seco) continue;
    const c = new Cosido(gen, l.nivel), R = l.radio * 1.25, fina = l.radio < 200;
    for (let x = l.x - R; x < l.x + R; x += T) for (let z = l.z - R; z < l.z + R; z += T) c.poner(x, z, T, fina ? 32 : LADO);
    salida.push(...c.cerrar());
  }
  return salida;
}

/** Láminas planas a cota 0: la marisma y el tramo final del río. */
export function laminasDeMarisma(gen: MundoGenerado, cubiertas: Set<string>): LaminaAgua[] {
  const m = gen.def.marisma;
  const zonas = new Set<string>();
  const R = m.radio * 1.35;
  for (let x = m.x - R; x <= m.x + R; x += T) for (let z = m.z - R; z <= m.z + R; z += T) {
    zonas.add(`${Math.floor(x / T)},${Math.floor(z / T)}`);
  }
  for (const r of gen.rios) for (let i = 0; i < r.x.length; i++) {
    if (r.nivel[i] >= 0.06 || Math.max(Math.abs(r.x[i]), Math.abs(r.z[i])) > 5200) continue;
    for (const [dx, dz] of [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]]) {
      zonas.add(`${Math.floor((r.x[i] + dx) / T)},${Math.floor((r.z[i] + dz) / T)}`);
    }
  }
  const salida: LaminaAgua[] = [];
  const W = LADO + 1;
  for (const zona of zonas) {
    if (cubiertas.has(zona)) continue;
    const [tx, tz] = zona.split(',').map(Number);
    const posiciones = new Float32Array(W * W * 3);
    const datos = new Float32Array(W * W * 3);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const v = (j * W + i) * 3;
      const x = tx * T + i * PASO;
      const z = tz * T + j * PASO;
      posiciones[v] = x;
      posiciones[v + 2] = z;
      datos[v] = -gen.altura(x, z);
      datos[v + 1] = 0.12;
      datos[v + 2] = 0.08;
    }
    const indices: number[] = [];
    for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) {
      const a = j * W + i;
      const hondo = Math.max(datos[a * 3], datos[(a + 1) * 3], datos[(a + W) * 3], datos[(a + W + 1) * 3]);
      if (hondo < -1.2) continue;
      indices.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
    if (indices.length) salida.push({ posiciones, datos, indices: Uint16Array.from(indices) });
  }
  return salida;
}
