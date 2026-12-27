import info from '../../../epocas/creciente-fertil/mapa/mapa.json';
import type { CercaDeRio } from '../rios';
import { Rio } from '../rios';
import { Ruido } from '../../nucleo/ruido';

/** Lo que trae la carpeta `mapa/`, tal cual. */
export interface MapaBruto {
  /** Decímetros sobre el nivel del mar. */
  alturas: Int16Array;
  paisajes: Uint8Array;
  /** 1 = tierra que quedará bajo el mar cuando suba. */
  futura: Uint8Array;
}
/** El mapa listo para generar mundo: orillas cerradas y cada masa de agua con su número. */
export interface Atlas extends MapaBruto {
  /** Qué masa de agua moja cada celda, con un margen de orilla; 0 = ninguna. */
  cuerpo: Uint8Array;
  cuerpos: Cuerpo[];
}
export interface Cuerpo { tipo: 'mar' | 'lago' | 'marisma'; nombre: string; nivel: number; dulce: boolean }

export const REJILLA = info.rejilla;
export const CELDA_M = info.metros_por_celda;
export const MITAD = info.mundo_m / 2;
/** Orden de los paisajes en `paisajes.bin`. */
export const P = Object.fromEntries(info.paisajes.map((p, i) => [p, i])) as Record<string, number>;
/** Metros de margen de orilla, en celdas, donde se sigue preguntando por el agua. */
const MARGEN = 3;

export const celdaDe = (x: number, z: number): number => {
  const c = (v: number) => Math.max(0, Math.min(REJILLA - 1, Math.floor((v + MITAD) / CELDA_M)));
  return c(z) * REJILLA + c(x);
};

/** Grupos de celdas vecinas de un mismo paisaje. */
function grupos(paisajes: Uint8Array, cual: number): number[][] {
  const N = REJILLA, visto = new Uint8Array(N * N), r: number[][] = [];
  for (let k = 0; k < N * N; k++) {
    if (paisajes[k] !== cual || visto[k]) continue;
    const g = [k];
    visto[k] = 1;
    for (let i = 0; i < g.length; i++) {
      const c = g[i], x = c % N;
      for (const v of [x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1, c - N, c + N]) {
        if (v >= 0 && v < N * N && paisajes[v] === cual && !visto[v]) { visto[v] = 1; g.push(v); }
      }
    }
    r.push(g);
  }
  return r;
}

/** Se hace una sola vez, en el hilo principal: los trabajadores reciben el resultado. */
export function prepararAtlas(b: MapaBruto): Atlas {
  const N = REJILLA;
  const alturas = b.alturas.slice(), cuerpo = new Uint8Array(N * N);
  const cuerpos: Cuerpo[] = [{ tipo: 'mar', nombre: 'mar', nivel: 0, dulce: false }];
  for (let k = 0; k < N * N; k++) if (b.paisajes[k] === P.mar) { cuerpo[k] = 1; alturas[k] = Math.min(alturas[k], -12); }
  // El mapa no dice dónde está cada lago: se sabe por su fondo, que queda justo por debajo de su nivel.
  for (const g of grupos(b.paisajes, P.lago)) {
    const max = g.reduce((m, k) => Math.max(m, b.alturas[k]), -1e9) / 10;
    const l = info.lagos.reduce((a, q) => (Math.abs(q.nivel_m - 1.7 - max) < Math.abs(a.nivel_m - 1.7 - max) ? q : a));
    let id = cuerpos.findIndex((q) => q.nombre === l.nombre) + 1;
    if (!id) id = cuerpos.push({ tipo: 'lago', nombre: l.nombre, nivel: l.nivel_m, dulce: l.dulce });
    for (const k of g) { cuerpo[k] = id; alturas[k] = Math.min(alturas[k], Math.round(l.nivel_m * 10) - 12); }
  }
  for (const g of grupos(b.paisajes, P.marisma)) {
    if (g.length < 30) continue;
    const hs = g.map((k) => b.alturas[k]).sort((p, q) => p - q);
    // Las del sur son una sola llanura encharcada, a la altura a la que llegan los ríos.
    const nivel = hs[hs.length >> 1] < 80 && g.length > 1000 ? 4.6 : hs[Math.floor(hs.length * 0.2)] / 10 - 0.3;
    const id = cuerpos.push({ tipo: 'marisma', nombre: 'marisma', nivel, dulce: true });
    for (const k of g) if (g.length > 1000 || b.alturas[k] / 10 < nivel + 14) cuerpo[k] = id;
  }
  // Orillas: el agua se busca un poco más allá de su borde, y ahí el suelo nunca queda más bajo que ella.
  for (let v = 1; v <= MARGEN; v++) {
    const antes = cuerpo.slice();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      if (antes[k]) continue;
      let id = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const x = i + di, z = j + dj;
        if (x < 0 || z < 0 || x >= N || z >= N) continue;
        const q = antes[z * N + x];
        // Si dos aguas se tocan, manda la de verdad sobre la encharcada.
        if (q && (!id || cuerpos[q - 1].tipo !== 'marisma')) id = q;
      }
      if (!id) continue;
      cuerpo[k] = id;
      const c = cuerpos[id - 1];
      alturas[k] = Math.max(alturas[k], Math.round(c.nivel * 10) + (c.tipo === 'marisma' ? 3 : 3 + v * 3));
    }
  }
  return { alturas, paisajes: b.paisajes, futura: b.futura, cuerpo, cuerpos };
}

// ── Ríos ────────────────────────────────────────────────────────────────────

/**
 * El mapa trae los ríos en tramos sueltos, algunos dibujados aguas arriba. Aquí
 * se dice en qué orden van, de la fuente a la boca; `-n - 1` = tramo n al revés.
 * `hasta` recorta el último tramo y `cola` alarga el río hasta donde acaba de verdad.
 */
interface Curso { nombre: string; tramos: number[]; en?: string; hasta?: number; cola?: [number, number][]; aproximado?: boolean }
const alReves = (n: number) => -n - 1;
export const CURSOS: Curso[] = [
  { nombre: 'Éufrates', tramos: [23, alReves(20), 24, 21, 25, 22, 26, 28, alReves(27), 29, 16, 17, 19, 32, 41, 42] },
  { nombre: 'Tigris', tramos: [4, 5, 6, 8], en: 'Éufrates' },
  { nombre: 'Murat', tramos: [34, 33], en: 'Éufrates' },
  { nombre: 'Jabur', tramos: [35], en: 'Éufrates', aproximado: true },
  { nombre: 'Balij', tramos: [36], en: 'Éufrates', aproximado: true },
  { nombre: 'Karkheh', tramos: [30], en: 'Éufrates' },
  { nombre: 'Gran Zab', tramos: [37], en: 'Tigris', aproximado: true },
  { nombre: 'Pequeño Zab', tramos: [38], en: 'Tigris', aproximado: true },
  { nombre: 'Diyala', tramos: [39], en: 'Tigris', aproximado: true },
  { nombre: 'Orontes', tramos: [40], aproximado: true },
  { nombre: 'Jordán alto', tramos: [11] },
  { nombre: 'Jordán', tramos: [12] },
  { nombre: 'Ceyhan', tramos: [0], cola: [[-4447, -1755], [-4490, -1712], [-4540, -1672]] },
  { nombre: 'Kızılırmak alto', tramos: [14] },
  { nombre: 'Kızılırmak bajo', tramos: [15], cola: [[-5077, -6040]] },
  { nombre: 'Kelkit', tramos: [3] },
  { nombre: 'Qezel Owzan', tramos: [2, 1] },
  // El Aras se junta con el Kurá y sale al Caspio, que queda fuera por el este.
  { nombre: 'Aras', tramos: [31], cola: [[5790, -4965], [5890, -4850], [6060, -4700]] },
];

/** Un punto del cauce: x, z, nivel del agua y semianchura. */
type Punto = [number, number, number, number];
export interface RioReal { nombre: string; aproximado: boolean; rio: Rio; en?: string; fuera: boolean }

const enMapa = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) < MITAD - 6;

export function crearRiosReales(a: Atlas): RioReal[] {
  const N = REJILLA;
  const liso = new Ruido(1);
  /** El fondo del cauce que trae el mapa: lo más bajo de las celdas de alrededor. */
  const fondo = (x: number, z: number) => {
    const c = celdaDe(x, z), i = c % N, j = (c - i) / N;
    let m = Infinity;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const u = Math.min(N - 1, Math.max(0, i + di)), v = Math.min(N - 1, Math.max(0, j + dj));
      m = Math.min(m, a.alturas[v * N + u]);
    }
    return m / 10;
  };
  const hechos: RioReal[] = [];
  for (const c of CURSOS) {
    const ps: [number, number, number][] = [];
    const mete = (x: number, z: number, w: number) => {
      const u = ps[ps.length - 1], d = u ? Math.hypot(u[0] - x, u[1] - z) : 1e9;
      if (d < 9) return;
      // Puntos cada 12 m como mucho: así el nivel sigue al terreno.
      const n = u ? Math.ceil(d / 12) : 1;
      for (let i = 1; i <= n; i++) ps.push(u ? [u[0] + ((x - u[0]) * i) / n, u[1] + ((z - u[1]) * i) / n, w] : [x, z, w]);
    };
    for (const t of c.tramos) {
      const r = info.rios[t < 0 ? -t - 1 : t], q = r.puntos as number[][];
      for (const [x, z] of t < 0 ? [...q].reverse() : q) mete(x, z, r.ancho_m / 2);
    }
    for (const [x, z] of c.cola ?? []) mete(x, z, ps[ps.length - 1][2]);
    // Sin esquinas: el trazado viene de una rejilla.
    for (let v = 0; v < 3; v++) for (let i = 1; i < ps.length - 1; i++) {
      ps[i][0] = (ps[i - 1][0] + 2 * ps[i][0] + ps[i + 1][0]) / 4;
      ps[i][1] = (ps[i - 1][1] + 2 * ps[i][1] + ps[i + 1][1]) / 4;
    }
    // Un río empieza donde sale de su lago y termina donde entra en el siguiente, o en el mar.
    const agua = (p: number[]) => { const k = a.cuerpo[celdaDe(p[0], p[1])]; return k && enMapa(p[0], p[1]) && a.cuerpos[k - 1].tipo !== 'marisma' && [P.mar, P.lago].includes(a.paisajes[celdaDe(p[0], p[1])]) ? k : 0; };
    let i0 = 0;
    while (i0 < ps.length - 2 && agua(ps[i0])) i0++;
    let i1 = i0;
    while (i1 < ps.length - 1 && !agua(ps[i1])) i1++;
    // Dentro de otro río ya no hay cauce propio.
    const padre = c.en ? hechos.find((r) => r.nombre === c.en)! : undefined;
    const q: CercaDeRio = { d: 0, nivel: 0, ancho: 0, dx: 0, dz: 0, caida: 0 };
    if (padre) for (let i = i0; i <= i1; i++) if (padre.rio.cerca(ps[i][0], ps[i][1], q).d < 24) { i1 = i; break; }
    const t = ps.slice(Math.max(0, i0 - 1), Math.min(ps.length, i1 + 2));
    const n = t.length;
    let suelo = -1e9;
    const boca = agua(t[n - 1]);
    if (boca) suelo = a.cuerpos[boca - 1].nivel;
    if (padre) {
      const u = t[n - 1];
      padre.rio.cerca(u[0], u[1], q);
      suelo = q.nivel;
      // Acaba sobre el eje del otro, sin escalón.
      const lado = { x: -q.dz, z: q.dx };
      const s = Math.sign((padre.rio.cerca(u[0] + lado.x, u[1] + lado.z, { ...q }).d) - q.d) || 1;
      t[n - 1] = [u[0] - lado.x * s * q.d, u[1] - lado.z * s * q.d, u[2]];
    }
    const crudo = t.map((p) => fondo(p[0], p[1]));
    // Un hoyo suelto del mapa no obliga a cavar todo el río de ahí para abajo.
    const medio = crudo.map((_, i) => { const v = crudo.slice(Math.max(0, i - 6), i + 7).sort((x, y) => x - y); return v[v.length >> 1]; });
    const niveles: number[] = [];
    let baja = Infinity;
    for (let i = 0; i < n; i++) {
      const k = a.cuerpo[celdaDe(t[i][0], t[i][1])], m = k ? a.cuerpos[k - 1] : undefined;
      // Al llegar a donde acaba, baja en rampa y no a pique.
      const resta = (n - 1 - i) * 12;
      baja = Math.min(baja, medio[i] + 1, suelo > -1e8 ? Math.max(suelo + resta * 0.03, i > n - 40 ? suelo : -1e9) + (resta > 480 ? 1e9 : 0) : Infinity);
      niveles.push(baja);
      if (m?.tipo === 'marisma' && baja < m.nivel) for (let j = i; j >= 0 && niveles[j] < m.nivel; j--) niveles[j] = m.nivel;
      baja = niveles[i];
    }
    for (let i = n - 1; i >= 0 && niveles[i] < suelo; i--) niveles[i] = suelo;
    // Que no baje a escalones: se reparte, y sigue sin subir nunca.
    for (let v = 0; v < 40; v++) for (let i = 1; i < n - 1; i++) niveles[i] = (niveles[i - 1] + 2 * niveles[i] + niveles[i + 1]) / 4;
    for (let i = 1; i < n; i++) niveles[i] = Math.min(niveles[i], niveles[i - 1]);
    // Nace estrecho.
    const nace = !agua(t[0]) && enMapa(t[0][0], t[0][1]);
    const puntos = t.map((p, i): Punto => [p[0], p[1], niveles[i], p[2] * (nace ? Math.min(1, 0.3 + (i * 12) / 500) : 1)])
      // Con un punto de cada dos basta para dibujarlo: el resto era para seguir el terreno.
      .filter((_, i) => i % 2 === 0 || i === n - 1);
    hechos.push({ nombre: c.nombre, aproximado: !!c.aproximado, en: c.en, rio: new Rio(puntos, liso, 0), fuera: !enMapa(t[n - 1][0], t[n - 1][1]) });
  }
  return hechos;
}
