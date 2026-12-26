import type { RioDef } from '../datos/tipos';
import { Ruido } from '../nucleo/ruido';
import { crearAzar } from '../nucleo/azar';
import { limitar, mezclar } from '../nucleo/mates';

export interface CercaDeRio {
  /** Distancia al eje, nivel del agua y semianchura en el punto más próximo. */
  d: number;
  nivel: number;
  ancho: number;
  /** Dirección de la corriente (unitaria) y pendiente del tramo. */
  dx: number;
  dz: number;
  caida: number;
}

const CELDA = 64;

/** Un río como polilínea fina, con búsqueda espacial del punto más cercano. */
export class Rio {
  readonly x: Float64Array;
  readonly z: Float64Array;
  readonly nivel: Float64Array;
  readonly ancho: Float64Array;
  private cubos = new Map<number, Int32Array>();

  constructor(puntos: [number, number, number, number][], ruido: Ruido, meandro: number) {
    const xs: number[] = [];
    const zs: number[] = [];
    const ns: number[] = [];
    const as: number[] = [];
    for (let i = 0; i < puntos.length - 1; i++) {
      const p0 = puntos[Math.max(0, i - 1)];
      const p1 = puntos[i];
      const p2 = puntos[i + 1];
      const p3 = puntos[Math.min(puntos.length - 1, i + 2)];
      const largo = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const n = Math.max(2, Math.round(largo / 14));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const cr = (a: number, b: number, c: number, d: number) =>
          0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
        let x = cr(p0[0], p1[0], p2[0], p3[0]);
        let z = cr(p0[1], p1[1], p2[1], p3[1]);
        // Meandros: se anulan en los extremos para no romper las confluencias.
        const total = (i + t) / (puntos.length - 1);
        const amort = Math.min(1, total * 8, (1 - total) * 8) * meandro;
        x += ruido.octavas(x / 260 + 7, z / 260, 2) * amort;
        z += ruido.octavas(x / 260 - 31, z / 260 + 11, 2) * amort;
        xs.push(x);
        zs.push(z);
        ns.push(mezclar(p1[2], p2[2], t));
        as.push(mezclar(p1[3], p2[3], t));
      }
    }
    const fin = puntos[puntos.length - 1];
    xs.push(fin[0]);
    zs.push(fin[1]);
    ns.push(fin[2]);
    as.push(fin[3]);
    this.x = Float64Array.from(xs);
    this.z = Float64Array.from(zs);
    this.nivel = Float64Array.from(ns);
    this.ancho = Float64Array.from(as);
  }

  /** Tramos que podrían ser el más cercano desde algún punto de la celda. */
  private tramosDe(cx: number, cz: number): Int32Array {
    const clave = (cx + 4096) * 16384 + (cz + 4096);
    let lista = this.cubos.get(clave);
    if (lista) return lista;
    const mx = (cx + 0.5) * CELDA;
    const mz = (cz + 0.5) * CELDA;
    const n = this.x.length - 1;
    const ds = new Float64Array(n);
    let min = Infinity;
    for (let i = 0; i < n; i++) {
      ds[i] = this.distanciaTramo(i, mx, mz);
      if (ds[i] < min) min = ds[i];
    }
    const margen = min + CELDA * Math.SQRT2 + 1;
    const l: number[] = [];
    for (let i = 0; i < n; i++) if (ds[i] <= margen) l.push(i);
    lista = Int32Array.from(l);
    this.cubos.set(clave, lista);
    return lista;
  }

  private distanciaTramo(i: number, x: number, z: number): number {
    const ax = this.x[i];
    const az = this.z[i];
    const bx = this.x[i + 1] - ax;
    const bz = this.z[i + 1] - az;
    const t = limitar(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
    return Math.hypot(x - ax - bx * t, z - az - bz * t);
  }

  cerca(x: number, z: number, salida: CercaDeRio): CercaDeRio {
    const tramos = this.tramosDe(Math.floor(x / CELDA), Math.floor(z / CELDA));
    let mejor = Infinity;
    let mi = 0;
    let mt = 0;
    for (let k = 0; k < tramos.length; k++) {
      const i = tramos[k];
      const ax = this.x[i];
      const az = this.z[i];
      const bx = this.x[i + 1] - ax;
      const bz = this.z[i + 1] - az;
      let t = ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x - ax - bx * t;
      const ez = z - az - bz * t;
      const d2 = ex * ex + ez * ez;
      if (d2 < mejor) {
        mejor = d2;
        mi = i;
        mt = t;
      }
    }
    const bx = this.x[mi + 1] - this.x[mi];
    const bz = this.z[mi + 1] - this.z[mi];
    const l = Math.hypot(bx, bz) || 1;
    salida.d = Math.sqrt(mejor);
    salida.nivel = mezclar(this.nivel[mi], this.nivel[mi + 1], mt);
    salida.ancho = mezclar(this.ancho[mi], this.ancho[mi + 1], mt);
    salida.dx = bx / l;
    salida.dz = bz / l;
    salida.caida = (this.nivel[mi] - this.nivel[mi + 1]) / l;
    return salida;
  }
}

export function crearRios(defs: RioDef[], semilla: number): Rio[] {
  const azar = crearAzar(semilla ^ 0x51ab);
  const ruido = new Ruido(semilla ^ 0x7731);
  const puntos = defs.map((d) =>
    d.puntos.map((p, i, todos): [number, number, number, number] => {
      const extremo = i === 0 || i >= todos.length - 2;
      const j = extremo ? 0 : 90;
      return [p[0] + (azar() - 0.5) * j, p[1] + (azar() - 0.5) * j, p[2], p[3]];
    }),
  );
  return defs.map((d, i) => {
    const ps = puntos[i];
    if (d.desemboca) {
      const [r, k] = d.desemboca;
      const m = puntos[r][k];
      ps[ps.length - 1] = [m[0], m[1], m[2], ps[ps.length - 1][3]];
    }
    return { ps, meandro: d.desemboca ? 45 : 60 };
  }).map(({ ps, meandro }, i) => {
    // El afluente debe acabar justo sobre el eje del río principal, meandros incluidos.
    const d = defs[i];
    if (d.desemboca) {
      const principal = new Rio(puntos[d.desemboca[0]], ruido, 60);
      const u = ps[ps.length - 1];
      let mejor = Infinity;
      let k = 0;
      for (let j = 0; j < principal.x.length; j++) {
        const e = Math.hypot(principal.x[j] - u[0], principal.z[j] - u[1]);
        if (e < mejor) { mejor = e; k = j; }
      }
      ps[ps.length - 1] = [principal.x[k], principal.z[k], principal.nivel[k], u[3]];
    }
    return new Rio(ps, ruido, meandro);
  });
}
