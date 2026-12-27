import type { Epoca, HitoDef, MundoDef, RegionDef, TiempoDef } from '../datos/tipos';
import { BIOMAS } from '../datos/tipos';
import { Ruido } from '../nucleo/ruido';
import { limitar, mezclar, suave } from '../nucleo/mates';
import { crearRios, type CercaDeRio, type Rio } from './rios';
import type { LaminaAgua } from './laminas';

export const V = 0, B = 1, E = 2, M = 3, C = 4, T = 5, D = 6; // índices de BIOMAS
/** Paisajes de las afueras, en el orden de BIOMAS a partir de D. */
export const AFUERAS = BIOMAS.slice(D) as readonly RegionDef['bioma'][];
const DES = 0, CED = 2, MES = 3;

export type Relieve = Extract<HitoDef, { alto: number }>;
type Colocado = Extract<HitoDef, { elemento: string }>;

/** Cosa única puesta a mano en el mundo (cueva, árbol, agujas). */
export interface HitoColocado {
  hito: string;
  elemento: string;
  x: number;
  z: number;
  escala: number;
  giro: number;
}

export interface Agua {
  /** Cota de la superficie. Hay agua si queda por encima del suelo. */
  nivel: number;
  corrienteX: number;
  corrienteZ: number;
  /** No se puede beber. */
  salada?: boolean;
}

/** Lo que el resto del juego pide a un mundo, sea el de las primeras partidas o el del mapa real. */
export interface MundoGenerado {
  readonly def: MundoDef;
  readonly semilla: number;
  readonly rios: Rio[];
  readonly colocados: HitoColocado[];
  altura(x: number, z: number): number;
  agua(x: number, z: number, salida: Agua): Agua;
  biomas(x: number, z: number, h: number, pendiente: number, w: Float32Array): Float32Array;
  biomaDominante(x: number, z: number): (typeof BIOMAS)[number];
  clima(x: number, z: number, t: TiempoDef['climas'], salida: { tarde: number; noche: number }): { tarde: number; noche: number };
  readonly tamFactores: number;
  guardarFactores(out: Float32Array, o: number): void;
  cargarFactores(x: number, z: number, f: Float32Array, o: number): void;
  nivelCargado(): number;
  /** Cuánta costra de sal hay en el último punto calculado, de 0 a 1. */
  salCargada?(): number;
  /** Láminas de agua propias, si no valen las de siempre. */
  laminas?(): LaminaAgua[];
}

/** Qué bioma cede sitio a los de las afueras, y cuánto. */
const CEDEN = [[B, 1], [E, 1], [C, 1], [T, 0.8]] as const;

const vacio = (): CercaDeRio => ({ d: 1e9, nivel: 0, ancho: 0, dx: 0, dz: 0, caida: 0 });

/** Suma a una altura un volcán, una mesa o unos picos. */
export function relieve(r: Relieve, h: number, x: number, z: number, d: number, n1: Ruido, n2: Ruido): number {
  const t = d / r.radio;
  const irregular = 1 + 0.12 * n2.en(x / 90, z / 90) + 0.05 * n1.en(x / 30, z / 30);
  if (r.tipo === 'volcan') {
    // Barrancos radiales, más marcados a media ladera.
    const ang = Math.atan2(z - r.z, x - r.x);
    const barranco = 0.07 * n1.en(Math.cos(ang) * 3 + 50, Math.sin(ang) * 3) * suave(0.1, 0.45, t);
    const s = limitar(1 - t * (1 + barranco), 0, 1);
    const cono = Math.pow(s, 1.55) * r.alto * 1.16;
    const crater = r.alto * 0.86; // borde del cráter: por encima, el perfil se invierte
    return h + (cono > crater ? crater - (cono - crater) * 1.1 : cono);
  }
  if (r.tipo === 'mesa') {
    const borde = t * irregular;
    const ang = Math.atan2(z - r.z, x - r.x);
    const rampa = suave(0.55, 0.15, Math.abs(ang - 1.2)); // un lado con subida fácil
    const pared = 1 - suave(0.72 - 0.42 * rampa, 0.86 + 0.4 * rampa, borde);
    const talud = 0.28 * (1 - suave(0.7, 1.25, borde));
    return h + r.alto * Math.min(1, pared * 0.8 + talud);
  }
  // Picos gemelos.
  const sep = r.radio * 0.36;
  const a = Math.hypot(x - r.x - sep, z - r.z - sep * 0.4) / (r.radio * 0.62);
  const b = Math.hypot(x - r.x + sep, z - r.z + sep * 0.4) / (r.radio * 0.55);
  const pico = (q: number) => Math.pow(Math.max(0, 1 - q * irregular), 1.35);
  return h + r.alto * Math.max(pico(a), 0.86 * pico(b));
}

/**
 * Función pura del mundo: (semilla, x, z) → altura, agua y bioma.
 * Está definida también fuera de los límites, así que nunca hay un borde vacío.
 */
export class Generador implements MundoGenerado {
  readonly def: MundoDef;
  readonly semilla: number;
  readonly rios: Rio[];
  readonly colocados: HitoColocado[] = [];
  private n1: Ruido;
  private n2: Ruido;
  private n3: Ruido;
  private relieves: Relieve[];
  private llanos: { x: number; z: number; y: number; r: number; giro: number }[] = [];
  private r: CercaDeRio[];

  // Resultados intermedios de la última llamada a `alturaNatural`: evitan crear
  // objetos y repetir el cálculo al pedir el bioma del mismo punto.
  private ux = NaN;
  private uz = NaN;
  private kMarisma = 0;
  private kColina = 0;
  private kMontana = 0;
  /** Cuánto manda cada paisaje de las afueras, de 0 a 1. */
  private kr = new Float32Array(4);
  /** Nivel del lago que moja este punto (0 = ninguno) y cuánta ribera hay a su alrededor. */
  private lago = 0;
  private kLago = 0;
  private regiones: (RegionDef | undefined)[];

  constructor(epoca: Epoca, semilla: number) {
    this.def = epoca.mundo;
    this.semilla = semilla >>> 0;
    this.n1 = new Ruido(this.semilla ^ 0x1234);
    this.n2 = new Ruido(this.semilla ^ 0x9e37);
    this.n3 = new Ruido(this.semilla ^ 0x5bd1);
    this.rios = crearRios(this.def.rios, this.semilla);
    this.r = this.rios.map(vacio);
    this.regiones = AFUERAS.map((b) => this.def.regiones.find((q) => q.bioma === b));
    this.relieves = this.def.hitos.filter((h): h is Relieve => 'alto' in h);
    this.colocarHitos();
  }

  /** Altura del terreno con toda la precisión, en metros. */
  altura(x: number, z: number): number {
    let h = this.alturaNatural(x, z);
    for (const l of this.llanos) {
      const dx = x - l.x;
      const dz = z - l.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= l.r * l.r * 4) continue;
      // Llano y suave por delante; por detrás la ladera sube enseguida y abraza la roca.
      const d = Math.sqrt(d2);
      const frente = d > 0 ? suave(-0.5, 0.6, (dx * Math.sin(l.giro) + dz * Math.cos(l.giro)) / d) : 1;
      h = mezclar(l.y, h, suave(l.r * (0.8 + 0.2 * frente), l.r * (1.25 + 0.75 * frente), d));
    }
    return h;
  }

  private alturaNatural(x: number, z: number): number {
    this.ux = x;
    this.uz = z;
    const D = this.def;
    const { n1, n2, n3 } = this;
    const ancho = n1.octavas(x / 900, z / 900, 2);
    const u = x * D.haciaMontana[0] + z * D.haciaMontana[1] + ancho * 380;
    // Lomas sueltas: rompen la llanura de la estepa con cerros aislados.
    const loma = suave(0.08, 0.5, n2.octavas(x / 520 - 13, z / 520 + 29, 2));
    const kc = Math.max(suave(D.colinas[0], D.colinas[1], u), loma * 0.62);
    const km = suave(D.montana[0], D.montana[1], u);
    this.kColina = kc;
    this.kMontana = km;

    let h = 13 + 9 * n2.octavas(x / 640, z / 640, 3);
    h += kc * (26 + 46 * (0.5 + 0.5 * n1.octavas(x / 430 + 9, z / 430, 4)));
    if (km > 0) h += km * (55 + 330 * Math.pow(n3.crestas(x / 1050, z / 1050, 4), 1.25));
    h += (2.2 + 2.6 * kc) * n2.octavas(x / 110, z / 110, 2);

    // Escarpes de estratos de caliza: paredes cortas que se trepan.
    const kEscarpe = suave(0.12, 0.42, n3.en(x / 520 + 40, z / 520)) * kc * (1 - 0.55 * km);
    if (kEscarpe > 0) {
      const paso = 16;
      const f = h / paso;
      const base = Math.floor(f);
      h = mezclar(h, (base + suave(0.3, 0.7, f - base)) * paso, kEscarpe * 0.85);
    }

    const fuera = this.afueras(x, z);
    if (fuera) h = this.otrosSuelos(h, x, z);

    for (const r of this.relieves) {
      const dx = x - r.x;
      const dz = z - r.z;
      const d2 = dx * dx + dz * dz;
      const alcance = r.radio * 1.3;
      if (d2 < alcance * alcance) h = relieve(r, h, x, z, Math.sqrt(d2), n1, n2);
    }

    // Suelo mínimo lejos de la marisma: el agua a cota 0 solo aflora donde toca.
    if (h < 5) h = 5 - 2 * (1 - Math.exp((h - 5) / 2));

    // Fondos de valle.
    const m = D.marisma;
    const rm = Math.hypot(x - m.x, z - m.z) / m.radio + 0.22 * n1.en(x / 240 + 3, z / 240);
    let kMar = 1 - suave(0.72, 1.12, rm);
    const R = this.r;
    for (let i = 0; i < this.rios.length; i++) {
      const c = this.rios[i].cerca(x, z, R[i]);
      // Donde el río aún va por encima de la marisma conserva sus orillas.
      if (kMar > 0) kMar *= 1 - limitar(c.nivel / 0.4, 0, 1) * (1 - suave(c.ancho + 9, c.ancho + 45, c.d));
      const anchoValle = (i === 0 ? 235 : 120) * (1 - 0.45 * km) * (1 + 0.35 * n2.en(x / 300, z / 300 + 50));
      const kv = 1 - suave(c.ancho + 9, c.ancho + 9 + anchoValle, c.d);
      if (kv > 0) {
        const fondo = c.nivel + 1.7 + 0.7 * n2.en(x / 45, z / 45) + Math.max(0, c.d - c.ancho) * 0.018;
        h = mezclar(h, fondo, kv);
      }
    }
    this.kMarisma = kMar;
    if (kMar > 0) {
      const charca = 0.05 + 1.5 * n3.octavas(x / 95, z / 95, 3) - 2.2 * (1 - suave(0.1, 0.38, rm));
      h = mezclar(h, charca, kMar);
    }
    h += 0.45 * (1 - kMar) * n3.en(x / 23, z / 23);
    if (fuera) h = this.aguasQuietas(h, x, z);

    // Cauces, al final: ninguna otra capa puede taparlos.
    for (let i = 0; i < R.length; i++) {
      const c = R[i];
      const w = c.ancho;
      if (c.d >= w + 14) continue;
      const hondo = 1.5 + w * 0.09;
      const cauce = c.d < w ? c.nivel - hondo * (1 - (c.d / w) ** 2) : c.nivel + (c.d - w) * 0.34;
      if (cauce < h) h = cauce;
    }
    return h;
  }

  /** Cuánto pesa cada paisaje de las afueras. Dentro del núcleo, nada: ahí el mundo es el de siempre. */
  private afueras(x: number, z: number): boolean {
    const { kr } = this;
    kr[0] = kr[1] = kr[2] = kr[3] = this.lago = this.kLago = 0;
    const n = this.def.nucleo, s = Math.max(Math.abs(x), Math.abs(z));
    if (s <= n) return false;
    const borde = suave(n, n + 600, s);
    const ondula = 330 * this.n2.octavas(x / 1100 + 5, z / 1100 - 9, 2);
    for (let i = 0; i < 4; i++) {
      const r = this.regiones[i];
      if (!r) continue;
      kr[i] = borde * suave(r.tramo[0], r.tramo[1], x * r.hacia[0] + z * r.hacia[1] + ondula);
      if (r.oeste) kr[i] *= suave(r.oeste[0], r.oeste[1], x);
    }
    return true;
  }
  /** Dunas, sierra de cedros y meseta. */
  private otrosSuelos(h: number, x: number, z: number): number {
    const { kr, n1, n2, n3 } = this;
    if (kr[CED] > 0) h += kr[CED] * (34 + 210 * Math.pow(n3.crestas(x / 820 + 3, z / 820, 4), 1.25));
    if (kr[MES] > 0) h = mezclar(h, 212 + 26 * n2.octavas(x / 640, z / 640, 3) + 34 * suave(0.2, 0.6, n1.octavas(x / 700 + 8, z / 700, 2)), kr[MES]);
    if (kr[DES] > 0) {
      const campo = suave(-0.05, 0.3, n3.octavas(x / 1000 + 4, z / 1000, 2));
      const f = (x * 0.88 + z * 0.47) / 92 + 1.7 * n1.en(x / 300, z / 300 + 6);
      const t = f - Math.floor(f);
      // Cada duna sube despacio por donde sopla el viento y cae de golpe por el otro lado.
      const duna = suave(0, 1, t < 0.72 ? t / 0.72 : (1 - t) / 0.28) * (6.5 + 5 * n2.en(x / 210, z / 210));
      h = mezclar(h, 12 + h * 0.42 + campo * duna, kr[DES]);
    }
    return h;
  }
  /** Lagos, salares y mar: van después de los valles, para que nada los tape. */
  private aguasQuietas(h: number, x: number, z: number): number {
    const { n1, n2 } = this;
    for (const l of this.def.lagos) {
      const d0 = Math.hypot(x - l.x, z - l.z);
      if (d0 > l.radio * 2.2) continue;
      const d = d0 / (l.radio * (1 + 0.2 * n1.en(x / (l.radio * 0.6), z / (l.radio * 0.6))));
      if (l.seco) { h = mezclar(l.nivel + 0.12 * n2.en(x / 9, z / 9), h, suave(0.8, 1.25, d)); continue; }
      const hondo = Math.min(9, 1.6 + l.radio * 0.02);
      const orilla = l.nivel + (d - 1) * l.radio * 0.06;
      if (d < 1) h = l.nivel - hondo * (1 - d * d);
      else h = Math.max(mezclar(orilla, h, suave(1.05, 1.7, d)), l.nivel + Math.min(1.1, (d - 1) * l.radio * 0.06));
      this.kLago = Math.max(this.kLago, 1 - suave(l.radio * 0.02 + 25, l.radio * 0.04 + 80, (d - 1) * l.radio));
      if (d < 1.08) this.lago = l.nivel;
    }
    const m = -x + 300 * n2.octavas(x / 1300 + 1, z / 1300, 2) + 70 * n1.en(x / 210, z / 210);
    const orilla = this.def.mar;
    if (m > orilla - 900) {
      const playa = limitar((orilla - m) * 0.024, -28, 30);
      let k = suave(orilla - 850, orilla - 130, m);
      // Mientras un río baja hacia el mar, sus orillas siguen siendo suyas.
      for (const c of this.r) k *= 1 - limitar(c.nivel / 0.8, 0, 1) * (1 - suave(c.ancho + 9, c.ancho + 60, c.d));
      h = mezclar(h, playa + (playa > 1 ? 0.5 * n1.en(x / 40, z / 40) : 0), k);
    }
    return h;
  }
  /** Grados que suma el paisaje. Se gasta la memoria de `altura`, así que quien la necesite después la vuelve a pedir. */
  clima(x: number, z: number, t: TiempoDef['climas'], salida: { tarde: number; noche: number }): { tarde: number; noche: number } {
    salida.tarde = salida.noche = 0;
    this.ux = NaN;
    if (this.afueras(x, z)) for (let i = 0; i < 4; i++) {
      salida.tarde += t[AFUERAS[i]].tarde * this.kr[i];
      salida.noche += t[AFUERAS[i]].noche * this.kr[i];
    }
    return salida;
  }

  private colocarHitos(): void {
    for (const h of this.def.hitos) {
      if (!('elemento' in h)) continue;
      const c = h as Colocado;
      if (c.tipo === 'cueva') {
        // Busca cerca una ladera con buena pendiente y orienta la boca cuesta abajo.
        let mejor = -1;
        let bx = c.x;
        let bz = c.z;
        let giro = 0;
        for (let ix = -8; ix <= 8; ix++) for (let iz = -8; iz <= 8; iz++) {
          const x = c.x + ix * 18;
          const z = c.z + iz * 18;
          const gx = (this.alturaNatural(x + 9, z) - this.alturaNatural(x - 9, z)) / 18;
          const gz = (this.alturaNatural(x, z + 9) - this.alturaNatural(x, z - 9)) / 18;
          const y = this.alturaNatural(x, z);
          if (this.enRio(x, z, 45) || y < 8) continue;
          const nota = 1 - Math.abs(Math.hypot(gx, gz) - 0.6);
          if (nota > mejor) {
            mejor = nota;
            bx = x;
            bz = z;
            giro = Math.atan2(-gx, -gz);
          }
        }
        this.llanos.push({ x: bx, z: bz, y: this.alturaNatural(bx, bz), r: 10, giro });
        this.colocados.push({ hito: c.id, elemento: c.elemento, x: bx, z: bz, escala: 1, giro });
      } else if (c.tipo === 'agujas') {
        const sitios = [[0, 0, 4.6], [21, 9, 3.6], [-15, 17, 3.2], [8, -21, 3.9], [-24, -9, 2.6]];
        for (const [dx, dz, e] of sitios) {
          this.colocados.push({ hito: c.id, elemento: c.elemento, x: c.x + dx, z: c.z + dz, escala: e, giro: dx });
        }
      } else {
        this.colocados.push({ hito: c.id, elemento: c.elemento, x: c.x, z: c.z, escala: 3.4, giro: 1 });
      }
    }
  }

  /** Números que hay que guardar por punto para reanudar `biomas` y `agua` sin recalcular. */
  get tamFactores(): number {
    return 9 + this.rios.length * 3;
  }

  guardarFactores(out: Float32Array, o: number): void {
    out[o] = this.kMarisma;
    out[o + 1] = this.kColina;
    out[o + 2] = this.kMontana;
    for (let i = 0; i < 4; i++) out[o + 3 + i] = this.kr[i];
    out[o + 7] = this.lago;
    out[o + 8] = this.kLago;
    o += 6;
    for (const c of this.r) {
      out[(o += 3)] = c.d;
      out[o + 1] = c.nivel;
      out[o + 2] = c.ancho;
    }
  }

  cargarFactores(x: number, z: number, f: Float32Array, o: number): void {
    this.ux = x;
    this.uz = z;
    this.kMarisma = f[o];
    this.kColina = f[o + 1];
    this.kMontana = f[o + 2];
    for (let i = 0; i < 4; i++) this.kr[i] = f[o + 3 + i];
    this.lago = f[o + 7];
    this.kLago = f[o + 8];
    o += 6;
    for (const c of this.r) {
      c.d = f[(o += 3)];
      c.nivel = f[o + 1];
      c.ancho = f[o + 2];
    }
  }

  /** Nivel del agua con los factores ya cargados. */
  nivelCargado(): number {
    let n = this.lago;
    for (const c of this.r) if (c.d < c.ancho + 3 && c.nivel > n) n = c.nivel;
    return n;
  }

  private enRio(x: number, z: number, margen: number): boolean {
    const c = vacio();
    return this.rios.some((r) => r.cerca(x, z, c).d < c.ancho + margen);
  }

  /** Superficie del agua en un punto. La marisma y las charcas están a cota 0. */
  agua(x: number, z: number, salida: Agua): Agua {
    this.ux = NaN; // reutiliza los mismos huecos que `alturaNatural`
    salida.nivel = 0;
    if (Math.max(Math.abs(x), Math.abs(z)) > this.def.nucleo) for (const l of this.def.lagos) {
      if (!l.seco && Math.hypot(x - l.x, z - l.z) < l.radio * 1.3) salida.nivel = l.nivel;
    }
    salida.corrienteX = 0;
    salida.corrienteZ = 0;
    for (let i = 0; i < this.rios.length; i++) {
      const c = this.rios[i].cerca(x, z, this.r[i]);
      if (c.d < c.ancho + 3 && c.nivel >= salida.nivel) {
        salida.nivel = c.nivel;
        const v = (0.35 + Math.min(1.1, c.caida * 22)) * (1 - (c.d / (c.ancho + 3)) ** 2);
        salida.corrienteX = c.dx * v;
        salida.corrienteZ = c.dz * v;
      }
    }
    return salida;
  }

  /**
   * Pesos de los biomas (suman 1), en el orden de BIOMAS.
   * `h` y `pendiente` se reciben porque quien llama ya los tiene.
   */
  biomas(x: number, z: number, h: number, pendiente: number, w: Float32Array): Float32Array {
    if (x !== this.ux || z !== this.uz) this.alturaNatural(x, z);
    const { kMarisma, kColina, kMontana } = this;
    let ribera = 0;
    let humedad = 0;
    for (let i = 0; i < this.r.length; i++) {
      const c = this.r[i];
      const n = this.n1.en(x / 130, z / 130 + 20) * 30;
      ribera = Math.max(ribera, 1 - suave(c.ancho + 45, c.ancho + 135, c.d + n));
      humedad = Math.max(humedad, 1 - suave(120, 700, c.d));
    }
    if (this.kLago > 0) {
      ribera = Math.max(ribera, this.kLago * (1 - 0.75 * this.kr[MES]));
      humedad = Math.max(humedad, this.kLago);
    }
    const altura = suave(24, 46, h) * (1 - suave(190, 290, h));
    const mancha = this.n2.octavas(x / 480 + 70, z / 480, 3) + 0.38 * humedad + 0.12 * kColina - 0.1;
    let bosque = suave(-0.06, 0.2, mancha) * altura * (1 - suave(0.75, 1.15, pendiente));
    const montana = Math.max(suave(0.25, 0.7, kMontana) * suave(95, 170, h), suave(210, 300, h));

    let resto = 1;
    w[M] = kMarisma; resto -= w[M];
    w[V] = resto * ribera * (1 - 0.7 * montana); resto -= w[V];
    w[T] = resto * montana; resto -= w[T];
    bosque *= resto; w[B] = bosque; resto -= bosque;
    w[C] = resto * suave(0.15, 0.6, kColina); resto -= w[C];
    w[E] = Math.max(0, resto);
    // Los paisajes de las afueras se quedan con el sitio de los de siempre, menos con riberas, marismas y parte de las cumbres.
    for (let i = 0; i < 4; i++) {
      const k = this.kr[i];
      let suma = 0;
      if (k > 0) for (const [b, q] of CEDEN) {
        const v = w[b] * k * q;
        w[b] -= v;
        suma += v;
      }
      for (let j = 0; j < i; j++) { const v = w[D + j] * k; w[D + j] -= v; suma += v; }
      w[D + i] = suma;
    }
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
}
