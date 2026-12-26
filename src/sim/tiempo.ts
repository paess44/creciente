import type { TiempoDef } from './datos/tipos';

/** Tiempo del juego en días transcurridos desde el equinoccio de primavera del año inicial. */
export class Reloj {
  dias: number;
  constructor(readonly def: TiempoDef, dias?: number) {
    this.dias = dias ?? def.diaInicial + def.horaInicial;
  }
  avanzar(segundosReales: number, velocidad = 1): void {
    this.dias += (segundosReales * velocidad) / this.def.segundosPorDia;
  }
  /** 0 = medianoche, 0,5 = mediodía. */
  get fraccion(): number {
    return this.dias - Math.floor(this.dias);
  }
  set fraccion(f: number) {
    this.dias = Math.floor(this.dias) + f;
  }
  get hora(): number {
    return this.fraccion * 24;
  }
  get anio(): number {
    return Math.floor(this.dias / this.def.diasPorAnio);
  }
  /** Día dentro del año, empezando en 1. */
  get diaDelAnio(): number {
    return Math.floor(this.dias % this.def.diasPorAnio) + 1;
  }
  texto(): string {
    const m = Math.floor(this.hora * 60);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
}

/**
 * Dirección hacia el sol (x = este, y = arriba, z = sur) con la geometría real:
 * latitud, inclinación del eje y hora solar.
 */
export function direccionSol(r: Reloj): [number, number, number] {
  const lat = (r.def.latitud * Math.PI) / 180;
  const dec = ((23.44 * Math.PI) / 180) * Math.sin((2 * Math.PI * (r.dias % r.def.diasPorAnio)) / r.def.diasPorAnio);
  const ah = (r.fraccion - 0.5) * 2 * Math.PI;
  return [
    -Math.cos(dec) * Math.sin(ah),
    Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ah),
    Math.sin(lat) * Math.cos(dec) * Math.cos(ah) - Math.cos(lat) * Math.sin(dec),
  ];
}
