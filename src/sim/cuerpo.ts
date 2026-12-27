import type { TiempoDef } from './datos/tipos';
import { limitar } from './nucleo/mates';

/** Cómo está el personaje. Todo de 0 (fatal) a 100 (perfecto). */
export interface EstadoCuerpo { salud: number; comida: number; agua: number; calor: number; mojado: number }
export const cuerpoSano = (): EstadoCuerpo => ({ salud: 100, comida: 85, agua: 85, calor: 100, mojado: 0 });

export interface Ambiente {
  /** Aire en °C, ya con hora, estación y altura. */
  aire: number;
  /** Grados que suman la ropa, el fuego y el techo. */
  abrigo: number;
  enAgua: boolean;
  /** 0 quieto, 1 a tope. */
  esfuerzo: number;
  descansa: boolean;
}

/** Puntos por segundo. Un día de juego son 20 minutos. */
const GASTO = { comida: 100 / 2000, agua: 100 / 1350 };

/** `clima`: lo que suma el paisaje a media tarde y de madrugada. */
export function temperatura(t: TiempoDef, dias: number, altura: number, clima?: { tarde: number; noche: number }): number {
  const q = t.temperatura;
  const anio = Math.sin((2 * Math.PI * (dias % t.diasPorAnio)) / t.diasPorAnio);
  // Lo más cálido, a media tarde.
  const dia = Math.cos((dias - Math.floor(dias) - 15 / 24) * 2 * Math.PI);
  return q.media + q.estacion * anio + q.dia * dia + q.porMetro * Math.max(0, altura - 20)
    + (clima ? clima.noche + (clima.tarde - clima.noche) * (0.5 + 0.5 * dia) : 0);
}

/** Hambre, sed, frío y heridas. Avisa con tiempo y nunca mata de golpe. */
export class Cuerpo {
  constructor(public e: EstadoCuerpo) {}

  /** Grados que siente, y a qué calor tiende el cuerpo con ellos. */
  sensacion(a: Ambiente): number {
    return a.aire + a.abrigo + a.esfuerzo * 4 - (this.e.mojado / 100) * 8;
  }

  paso(dt: number, a: Ambiente): void {
    const e = this.e;
    const k = 1 + a.esfuerzo * 0.8;
    e.comida = Math.max(0, e.comida - GASTO.comida * k * dt);
    e.agua = Math.max(0, e.agua - GASTO.agua * k * (a.aire > 26 ? 1.4 : 1) * dt);
    e.mojado = a.enAgua ? 100 : Math.max(0, e.mojado - (a.abrigo > 9 ? 4 : 1.1) * dt);
    const meta = limitar((this.sensacion(a) - 1) * 10, 0, 100);
    const paso = (meta > e.calor ? 2.4 : 0.4) * dt;
    e.calor += limitar(meta - e.calor, -paso, paso);

    const mal = (e.comida <= 0 ? 1 : 0) + (e.agua <= 0 ? 1.4 : 0) + (e.calor <= 0 ? 1.4 : 0);
    if (mal) e.salud = Math.max(0, e.salud - 0.3 * mal * dt);
    else if (e.comida > 25 && e.agua > 25 && e.calor > 25) e.salud = Math.min(100, e.salud + (a.descansa ? 1 : 0.22) * dt);
  }

  /** Con hambre, sed o frío no se puede dar todo. */
  get tope(): number {
    const e = this.e;
    return e.comida < 12 || e.agua < 12 || e.calor < 12 ? 55 : 100;
  }

  comer(c: { comida: number; salud?: number }): void {
    this.e.comida = limitar(this.e.comida + c.comida, 0, 100);
    this.e.salud = limitar(this.e.salud + (c.salud ?? 0), 1, 100);
  }
  beber(n: number): void {
    this.e.agua = Math.min(100, this.e.agua + n);
  }
  herir(n: number): void {
    this.e.salud = Math.max(0, this.e.salud - n);
  }
  /** Una noche de sueño. */
  dormir(comodo: number): void {
    const e = this.e;
    e.comida = Math.max(8, e.comida - 14);
    e.agua = Math.max(8, e.agua - 18);
    e.salud = Math.min(100, e.salud + 20 + comodo * 30);
    e.calor = Math.max(e.calor, 45 + comodo * 55);
    e.mojado = 0;
  }
}
