import type { Epoca, HitoDef, MundoDef, TiempoDef } from '../../datos/tipos';
import { BIOMAS } from '../../datos/tipos';
import { crearAzar } from '../../nucleo/azar';
import { Ruido } from '../../nucleo/ruido';
import { mezclar, suave } from '../../nucleo/mates';
import { AFUERAS, relieve, type Agua, type HitoColocado, type MundoGenerado, type Relieve } from '../generador';
import type { LaminaAgua } from '../laminas';
import type { CercaDeRio, Rio } from '../rios';
import { CELDA_M, celdaDe, crearRiosReales, MITAD, P, REJILLA, type Atlas, type RioReal } from './atlas';
import { laminasReales } from './laminas-reales';
import info from '../../../epocas/creciente-fertil/mapa/mapa.json';

/** Donde no hay agua, su nivel queda tan abajo que nada moja. El valle del Jordán está bajo el mar y sigue seco. */
export const SECO = -400;
const V = 0, B = 1, E = 2, M = 3, C = 4, T = 5, D = 6, CO = 7, CED = 8, MES = 9; // índices de BIOMAS
/** Cada paisaje del mapa, a su bioma. El mar es costa y la orilla de un lago, ribera. */
const BIOMA_DE = new Int8Array(info.paisajes.length);
for (const [p, b] of [['rio', V], ['bosque_roble_pistacho', B], ['estepa', E], ['marisma', M], ['colinas_caliza', C], ['montana', T], ['desierto', D], ['costa', CO], ['bosque_cedro', CED], ['meseta_fria', MES], ['mar', CO], ['lago', V]] as const) BIOMA_DE[P[p]] = b;
/** Metros de detalle que la semilla pone encima del mapa, según el paisaje. */
const RUGOSO = Float32Array.from(BIOMAS, (b) => ({ valle: 0.5, bosque: 3, estepa: 1.8, marisma: 0.1, colinas: 3.6, montana: 7, desierto: 1.2, costa: 0.5, cedros: 5, meseta: 2 })[b]);

/** Cuadro para saber qué ríos pasan cerca de un punto. */
const CUADRO = 128, CUADROS = Math.ceil((MITAD * 2) / CUADRO);
/** Hasta dónde se nota un río en el terreno. */
const ALCANCE = 230;
interface Oasis { x: number; z: number; radio: number; nivel: number }

/**
 * El Creciente Fértil de verdad, a escala de juego: costas, sierras, ríos y
 * lagos salen del mapa; la semilla solo pone el detalle. Tiene la misma forma
 * que `Generador`, así que el resto del juego no nota la diferencia.
 */
export class GeneradorReal implements MundoGenerado {
  readonly def: MundoDef;
  readonly semilla: number;
  readonly rios: Rio[];
  readonly cursos: RioReal[];
  readonly colocados: HitoColocado[] = [];
  /** Pasos poco hondos para cruzar cada río a pie. */
  readonly vados: { x: number; z: number }[][];
  readonly oasis: Oasis[] = info.oasis.map((o) => ({ x: o.x, z: o.z, radio: o.radio_m, nivel: o.nivel_m }));
  private n1: Ruido; private n2: Ruido; private n3: Ruido;
  private relieves: Relieve[];
  private llanos: { x: number; z: number; y: number; r: number; giro: number }[] = [];
  private cerca: number[][] = [];
  private r: CercaDeRio[] = [0, 1, 2, 3, 4, 5].map(() => ({ d: 1e9, nivel: 0, ancho: 0, dx: 0, dz: 0, caida: 0 }));
  // Del último punto calculado.
  private cuantos = 0;
  private quienes = new Int32Array(6);
  private w = new Float32Array(BIOMAS.length);
  private kSalado = 0;
  private ux = NaN;
  private uz = NaN;
  private kRibera = 0;
  private nivel = SECO;
  private kSal = 0;

  constructor(epoca: Epoca, semilla: number, readonly atlas: Atlas) {
    this.def = epoca.mundo;
    this.semilla = semilla >>> 0;
    this.n1 = new Ruido(this.semilla ^ 0x1234);
    this.n2 = new Ruido(this.semilla ^ 0x9e37);
    this.n3 = new Ruido(this.semilla ^ 0x5bd1);
    this.cursos = crearRiosReales(atlas);
    this.rios = this.cursos.map((c) => c.rio);
    const azar = crearAzar(this.semilla ^ 0x3ad0);
    const otro = { ...this.r[0] };
    this.vados = this.rios.map((r) => {
      const v: { x: number; z: number }[] = [];
      let falta = 90 + azar() * 160;
      for (let i = 1; i < r.x.length; i++) {
        falta -= Math.hypot(r.x[i] - r.x[i - 1], r.z[i] - r.z[i - 1]);
        if (falta > 0) continue;
        // En una junta de ríos el agua va honda: el paso, más allá.
        if (this.rios.some((q) => q !== r && q.cerca(r.x[i], r.z[i], otro).d < otro.ancho + 60)) continue;
        v.push({ x: r.x[i], z: r.z[i] });
        falta = 330 + azar() * 170;
      }
      return v;
    });
    for (let k = 0; k < CUADROS * CUADROS; k++) this.cerca.push([]);
    this.rios.forEach((r, q) => {
      const n = Math.ceil(ALCANCE / CUADRO);
      for (let i = 0; i < r.x.length; i++) {
        const cx = Math.floor((r.x[i] + MITAD) / CUADRO), cz = Math.floor((r.z[i] + MITAD) / CUADRO);
        for (let a = cx - n; a <= cx + n; a++) for (let b = cz - n; b <= cz + n; b++) {
          if (a < 0 || b < 0 || a >= CUADROS || b >= CUADROS) continue;
          const l = this.cerca[b * CUADROS + a];
          if (l[l.length - 1] !== q) l.push(q);
        }
      }
    });
    this.relieves = this.def.hitos.filter((h): h is Relieve => 'alto' in h);
    this.colocarHitos();
  }

  /** Fuera del mapa la tierra sigue: se dobla un poco sobre sí misma y luego se queda como está. */
  private dentro(v: number): number {
    const s = Math.abs(v), m = MITAD - 6;
    return s <= m ? v : Math.sign(v) * (m - 420 * (1 - Math.exp((m - s) / 420)));
  }

  /** Pesos de los paisajes del mapa en un punto, con los bordes fundidos. */
  private paisaje(x: number, z: number): void {
    const { w, atlas: { paisajes, cuerpo, cuerpos } } = this;
    // La semilla ondula los límites: el mapa dice por dónde van, no cada recodo.
    const a = x + 13 * this.n1.octavas(x / 90 + 31, z / 90, 2), b = z + 13 * this.n1.octavas(x / 90, z / 90 - 47, 2);
    const gx = (a + MITAD) / CELDA_M - 0.5, gz = (b + MITAD) / CELDA_M - 0.5;
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
    w.fill(0);
    this.kSalado = 0;
    const N = REJILLA;
    for (let j = -1; j <= 2; j++) {
      const pz = peso(j, fz), k = Math.max(0, Math.min(N - 1, iz + j)) * N;
      for (let i = -1; i <= 2; i++) {
        const q = k + Math.max(0, Math.min(N - 1, ix + i)), p = pz * peso(i, fx);
        w[BIOMA_DE[paisajes[q]]] += p;
        const c = cuerpo[q];
        if (c && cuerpos[c - 1].tipo === 'lago' && !cuerpos[c - 1].dulce) this.kSalado += p;
      }
    }
  }
  /** Altura del mapa, sin que se note la rejilla. */
  private mapa(x: number, z: number): number {
    const { alturas } = this.atlas, N = REJILLA;
    const gx = (x + MITAD) / CELDA_M - 0.5, gz = (z + MITAD) / CELDA_M - 0.5;
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
    let h = 0;
    for (let j = -1; j <= 2; j++) {
      const k = Math.max(0, Math.min(N - 1, iz + j)) * N;
      let f = 0;
      for (let i = -1; i <= 2; i++) f += alturas[k + Math.max(0, Math.min(N - 1, ix + i))] * peso(i, fx);
      h += f * peso(j, fz);
    }
    return h / 10;
  }

  altura(x: number, z: number): number {
    let h = this.alturaNatural(this.dentro(x), this.dentro(z));
    for (const l of this.llanos) {
      const dx = x - l.x, dz = z - l.z, d2 = dx * dx + dz * dz;
      if (d2 >= l.r * l.r * 4) continue;
      const d = Math.sqrt(d2);
      const frente = d > 0 ? suave(-0.5, 0.6, (dx * Math.sin(l.giro) + dz * Math.cos(l.giro)) / d) : 1;
      h = mezclar(l.y, h, suave(l.r * (0.8 + 0.2 * frente), l.r * (1.25 + 0.75 * frente), d));
    }
    return h;
  }

  private mirarRios(x: number, z: number): void {
    const c = (v: number) => Math.max(0, Math.min(CUADROS - 1, Math.floor((v + MITAD) / CUADRO)));
    const l = this.cerca[c(z) * CUADROS + c(x)];
    this.cuantos = 0;
    for (const q of l) {
      if (this.cuantos === 6) break;
      const r = this.rios[q].cerca(x, z, this.r[this.cuantos]);
      if (r.d < ALCANCE) this.quienes[this.cuantos++] = q;
    }
  }

  private alturaNatural(x: number, z: number): number {
    const { n1, n2, n3, w, atlas } = this;
    this.ux = x;
    this.uz = z;
    this.paisaje(x, z);
    this.mirarRios(x, z);
    const base = this.mapa(x, z);
    const c = atlas.cuerpo[celdaDe(x, z)], cuerpo = c ? atlas.cuerpos[c - 1] : undefined;
    this.nivel = cuerpo ? cuerpo.nivel : SECO;
    this.kRibera = 0;
    this.kSal = 0;

    // ── Detalle de cerca: lo decide la semilla ──
    let rugoso = 0;
    for (let i = 0; i < w.length; i++) rugoso += w[i] * RUGOSO[i];
    let extra = rugoso * n2.octavas(x / 95, z / 95, 3);
    if (w[T] + w[CED] > 0.05) extra += (w[T] * 15 + w[CED] * 8) * (n3.crestas(x / 230, z / 230, 3) - 0.45);
    if (w[D] > 0.05) {
      const campo = suave(-0.05, 0.3, n3.octavas(x / 1000 + 4, z / 1000, 2)) * suave(-3600, 4200, z);
      if (campo > 0) {
        const f = (x * 0.88 + z * 0.47) / 92 + 1.7 * n1.en(x / 300, z / 300 + 6), t = f - Math.floor(f);
        extra += w[D] * campo * suave(0, 1, t < 0.72 ? t / 0.72 : (1 - t) / 0.28) * (6.5 + 5 * n2.en(x / 210, z / 210));
      }
    }
    // Junto al agua no se inventa nada: la orilla es la del mapa.
    let quieto = cuerpo && cuerpo.tipo !== 'marisma' ? suave(0.4, 6, Math.abs(base - cuerpo.nivel)) : 1;
    if (base < 8 && base > -1) quieto *= suave(0.2, 7, base);
    const R = this.r;
    for (let i = 0; i < this.cuantos; i++) quieto *= suave(R[i].ancho + 8, R[i].ancho + 95, R[i].d);
    let h = base + extra * quieto;
    // Escarpes de caliza.
    const kEscarpe = suave(0.12, 0.42, n3.en(x / 420 + 40, z / 420)) * w[C] * quieto;
    if (kEscarpe > 0) {
      const f = h / 11, b = Math.floor(f);
      h = mezclar(h, (b + suave(0.3, 0.7, f - b)) * 11, kEscarpe * 0.85);
    }
    for (const r of this.relieves) {
      const d2 = (x - r.x) ** 2 + (z - r.z) ** 2, a = r.radio * 1.3;
      if (d2 < a * a) h = mezclar(h, relieve(r, h, x, z, Math.sqrt(d2), n1, n2), quieto);
    }

    // ── Marisma: charcas e islas bajas ──
    if (cuerpo?.tipo === 'marisma') {
      const k = suave(0.35, 0.8, w[M]) * suave(cuerpo.nivel + 14, cuerpo.nivel + 4, base);
      if (k > 0) h = mezclar(h, cuerpo.nivel + 0.1 + 1.6 * n3.octavas(x / 85, z / 85, 3), k);
      else h = Math.max(h, cuerpo.nivel + 0.2);
    }
    h += 0.35 * quieto * n3.en(x / 23, z / 23);

    for (const o of this.oasis) {
      const d0 = Math.hypot(x - o.x, z - o.z);
      if (d0 > o.radio * 2 + 90) continue;
      const d = d0 - o.radio * (1 + 0.16 * n1.en(x / (o.radio * 0.8), z / (o.radio * 0.8)));
      if (d < 0) h = o.nivel - Math.min(2.6, 0.9 + o.radio * 0.03) * (1 - (1 + d / o.radio) ** 2);
      else h = mezclar(o.nivel + Math.min(1.2, d * 0.07), h, suave(o.radio * 0.4 + 12, o.radio + 70, d));
      this.kRibera = Math.max(this.kRibera, 1 - suave(26, 75, d));
      if (d < 9) this.nivel = o.nivel;
    }

    // ── Ríos ──
    const enAgua = cuerpo && cuerpo.tipo !== 'marisma' ? suave(cuerpo.nivel - 0.6, cuerpo.nivel + 0.7, base) : 1;
    for (let i = 0; i < this.cuantos; i++) {
      const { d, ancho, nivel } = R[i];
      // Orilla firme: por mucho que baje el terreno, el río no se derrama.
      const o = d - ancho;
      if (enAgua < 0.5 || o > 120) continue;
      h = Math.max(h, o > 0 ? nivel + Math.min(1, o * 0.3) - Math.max(0, o - 34) * 0.14 : this.lecho(i, x, z));
    }
    for (let i = 0; i < this.cuantos; i++) {
      const { d, ancho, nivel } = R[i], o = d - ancho;
      // Donde el terreno sube, el río abre garganta; la ladera se puede subir andando.
      if (o > 0) h = Math.min(h, nivel + 1.1 + Math.max(0, o - 7) * (0.5 + 0.08 * n2.en(x / 60, z / 60)));
    }
    for (let i = 0; i < this.cuantos; i++) {
      const { d, ancho, nivel } = R[i], o = d - ancho;
      if (o >= 14) continue;
      const cauce = o < 0 ? this.lecho(i, x, z) : nivel + o * 0.34;
      if (cauce < h) h = cauce;
      if (o < 3 && nivel > this.nivel) this.nivel = nivel;
    }
    if (this.kSalado > 0 && this.nivel > SECO) this.kSal = Math.min(1, this.kSalado * 1.6) * (1 - suave(0.8, 2.6, h - this.nivel));
    return h;
  }
  /** Fondo del cauce del río que ocupa el hueco `i`. */
  private lecho(i: number, x: number, z: number): number {
    const { d, ancho, nivel } = this.r[i];
    return nivel - this.hondo(this.quienes[i], x, z, ancho) * (1 - (d / ancho) ** 2);
  }
  /** Profundidad en el centro del cauce: menos en los vados. */
  private hondo(q: number, x: number, z: number, ancho: number): number {
    let k = 0;
    for (const v of this.vados[q]) {
      const d2 = (x - v.x) ** 2 + (z - v.z) ** 2;
      if (d2 < 1600) k = Math.max(k, 1 - suave(15, 38, Math.sqrt(d2)));
    }
    return mezclar(1.5 + ancho * 0.09, 0.62, k);
  }

  clima(x: number, z: number, t: TiempoDef['climas'], salida: { tarde: number; noche: number }): { tarde: number; noche: number } {
    this.ux = NaN;
    this.paisaje(this.dentro(x), this.dentro(z));
    salida.tarde = salida.noche = 0;
    for (let i = 0; i < 4; i++) {
      salida.tarde += t[AFUERAS[i]].tarde * this.w[D + i];
      salida.noche += t[AFUERAS[i]].noche * this.w[D + i];
    }
    return salida;
  }

  readonly tamFactores = 4;
  guardarFactores(f: Float32Array, o: number): void {
    let d = 1e4;
    for (let i = 0; i < this.cuantos; i++) d = Math.min(d, this.r[i].d - this.r[i].ancho);
    f[o] = this.nivel;
    f[o + 1] = this.kRibera;
    f[o + 2] = d;
    f[o + 3] = this.kSal;
  }
  cargarFactores(x: number, z: number, f: Float32Array, o: number): void {
    this.ux = x = this.dentro(x);
    this.uz = z = this.dentro(z);
    this.paisaje(x, z);
    this.nivel = f[o];
    this.kRibera = f[o + 1];
    this.cuantos = 1;
    this.r[0].d = f[o + 2];
    this.r[0].ancho = 0;
    this.kSal = f[o + 3];
  }
  nivelCargado(): number { return this.nivel; }
  salCargada(): number { return this.kSal; }

  agua(x: number, z: number, salida: Agua): Agua {
    this.ux = NaN;
    x = this.dentro(x);
    z = this.dentro(z);
    const { atlas } = this, c = atlas.cuerpo[celdaDe(x, z)];
    salida.nivel = c ? atlas.cuerpos[c - 1].nivel : SECO;
    salida.salada = c ? !atlas.cuerpos[c - 1].dulce : false;
    salida.corrienteX = salida.corrienteZ = 0;
    for (const o of this.oasis) if ((x - o.x) ** 2 + (z - o.z) ** 2 < (o.radio * 1.2 + 8) ** 2) { salida.nivel = o.nivel; salida.salada = false; }
    this.mirarRios(x, z);
    for (let i = 0; i < this.cuantos; i++) {
      const q = this.r[i];
      if (q.d >= q.ancho + 3 || q.nivel < salida.nivel) continue;
      salida.nivel = q.nivel;
      salida.salada = false;
      const v = (0.35 + Math.min(1.1, q.caida * 22)) * (1 - (q.d / (q.ancho + 3)) ** 2);
      salida.corrienteX = q.dx * v;
      salida.corrienteZ = q.dz * v;
    }
    return salida;
  }

  biomas(x: number, z: number, _h: number, pendiente: number, w: Float32Array): Float32Array {
    x = this.dentro(x);
    z = this.dentro(z);
    if (x !== this.ux || z !== this.uz) this.alturaNatural(x, z);
    w.set(this.w);
    let ribera = this.kRibera;
    const n = this.n1.en(x / 130, z / 130 + 20) * 26;
    for (let i = 0; i < this.cuantos; i++) ribera = Math.max(ribera, 1 - suave(38, 100, this.r[i].d - this.r[i].ancho + n));
    // La marisma no es toda carrizo ni el bosque todo árboles.
    const claro = 0.55 * (1 - suave(-0.12, 0.28, this.n2.octavas(x / 300 + 70, z / 300, 3) + 0.2 * ribera));
    const alEstepa = w[B] * claro, alRoca = (w[B] - alEstepa) * suave(0.75, 1.15, pendiente);
    w[B] -= alEstepa + alRoca;
    w[E] += alEstepa;
    w[C] += alRoca;
    if (ribera > 0) {
      const k = ribera * 0.9;
      let suma = 0;
      for (let i = 1; i < w.length; i++) if (i !== M && i !== T) { const v = w[i] * k; w[i] -= v; suma += v; }
      w[V] += suma;
    }
    // Junto a un lago salado no crece la ribera verde.
    if (this.kSalado > 0) { const v = w[V] * Math.min(1, this.kSalado * 2); w[V] -= v; w[E] += v; }
    return w;
  }

  biomaDominante(x: number, z: number): (typeof BIOMAS)[number] {
    const h = this.altura(x, z);
    const p = Math.hypot(this.altura(x + 4, z) - h, this.altura(x, z + 4) - h) / 4;
    const w = this.biomas(x, z, h, p, new Float32Array(BIOMAS.length));
    let k = 0;
    for (let i = 1; i < BIOMAS.length; i++) if (w[i] > w[k]) k = i;
    return BIOMAS[k];
  }

  /** Tierra que el mar cubrirá cuando termine de subir. El fondo del Golfo aún está seco. */
  seraMar(x: number, z: number): boolean {
    return Math.max(Math.abs(x), Math.abs(z)) < MITAD && this.atlas.futura[celdaDe(x, z)] === 1;
  }

  laminas(): LaminaAgua[] { return laminasReales(this); }

  private colocarHitos(): void {
    for (const c of this.def.hitos as Extract<HitoDef, { elemento: string }>[]) {
      if (!('elemento' in c)) continue;
      if (c.tipo === 'cueva') {
        // La ladera más propia de los alrededores, con la boca cuesta abajo.
        let mejor = -1, bx = c.x, bz = c.z, giro = 0;
        for (let ix = -6; ix <= 6; ix++) for (let iz = -6; iz <= 6; iz++) {
          const x = c.x + ix * 14, z = c.z + iz * 14, y = this.alturaNatural(x, z);
          let agua = this.nivel > y - 4;
          for (let i = 0; i < this.cuantos; i++) agua ||= this.r[i].d < this.r[i].ancho + 30;
          if (agua) continue;
          const gx = (this.alturaNatural(x + 9, z) - this.alturaNatural(x - 9, z)) / 18;
          const gz = (this.alturaNatural(x, z + 9) - this.alturaNatural(x, z - 9)) / 18;
          const nota = 1 - Math.abs(Math.hypot(gx, gz) - 0.55) - Math.hypot(ix, iz) * 0.02;
          if (nota > mejor) { mejor = nota; bx = x; bz = z; giro = Math.atan2(-gx, -gz); }
        }
        this.llanos.push({ x: bx, z: bz, y: this.alturaNatural(bx, bz), r: 10, giro });
        this.colocados.push({ hito: c.id, elemento: c.elemento, x: bx, z: bz, escala: 1, giro });
      } else if (c.tipo === 'agujas') {
        for (const [dx, dz, e] of [[0, 0, 4.6], [21, 9, 3.6], [-15, 17, 3.2], [8, -21, 3.9], [-24, -9, 2.6]]) this.colocados.push({ hito: c.id, elemento: c.elemento, x: c.x + dx, z: c.z + dz, escala: e, giro: dx });
      } else this.colocados.push({ hito: c.id, elemento: c.elemento, x: c.x, z: c.z, escala: 3.4, giro: 1 });
    }
    this.ux = NaN;
  }
}

/** Peso de la celda i (−1…2) en la curva B cúbica: suma 1 y no deja aristas. */
function peso(i: number, f: number): number {
  if (i === 0) return (4 - 6 * f * f + 3 * f * f * f) / 6;
  if (i === 1) return (1 + 3 * f + 3 * f * f - 3 * f * f * f) / 6;
  if (i === 2) return (f * f * f) / 6;
  return (1 - f) ** 3 / 6;
}
