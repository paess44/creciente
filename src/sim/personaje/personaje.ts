import type { Agua } from '../mundo/generador';
import type { Entorno } from '../mundo/obstaculos';
import { acercar, acercarAngulo, limitar } from '../nucleo/mates';

export type Modo = 'suelo' | 'aire' | 'trepar' | 'resbalar' | 'nadar' | 'descansar';

/** Órdenes de un instante. La dirección ya viene en coordenadas del mundo. */
export interface Ordenes {
  x: number;
  z: number;
  /** 0 a 1: cuánto se ha empujado el joystick. */
  fuerza: number;
  esprintar: boolean;
  saltar: boolean;
}
export const SIN_ORDENES: Ordenes = { x: 0, z: 0, fuerza: 0, esprintar: false, saltar: false };

/** Ajustes de movimiento. Velocidades en m/s, energía en puntos por segundo (máximo 100). */
export const AJUSTES = {
  andar: 1.9, trotar: 4.8, esprintar: 7.6, agachado: 1.5,
  trepar: 1.75, nadar: 1.7, nadarFuerte: 2.8, resbalar: 6.5,
  aceleracion: 11, frenado: 14, controlAire: 2.2,
  gravedad: 17, salto: 6.1, escalon: 0.55,
  /** Tangente de la pendiente a partir de la que hay que usar las manos (≈43°) y soltarse (≈37°). */
  pendTrepar: 0.93, pendAndar: 0.75,
  /** Pared demasiado vertical para agarrarse (≈79°). */
  pendMuro: 5,
  /** Hasta aquí (≈65°) se puede descansar agarrado; más vertical, los brazos se cansan. */
  pendReposo: 2.2,
  flota: 1.22, vado: 1.32, radio: 0.32,
  gasto: { esprintar: 5.5, trepar: 3.6, colgado: 1.5, nadar: 0.9, nadarFuerte: 6, salto: 4 },
  recupera: { agarrado: 9, parado: 15, andando: 8, trotando: 3, descansando: 34 },
};

export interface EstadoPersonaje {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rumbo: number;
  modo: Modo;
  agachado: boolean;
  energia: number;
  /** Se quedó sin fuerzas: no puede esprintar hasta recuperar un poco. */
  agotado: boolean;
}

export const estadoInicial = (x: number, y: number, z: number, rumbo: number): EstadoPersonaje => ({
  x, y, z, vx: 0, vy: 0, vz: 0, rumbo, modo: 'aire', agachado: false, energia: 100, agotado: false,
});

/** Movimiento del personaje a paso fijo. No sabe nada de pantallas ni de Three.js. */
export class Personaje {
  /** Pendiente bajo los pies, profundidad del agua y altura de la última caída: para animar. */
  pendiente = 0;
  profundidad = 0;
  /** Velocidad vertical del último aterrizaje, se consume al animar. */
  impacto = 0;
  /** Lo ligero que anda: 1 es lo normal. */
  brio = 1;
  private ag: Agua = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
  private soltado = 0;
  private salto = 0;
  private coyote = 0;

  constructor(public e: EstadoPersonaje, private entorno: Entorno, private limite: number) {}

  /** Acciones de movimiento posibles ahora mismo, la más útil primero. */
  acciones(): AccionMovimiento[] {
    const { modo } = this.e;
    if (modo === 'trepar') return ['soltarse'];
    if (modo === 'descansar') return ['levantarse', 'otear'];
    if (modo === 'suelo' && this.profundidad < 0.3) return ['descansar', 'otear'];
    return [];
  }

  hacer(a: AccionMovimiento): void {
    if (a === 'soltarse') {
      this.soltado = 0.8;
      this.e.modo = 'resbalar';
    } else if (a === 'descansar') this.e.modo = 'descansar';
    else if (a === 'levantarse') this.e.modo = 'suelo';
  }

  paso(o: Ordenes, dt: number): void {
    const e = this.e;
    const A = AJUSTES;
    const W = this.entorno;
    this.soltado = Math.max(0, this.soltado - dt);
    // Un toque de salto un poco antes de tocar suelo también vale.
    this.salto = o.saltar ? 0.14 : Math.max(0, this.salto - dt);

    const s = 0.45;
    const g = W.apoyo(e.x, e.z, e.y);
    const gx = (W.apoyo(e.x + s, e.z, e.y) - W.apoyo(e.x - s, e.z, e.y)) / (2 * s);
    const gz = (W.apoyo(e.x, e.z + s, e.y) - W.apoyo(e.x, e.z - s, e.y)) / (2 * s);
    const pend = Math.hypot(gx, gz);
    this.pendiente = pend;
    W.agua(e.x, e.z, this.ag);
    const prof = this.ag.nivel - g;
    this.profundidad = Math.max(0, prof);

    const fuerza = limitar(o.fuerza, 0, 1);
    const mueve = fuerza > 0.05;
    // Pendiente en la dirección en la que se quiere ir (positiva = cuesta arriba).
    const hacia = mueve ? gx * o.x + gz * o.z : 0;

    // ── Cambios de modo ──
    const flotando = prof > A.vado && e.y <= this.ag.nivel - A.flota + 0.25;
    if (flotando) {
      e.modo = 'nadar';
      e.agachado = false;
    } else if (e.modo === 'nadar') e.modo = e.y > g + A.escalon ? 'aire' : 'suelo';

    if (e.modo === 'descansar' && (mueve || this.salto > 0)) e.modo = 'suelo';
    if (e.modo === 'suelo' && e.y > g + A.escalon) {
      e.modo = 'aire';
      this.coyote = 0.12;
    }
    if (e.modo === 'suelo' && pend > A.pendTrepar && (hacia > 0.3 || pend > A.pendTrepar * 1.35)) {
      e.modo = pend <= A.pendReposo || (e.energia > 3 && !e.agotado) ? 'trepar' : 'resbalar';
      e.agachado = false;
    }
    if (e.modo === 'trepar') {
      if (pend < A.pendAndar) e.modo = 'suelo';
      // Sin fuerzas en una ladera se recupera el aliento agarrado; en una pared se cae.
      else if (e.energia <= 0 && pend > A.pendReposo) e.modo = 'resbalar';
    }
    if (e.modo === 'resbalar') {
      if (pend < A.pendAndar) e.modo = 'suelo';
      else if (this.soltado === 0 && mueve && e.energia > 14) e.modo = 'trepar';
    }

    // ── Velocidad deseada ──
    let vel = 0;
    let ax = A.aceleracion;
    let gasto = 0;
    if (e.modo === 'suelo') {
      const esprinta = o.esprintar && mueve && !e.agotado && !e.agachado;
      if (mueve) {
        if (e.agachado) vel = A.agachado * Math.max(0.5, fuerza);
        else if (esprinta) vel = A.esprintar;
        else vel = fuerza < 0.62 ? A.andar * (0.45 + 0.9 * fuerza) : A.trotar * (0.55 + 0.45 * ((fuerza - 0.62) / 0.38));
        vel *= hacia > 0 ? 1 / (1 + 0.75 * hacia) : 1 / (1 + 0.25 * Math.max(0, -hacia - 0.4));
        vel *= (1 - 0.52 * limitar(prof / A.vado, 0, 1)) * this.brio;
      }
      gasto = esprinta ? A.gasto.esprintar * (1 + Math.max(0, hacia))
        : !mueve ? -A.recupera.parado : fuerza < 0.62 || e.agachado ? -A.recupera.andando : -A.recupera.trotando;
      if (!mueve) ax = A.frenado;
    } else if (e.modo === 'trepar') {
      const sinAliento = e.agotado && pend <= A.pendReposo;
      vel = sinAliento ? 0 : (A.trepar * fuerza * (hacia > 0 ? 1 : 1.35)) / Math.sqrt(1 + (mueve ? hacia * hacia : 0));
      gasto = mueve && !sinAliento ? A.gasto.trepar : pend <= A.pendReposo ? -A.recupera.agarrado : A.gasto.colgado;
      ax = 16;
    } else if (e.modo === 'nadar') {
      const fuerte = o.esprintar && mueve && !e.agotado;
      vel = fuerza * (fuerte ? A.nadarFuerte : e.energia <= 0 ? A.nadar * 0.6 : A.nadar);
      gasto = fuerte ? A.gasto.nadarFuerte : mueve ? A.gasto.nadar : -2;
      ax = 3.2;
    } else if (e.modo === 'aire') {
      vel = fuerza * (o.esprintar ? A.esprintar : A.trotar);
      ax = mueve ? A.controlAire : 0.15;
    } else if (e.modo === 'descansar') gasto = -A.recupera.descansando;

    let tx = o.x * vel;
    let tz = o.z * vel;
    if (e.modo === 'nadar') {
      tx += this.ag.corrienteX;
      tz += this.ag.corrienteZ;
    } else if (e.modo === 'resbalar') {
      tx = (-gx / (pend || 1)) * A.resbalar * 0.75 + o.x * fuerza * 1.5;
      tz = (-gz / (pend || 1)) * A.resbalar * 0.75 + o.z * fuerza * 1.5;
      ax = 4;
      gasto = -3;
    }
    e.vx = acercar(e.vx, tx, ax, dt);
    e.vz = acercar(e.vz, tz, ax, dt);

    e.energia = limitar(e.energia - gasto * dt, 0, 100);
    if (e.energia <= 0) e.agotado = true;
    else if (e.energia > 22) e.agotado = false;

    // ── Salto ──
    this.coyote = Math.max(0, this.coyote - dt);
    const puede = e.modo === 'suelo' || e.modo === 'trepar' || (e.modo === 'aire' && this.coyote > 0);
    if (this.salto > 0 && puede && e.energia > A.gasto.salto && W.techo(e.x, e.z, e.y) > e.y + 2.4) {
      if (e.modo === 'trepar') {
        // Desde la pared se salta hacia fuera.
        e.vx -= (gx / (pend || 1)) * 3.2;
        e.vz -= (gz / (pend || 1)) * 3.2;
      }
      e.vy = A.salto * (1 - 0.4 * limitar(prof / A.vado, 0, 1));
      e.y += 0.02;
      e.modo = 'aire';
      e.agachado = false;
      e.energia -= A.gasto.salto;
      this.salto = 0;
      this.coyote = 0;
    }

    this.mover(dt);

    // ── Apoyo vertical ──
    const suelo = W.apoyo(e.x, e.z, e.y);
    if (e.modo === 'aire') {
      e.vy = Math.max(-32, e.vy - A.gravedad * dt);
      e.y += e.vy * dt;
      const cabeza = W.techo(e.x, e.z, e.y) - 1.75;
      if (e.y > cabeza && e.vy > 0) {
        e.y = Math.max(suelo, cabeza);
        e.vy = 0;
      }
      W.agua(e.x, e.z, this.ag);
      const hondo = this.ag.nivel - suelo;
      if (hondo > A.vado && e.y <= this.ag.nivel - A.flota) {
        this.impacto = -e.vy;
        e.vy *= 0.25;
        e.modo = 'nadar';
      } else if (e.y <= suelo) {
        this.impacto = -e.vy;
        e.y = suelo;
        e.vy = 0;
        e.modo = 'suelo';
      }
    } else if (e.modo === 'nadar') {
      const nivel = this.ag.nivel - A.flota;
      e.y = Math.max(suelo, acercar(e.y, nivel, 6, dt));
      e.vy = 0;
    } else {
      // Pegado al suelo; al bajar bordillos se acompaña la caída y solo entonces se vuela.
      if (suelo >= e.y || e.y - suelo < (e.modo === 'suelo' ? A.escalon : 0.7)) e.y = suelo;
      // Trepando se puede acabar en el vacío al pasar un canto: se cae, no se aparece abajo.
      else if (e.modo === 'trepar' || e.modo === 'resbalar') e.modo = 'aire';
      e.vy = 0;
    }

    // ── Rumbo ──
    if (e.modo === 'trepar') e.rumbo = acercarAngulo(e.rumbo, Math.atan2(gx, gz), 9, dt);
    else if (e.modo === 'resbalar') e.rumbo = acercarAngulo(e.rumbo, Math.atan2(gx, gz), 5, dt);
    else if (mueve && e.modo !== 'descansar') e.rumbo = acercarAngulo(e.rumbo, Math.atan2(o.x, o.z), e.modo === 'nadar' ? 5 : 11, dt);
  }

  /** Desplaza en horizontal, sin atravesar paredes ni troncos ni salir del mundo. */
  private mover(dt: number): void {
    const e = this.e;
    const W = this.entorno;
    const R = AJUSTES.radio;
    let dx = e.vx * dt;
    let dz = e.vz * dt;
    const l = Math.hypot(dx, dz);
    if (l > 1e-7) {
      const ux = dx / l;
      const uz = dz / l;
      const enAire = e.modo === 'aire';
      const base = enAire ? e.y + 0.35 : e.y;
      const sube = W.apoyo(e.x + ux * (l + R), e.z + uz * (l + R), e.y) - base;
      const tope = enAire ? 0.35 : AJUSTES.pendMuro * (l + R);
      if (sube > tope) {
        // Pared: se conserva solo la parte del movimiento que va a lo largo.
        const s = 0.3;
        const px = e.x + ux * R;
        const pz = e.z + uz * R;
        const nx = W.apoyo(px + s, pz, e.y) - W.apoyo(px - s, pz, e.y);
        const nz = W.apoyo(px, pz + s, e.y) - W.apoyo(px, pz - s, e.y);
        const nl = Math.hypot(nx, nz) || 1;
        const contra = Math.max(0, (dx * nx + dz * nz) / nl);
        dx -= (nx / nl) * contra;
        dz -= (nz / nl) * contra;
        const l2 = Math.hypot(dx, dz);
        if (l2 < 1e-6 || W.apoyo(e.x + dx, e.z + dz, e.y) - base > Math.max(0.35, AJUSTES.pendMuro * l2)) {
          dx = 0;
          dz = 0;
        }
        e.vx = dx / dt;
        e.vz = dz / dt;
      }
    }
    const p = { x: e.x + dx, z: e.z + dz };
    W.separar(p, R);
    e.x = limitar(p.x, -this.limite, this.limite);
    e.z = limitar(p.z, -this.limite, this.limite);
  }

  /** Verdadero si empuja contra el borde del territorio. */
  get enElBorde(): boolean {
    return Math.max(Math.abs(this.e.x), Math.abs(this.e.z)) > this.limite - 0.5;
  }
}

export type AccionMovimiento = 'descansar' | 'levantarse' | 'soltarse' | 'otear';
