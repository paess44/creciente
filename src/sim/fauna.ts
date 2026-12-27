import type { AnimalDef, BiomaId } from './datos/tipos';
import type { Agua } from './mundo/generador';
import { crearAzar, hashEnteros } from './nucleo/azar';
import { acercar, acercarAngulo, limitar, normalizarAngulo } from './nucleo/mates';

export type EstadoAnimal = 'pasta' | 'alerta' | 'huye' | 'acecha' | 'avisa' | 'embiste' | 'muerto';

export interface Animal {
  id: number;
  def: AnimalDef;
  /** Zona de la que sale: ahí se apunta si se caza. */
  zona: string;
  x: number; y: number; z: number; rumbo: number;
  /** Posición anterior, para dibujar entre pasos. */
  ax: number; ay: number; az: number; ar: number;
  escala: number;
  vel: number;
  fase: number;
  vida: number;
  estado: EstadoAnimal;
  /** Segundos que lleva o que le quedan en el estado. */
  t: number;
  meta: number;
  casa: { x: number; z: number };
  /** Sacudida al recibir un golpe, de 1 a 0. */
  golpe: number;
}

/** Quién anda cerca, tal como lo notan los animales. */
export interface Intruso {
  x: number; y: number; z: number;
  velocidad: number;
  agachado: boolean;
  /** No se le puede atacar: nada, trepa o está a cubierto junto al fuego. */
  aSalvo: boolean;
  /** Hoguera que lo protege. */
  fuego?: { x: number; z: number };
}

const NADIE: Intruso = { x: 1e6, y: 0, z: 1e6, velocidad: 0, agachado: false, aSalvo: true };

export interface MundoAnimal {
  apoyo(x: number, z: number, y: number): number;
  agua(x: number, z: number, salida: Agua): Agua;
  separar(p: { x: number; z: number }, radio: number): void;
  bioma(x: number, z: number): BiomaId;
}

/** Piezas cazadas por zona: cuántas y hasta qué día se notan. */
export type Cazados = Record<string, [cuantas: number, hasta: number]>;

const ZONA = 150;
const APARECE = 165;
const DESAPARECE = 215;
const MAXIMO = 56;
/** Días que una manada se queda en el mismo sitio. */
const MUDANZA = 1.5;

/** Los animales de alrededor. Lejos no existen: salen siempre de la semilla, la zona y el día. */
export class Fauna {
  readonly vivos: Animal[] = [];
  private zonas = new Map<string, { ids: Set<number>; dia: boolean }>();
  private sig = 1;
  private revisa = 0;
  private ag: Agua = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
  /** Ha mordido o embestido a alguien. */
  alHerir: (a: Animal, quien: Intruso) => void = () => {};
  alAvisar: (a: Animal) => void = () => {};

  constructor(
    private defs: AnimalDef[], private semilla: number, private mundo: MundoAnimal, readonly cazados: Cazados,
    private dias: () => number, private limite: number, private azar: () => number,
  ) {}

  vaciar(): void {
    this.vivos.length = 0;
    this.zonas.clear();
    this.revisa = 0;
  }

  private get noche(): boolean {
    const f = this.dias() % 1;
    return f < 0.22 || f > 0.82;
  }

  /** Crea las manadas que tocan y olvida las que quedan lejos. */
  private poblar(q: Intruso): void {
    const noche = this.noche;
    for (let i = this.vivos.length - 1; i >= 0; i--) {
      const a = this.vivos[i];
      const d = Math.hypot(a.x - q.x, a.z - q.z);
      const fuera = d > DESAPARECE || (a.estado === 'muerto' && a.t > 900) || (a.def.activo === 'noche' && !noche && d > 45 && a.estado !== 'muerto');
      if (fuera) this.vivos.splice(i, 1);
    }
    const turno = Math.floor(this.dias() / MUDANZA);
    const cx0 = Math.floor(q.x / ZONA), cz0 = Math.floor(q.z / ZONA);
    for (const k of this.zonas.keys()) {
      const [x, z] = k.split(',').map(Number);
      if (Math.abs(x - cx0) > 2 || Math.abs(z - cz0) > 2) this.zonas.delete(k);
    }
    for (let cx = cx0 - 1; cx <= cx0 + 1; cx++) for (let cz = cz0 - 1; cz <= cz0 + 1; cz++) for (const deNoche of [false, true]) {
      const k = `${cx},${cz},${deNoche ? 'n' : 'd'},${turno}`;
      if (this.zonas.has(k) || deNoche !== noche && deNoche) continue;
      const r = crearAzar(hashEnteros(this.semilla, cx * 2 + (deNoche ? 1 : 0), cz, turno));
      const x = (cx + 0.15 + r() * 0.7) * ZONA, z = (cz + 0.15 + r() * 0.7) * ZONA;
      const d = Math.hypot(x - q.x, z - q.z);
      if (d > APARECE) continue;
      this.zonas.set(k, { ids: new Set(), dia: !deNoche });
      // Nada aparece de la nada delante de las narices.
      if (d < 38 || this.vivos.length > MAXIMO || Math.max(Math.abs(x), Math.abs(z)) > this.limite) continue;
      const bioma = this.mundo.bioma(x, z);
      const caben = this.defs.filter((a) => (a.activo === 'noche') === deNoche && a.densidad[bioma]);
      let suerte = r() * Math.max(deNoche ? 3.6 : 7, caben.reduce((s, a) => s + a.densidad[bioma]!, 0));
      const def = caben.find((a) => (suerte -= a.densidad[bioma]!) < 0);
      if (!def || !this.firme(x, z, def)) continue;
      const zona = `${def.id}:${cx},${cz}`;
      const c = this.cazados[zona];
      const faltan = c && c[1] > this.dias() ? c[0] : 0;
      const n = Math.round(def.manada[0] + (def.manada[1] - def.manada[0]) * r()) - faltan;
      for (let i = 0; i < n; i++) {
        const g = r() * 6.28, lejos = i ? 2.5 + r() * 9 : 0;
        const ax = x + Math.sin(g) * lejos, az = z + Math.cos(g) * lejos;
        if (this.firme(ax, az, def)) this.nacer(def, ax, az, r() * 6.28, zona, 0.86 + r() * 0.24);
      }
    }
  }

  /** Pone un animal concreto. También sirve a las pruebas. */
  nacer(def: AnimalDef, x: number, z: number, rumbo = 0, zona = '', escala = 1): Animal {
    const y = this.mundo.apoyo(x, z, 1e4);
    const a: Animal = {
      id: this.sig++, def, zona, x, y, z, rumbo, ax: x, ay: y, az: z, ar: rumbo, escala, vel: 0, fase: this.azar() * 6,
      vida: def.vida, estado: 'pasta', t: this.azar() * 4, meta: rumbo, casa: { x, z }, golpe: 0,
    };
    this.vivos.push(a);
    return a;
  }

  private firme(x: number, z: number, def: AnimalDef): boolean {
    const h = this.mundo.apoyo(x, z, 1e4);
    if (this.mundo.agua(x, z, this.ag).nivel - h > 0.25) return false;
    const p = Math.hypot(this.mundo.apoyo(x + 1, z, 1e4) - h, this.mundo.apoyo(x, z + 1, 1e4) - h);
    return p < (def.trepa ?? 0.9);
  }

  /** Cuántos metros alcanza a notar a este intruso. */
  alcanceDe(a: Animal, q: Intruso): number {
    const v = q.velocidad;
    let k = v < 0.3 ? 0.5 : v < 2.6 ? 0.8 : v < 6 ? 1.1 : 1.4;
    if (q.agachado) k *= 0.42;
    // Por la espalda se entera más tarde.
    if (Math.abs(normalizarAngulo(Math.atan2(q.x - a.x, q.z - a.z) - a.rumbo)) > 2) k *= 0.62;
    return a.def.ve * k * (this.noche ? 0.8 : 1);
  }

  /** `centro`: alrededor de qué punto existen los animales. Cada uno reacciona a quien tenga más cerca. */
  paso(dt: number, centro: Intruso, gente: Intruso[] = [centro]): void {
    this.revisa -= dt;
    if (this.revisa <= 0) {
      this.revisa = 0.8;
      this.poblar(centro);
    }
    for (const a of this.vivos) {
      a.ax = a.x; a.ay = a.y; a.az = a.z; a.ar = a.rumbo;
      a.golpe = Math.max(0, a.golpe - dt * 3);
      if (a.estado === 'muerto') { a.t += dt; a.vel = 0; continue; }
      let q = NADIE, d0 = Infinity;
      for (const g of gente) {
        const d = (g.x - a.x) ** 2 + (g.z - a.z) ** 2;
        if (d < d0) { d0 = d; q = g; }
      }
      this.pensar(a, dt, q);
      this.mover(a, dt);
    }
  }

  private cambiar(a: Animal, e: EstadoAnimal, t = 0): void {
    a.estado = e;
    a.t = t;
  }

  private espantar(a: Animal, q: { x: number; z: number }): void {
    this.cambiar(a, 'huye', 4 + this.azar() * 2.5);
    a.meta = Math.atan2(a.x - q.x, a.z - q.z) + (this.azar() - 0.5) * 0.7;
  }
  private avisarManada(a: Animal, q: { x: number; z: number }): void {
    for (const b of this.vivos) {
      if (b.def === a.def && b.estado !== 'muerto' && b.estado !== 'huye' && Math.hypot(b.x - a.x, b.z - a.z) < 28) this.espantar(b, q);
    }
  }

  private pensar(a: Animal, dt: number, q: Intruso): void {
    const d = Math.hypot(q.x - a.x, q.z - a.z);
    const hacia = Math.atan2(q.x - a.x, q.z - a.z);
    const c = a.def.caracter;
    const herido = 0.6 + 0.4 * (a.vida / a.def.vida);
    a.t -= dt;
    let quiere = 0;
    let giro = 2.5;
    if (a.estado === 'pasta' || a.estado === 'alerta') {
      const ve = this.alcanceDe(a, q);
      if (c === 'huye' && d < ve * 0.72) { this.espantar(a, q); this.avisarManada(a, q); return; }
      if (c === 'embiste' && d < a.def.enfado! * (q.agachado ? 0.6 : 1) && !q.aSalvo) { this.cambiar(a, 'avisa', 1.1); this.alAvisar(a); return; }
      if (c === 'caza' && d < a.def.enfado! && d < ve * 1.3) { this.cambiar(a, 'acecha', 2.5 + this.azar() * 3); this.alAvisar(a); return; }
      if (d < ve) {
        // Levanta la cabeza y mira.
        if (a.estado === 'pasta') this.cambiar(a, 'alerta');
        a.meta = hacia;
        giro = 5;
      } else {
        if (a.estado === 'alerta' && a.t < -2.5) this.cambiar(a, 'pasta', 1);
        if (a.estado === 'pasta') {
          if (a.t < -4) {
            a.t = 1 + this.azar() * 5;
            const vuelve = Math.hypot(a.x - a.casa.x, a.z - a.casa.z) > 16;
            a.meta = vuelve ? Math.atan2(a.casa.x - a.x, a.casa.z - a.z) : this.azar() * 6.28;
          }
          // Ratos de andar y ratos de comer.
          if (a.t > 0) quiere = a.def.andar * 0.7;
        }
      }
    } else if (a.estado === 'huye') {
      quiere = a.def.correr * herido;
      giro = 6;
      if (d < 12) a.meta = Math.atan2(a.x - q.x, a.z - q.z);
      if (a.t <= 0 && d > a.def.ve * 1.5) {
        a.casa = { x: a.x, z: a.z };
        this.cambiar(a, 'alerta', 0);
      }
    } else if (a.estado === 'avisa') {
      // Se encara y escarba: es el momento de apartarse.
      a.meta = hacia;
      giro = 9;
      if (d > a.def.enfado! * 2.4) this.cambiar(a, 'pasta', 0);
      else if (a.t <= 0) { this.cambiar(a, 'embiste', 2.2); a.meta = hacia; }
    } else if (a.estado === 'embiste') {
      quiere = a.def.correr * herido;
      // Va lanzado: corrige poco, así que se le puede esquivar.
      giro = c === 'caza' ? 5 : 1.5;
      if (a.t > 1.2) a.meta = hacia;
      const toca = 0.75 + a.def.forma.largo * 0.45 * a.escala;
      if (d < toca && Math.abs(q.y - a.y) < 1.6 && !q.aSalvo) {
        this.alHerir(a, q);
        this.cambiar(a, c === 'caza' ? 'acecha' : 'huye', c === 'caza' ? 3 + this.azar() * 3 : 2.5);
        if (c !== 'caza') a.meta = a.rumbo;
      } else if (a.t <= 0 || q.aSalvo) this.cambiar(a, c === 'caza' ? 'acecha' : d < a.def.enfado! * 1.6 ? 'avisa' : 'pasta', c === 'caza' ? 2 + this.azar() * 3 : 1.4);
    } else if (a.estado === 'acecha') {
      const f = q.fuego;
      const radio = f ? 15 : 8.5;
      const cx = f?.x ?? q.x, cz = f?.z ?? q.z;
      const dc = Math.hypot(cx - a.x, cz - a.z);
      const lado = a.id % 2 ? 1 : -1;
      // Da vueltas alrededor, acercándose o alejándose hasta su distancia.
      a.meta = Math.atan2(cx - a.x, cz - a.z) + lado * limitar(Math.PI / 2 + (radio - dc) * 0.22, 0.25, 2.7);
      quiere = dc > radio * 1.8 ? a.def.correr * 0.8 : a.def.andar * 1.9;
      giro = 6;
      const quedan = this.vivos.filter((b) => b.def === a.def && b.estado !== 'muerto' && Math.hypot(b.x - a.x, b.z - a.z) < 40).length;
      if (a.vida < a.def.vida * 0.45 || (quedan === 1 && a.def.manada[1] > 1 && a.vida < a.def.vida)) this.espantar(a, q);
      else if (d > a.def.enfado! * 2.4) this.cambiar(a, 'pasta', 0);
      else if (a.t <= 0) {
        if (f || q.aSalvo) a.t = 2;
        else this.cambiar(a, 'embiste', 2);
      }
    }
    a.rumbo = acercarAngulo(a.rumbo, a.meta, giro, dt);
    a.vel = acercar(a.vel, quiere, quiere > a.vel ? 4 : 6, dt);
  }

  private mover(a: Animal, dt: number): void {
    if (a.vel < 0.05) return;
    const W = this.mundo;
    a.fase += (a.vel * dt * 6.28) / (a.def.forma.alto * a.escala * (1.1 + a.vel * 0.22));
    const l = a.vel * dt;
    // Tantea por delante; si hay agua, barranco o borde, tuerce hacia el lado que tiene paso.
    const libre = (g: number) => {
      const s = 0.8 + a.vel * 0.16;
      const x = a.x + Math.sin(g) * s, z = a.z + Math.cos(g) * s;
      if (Math.max(Math.abs(x), Math.abs(z)) > this.limite) return false;
      const h = W.apoyo(x, z, a.y + 0.5);
      return Math.abs(h - a.y) < s * (a.def.trepa ?? 0.9) && W.agua(x, z, this.ag).nivel - h < 0.45 * a.def.forma.alto + 0.1;
    };
    if (!libre(a.rumbo)) {
      const lado = a.id % 2 ? 1 : -1;
      const g = [0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI].map((x) => a.rumbo + x * lado).find(libre);
      if (g === undefined) { a.vel = 0; return; }
      a.rumbo = a.meta = g;
    }
    const p = { x: a.x + Math.sin(a.rumbo) * l, z: a.z + Math.cos(a.rumbo) * l };
    W.separar(p, a.def.forma.ancho * a.escala * 0.8);
    a.x = p.x;
    a.z = p.z;
    a.y = acercar(a.y, W.apoyo(p.x, p.z, a.y + 0.5), 18, dt);
  }

  /** Recibe un golpe. Devuelve si ha muerto. */
  herir(a: Animal, dano: number, desde: { x: number; z: number }): boolean {
    if (a.estado === 'muerto') return false;
    // Pillado por sorpresa, el golpe es mucho mejor.
    a.vida -= dano * (a.estado === 'pasta' ? 1.6 : 1);
    a.golpe = 1;
    if (a.vida <= 0) {
      a.vida = 0;
      this.cambiar(a, 'muerto', 0);
      if (a.zona) {
        const c = this.cazados[a.zona];
        const antes = c && c[1] > this.dias() ? c[0] : 0;
        this.cazados[a.zona] = [antes + 1, Math.round((this.dias() + a.def.vuelve) * 100) / 100];
      }
      this.avisarManada(a, desde);
      return true;
    }
    if (a.def.caracter === 'huye') { this.espantar(a, desde); this.avisarManada(a, desde); }
    else if (a.def.caracter === 'embiste' && a.estado !== 'embiste') this.cambiar(a, 'avisa', 0.55);
    else if (a.estado === 'pasta' || a.estado === 'alerta') this.cambiar(a, 'acecha', 1);
    return false;
  }

  quitar(a: Animal): void {
    const i = this.vivos.indexOf(a);
    if (i >= 0) this.vivos.splice(i, 1);
  }

  /** Olvida las zonas que ya se han recuperado. */
  limpiar(): void {
    for (const [k, c] of Object.entries(this.cazados)) if (c[1] <= this.dias()) delete this.cazados[k];
  }
}
