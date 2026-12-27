import type { Objeto, TipoLugar } from './datos/tipos';

/** Algo montado en el suelo. En una hoguera, `hasta` es el día en que se apaga; `guarda` es lo que hay dentro. */
export interface Lugar { tipo: TipoLugar; x: number; y: number; z: number; giro: number; hasta: number; guarda?: Objeto[]; dato?: DatoLugar }
/** Lo que hay que recordar de cada invento: agua que queda, lo limpia que está una zanja, cómo va el sembrado… */
export interface DatoLugar { quien?: string; agua?: number; limpia?: number; cauce?: [number, number, number][]; hondo?: number; fase?: 'tierra' | 'sembrado' | 'maduro'; crece?: number; riego?: number; n?: number }

export const LUGARES: Record<TipoLugar, { nombre: string; texto: string; radio: number; duraDias: number; max: number; guarda?: { kg: number; litros: number; ritmo: number } }> = {
  hoguera: { nombre: 'Hoguera', texto: 'Da calor y luz, asa la carne y espanta a las fieras.', radio: 5, duraDias: 0.3, max: 12 },
  cama: { nombre: 'Cama de hierba', texto: 'Para dormir y despertar mejor.', radio: 2.4, duraDias: 40, max: 6 },
  choza: { nombre: 'Choza de ramas', texto: 'Dentro no pasas frío.', radio: 1.9, duraDias: 60, max: 10 },
  // `ritmo`: lo deprisa que se pasa dentro la comida; al aire es 1.
  cesto: { nombre: 'Cesto grande', texto: 'Guarda 40 kilos de lo que sea.', radio: 0.6, duraDias: 9999, max: 8, guarda: { kg: 40, litros: 60, ritmo: 0.85 } },
  hoyo: { nombre: 'Hoyo con tapa', texto: 'Guarda 90 kilos y conserva la comida más del doble de tiempo.', radio: 0.7, duraDias: 9999, max: 6, guarda: { kg: 90, litros: 120, ritmo: 0.4 } },
  granero: { nombre: 'Granero en alto', texto: 'Guarda 220 kilos y casi nada se pasa.', radio: 1.6, duraDias: 9999, max: 2, guarda: { kg: 220, litros: 420, ritmo: 0.15 } },
  odres: { nombre: 'Odres', texto: 'Agua fresca junto al fuego.', radio: 0.7, duraDias: 9999, max: 2 },
  pozo: { nombre: 'Pozo', texto: 'Agua junto a casa todo el año.', radio: 1, duraDias: 9999, max: 3 },
  balsa: { nombre: 'Balsa', texto: 'Guarda el agua de la lluvia.', radio: 2.5, duraDias: 9999, max: 2 },
  zanja: { nombre: 'Zanja de agua', texto: 'Trae agua del río sin que nadie la cargue.', radio: 0.8, duraDias: 9999, max: 3 },
  huerto: { nombre: 'Sembrado', texto: 'Se siembra en otoño y se siega en primavera.', radio: 3.4, duraDias: 9999, max: 2 },
  trampas: { nombre: 'Lazos', texto: 'Cazan liebres mientras se hace otra cosa.', radio: 1.5, duraDias: 9999, max: 2 },
  secadero: { nombre: 'Secadero', texto: 'La carne y el pescado aguantan mucho más.', radio: 1.1, duraDias: 9999, max: 2 },
  lenera: { nombre: 'Leñera', texto: 'Leña seca: el fuego gasta menos.', radio: 1.2, duraDias: 9999, max: 1 },
  cantera: { nombre: 'Cantera', texto: 'Buena piedra sin andar buscándola.', radio: 1.6, duraDias: 9999, max: 2 },
  tumba: { nombre: 'Tumba', texto: 'Piedras puestas con cuidado.', radio: 0.6, duraDias: 9999, max: 60 },
};
/** Días de fuego que admite una hoguera. */
export const FUEGO_MAX = 0.9;
/** Un rato después de apagarse quedan brasas que prenden solas. */
export const BRASAS = 0.35;

export class Lugares {
  constructor(readonly lista: Lugar[], private dias: () => number) {}

  arde(l: Lugar): boolean {
    return l.tipo === 'hoguera' && l.hasta > this.dias();
  }
  /** 0 apagada, 1 bien cargada. */
  llama(l: Lugar): number {
    return this.arde(l) ? Math.min(1, 0.35 + (l.hasta - this.dias()) * 2.2) : 0;
  }

  poner(tipo: TipoLugar, x: number, y: number, z: number, giro: number): Lugar {
    const l = { tipo, x, y, z, giro, hasta: this.dias() + LUGARES[tipo].duraDias };
    this.lista.push(l);
    const iguales = this.lista.filter((q) => q.tipo === tipo);
    if (iguales.length > LUGARES[tipo].max) this.lista.splice(this.lista.indexOf(iguales[0]), 1);
    return l;
  }

  /** Lo que ya se ha deshecho: ceniza vieja, chozas caídas. */
  limpiar(): void {
    for (let i = this.lista.length - 1; i >= 0; i--) {
      const l = this.lista[i];
      if (l.hasta + (l.tipo === 'hoguera' ? 3 : 0) < this.dias()) this.lista.splice(i, 1);
    }
  }

  /** Sitios de guardar al alcance, el más cercano primero. */
  guardar(x: number, z: number, y: number, radio = 3.2): Lugar[] {
    return this.lista.filter((l) => LUGARES[l.tipo].guarda && Math.abs(l.y - y) < 2.5 && Math.hypot(l.x - x, l.z - z) <= radio)
      .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  }
  /** Si ya hay tantos sitios de guardar como se admiten: no se tira uno para hacer otro. */
  lleno(tipo: TipoLugar): boolean {
    return !!LUGARES[tipo].guarda && this.lista.filter((l) => l.tipo === tipo).length >= LUGARES[tipo].max;
  }

  cerca(tipo: TipoLugar, x: number, z: number, radio: number, y?: number): Lugar | undefined {
    let mejor: Lugar | undefined;
    let d0 = radio;
    for (const l of this.lista) {
      const d = Math.hypot(l.x - x, l.z - z);
      if (l.tipo === tipo && d <= d0 && (y === undefined || Math.abs(l.y - y) < 2.5)) { mejor = l; d0 = d; }
    }
    return mejor;
  }

  /** Grados que da lo que hay alrededor. */
  calor(x: number, z: number, techado: boolean): number {
    let g = techado || this.cerca('choza', x, z, LUGARES.choza.radio) ? 6 : 0;
    for (const l of this.lista) {
      if (!this.arde(l)) continue;
      const d = Math.hypot(l.x - x, l.z - z);
      if (d < 7) g = Math.max(g, 0) + 15 * this.llama(l) * (1 - d / 7) ** 0.6;
    }
    return Math.min(24, g);
  }

  /** ¿Hay un fuego encendido que asuste a menos de `r` metros? */
  protege(x: number, z: number, r = 9): Lugar | undefined {
    return this.lista.find((l) => this.arde(l) && Math.hypot(l.x - x, l.z - z) < r);
  }
}
