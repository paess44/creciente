import type { Inventario, Objeto, PersonaDef, TipoLugar } from '../datos/tipos';
import type { EstadoCuerpo } from '../cuerpo';
import type { Gesto } from '../faena';
import type { EstadoPersonaje, Personaje } from '../personaje/personaje';

export type Que = 'ir' | 'coger' | 'guardar' | 'agua' | 'fuego' | 'oficio' | 'comer' | 'descansar' | 'dormir' | 'charlar' | 'mirar' | 'corretear' | 'huir' | 'obra' | 'fiesta' | 'lazos';

/** Lo que alguien está haciendo. Se puede guardar tal cual. */
export interface Tarea {
  que: Que;
  x: number; z: number;
  /** A cuántos metros del punto basta con llegar. */
  cerca: number;
  /** Por qué lo hace, en una frase. */
  porque: string;
  /** Se lo ha pedido quien juega. */
  pedida: boolean;
  fase: 'va' | 'hace' | 'vuelve';
  /** Segundos en la fase actual. */
  t: number;
  dura: number;
  prisa: boolean;
  /** Objetos que valen y cuántos faltan por coger. */
  objetos?: string[];
  quedan?: number;
  /** Cómo se llama lo que busca o a lo que va, para contarlo. */
  nombre?: string;
  tecnica?: string;
  con?: string;
  /** Lo recogido es para el fuego y no para guardar. */
  alFuego?: boolean;
}

export interface PersonaGuardada {
  id: string;
  e: EstadoPersonaje;
  inv: Inventario;
  cuerpo: EstadoCuerpo;
  cansancio: number;
  brazos: Objeto[];
  encargo: Tarea | null;
}
/** Algo que se levanta entre varios. `hecho` y `total`, en segundos de trabajo de una persona. */
export interface ObraTribu { tipo: TipoLugar; x: number; y: number; z: number; giro: number; hecho: number; total: number }
export interface TribuGuardada {
  campamento: { x: number; z: number };
  personas: PersonaGuardada[];
  /** Quien se ha unido después de empezar, y quien se ha marchado. */
  nuevas?: PersonaDef[];
  idas?: string[];
  obra?: ObraTribu | null;
}

/** Una persona de la tribu. Usa la misma física que cuando se la maneja. */
export class Persona {
  tarea: Tarea | null = null;
  gesto: Gesto | null = null;
  dormida = false;
  /** Lo último que ha dicho y cuántos segundos queda a la vista. */
  dice = '';
  queda = 0;
  previa = { x: 0, y: 0, z: 0, rumbo: 0 };
  /** Rodeo en marcha cuando algo corta el paso. */
  rodeo = 0;
  lado = 1;
  atasco = { t: 0, d: Infinity, veces: 0 };
  /** De viaje con un grupo: adónde. Mientras tanto no decide ni atiende encargos. */
  viaje: string | null = null;
  /** Segundos hasta volver a mirar si hay peligro. */
  vigila = 0;

  constructor(
    readonly def: PersonaDef, readonly mov: Personaje, readonly inv: Inventario, readonly cuerpo: EstadoCuerpo,
    /** De 0 (fresca) a 100 (no puede más). */
    public cansancio: number, readonly brazos: Objeto[],
  ) {
    this.recordar();
  }

  get e(): EstadoPersonaje { return this.mov.e; }
  get menor(): boolean { return this.def.anios < 13; }

  recordar(): void {
    const { x, y, z, rumbo } = this.e;
    this.previa = { x, y, z, rumbo };
  }
  decir(texto: string, segundos = 5): void {
    this.dice = texto;
    this.queda = segundos;
  }
  guardar(): PersonaGuardada {
    return { id: this.def.id, e: { ...this.e }, inv: this.inv, cuerpo: this.cuerpo, cansancio: Math.round(this.cansancio), brazos: this.brazos, encargo: this.tarea?.pedida ? this.tarea : null };
  }
}

/** Qué hace ahora mismo, en presente y sin tecnicismos. */
export function haciendo(p: Persona): string {
  if (p.viaje) return p.dormida ? 'Duerme al raso, de viaje' : p.viaje;
  const t = p.tarea;
  if (!t) return 'Mira qué hace falta';
  const va = t.fase === 'va';
  switch (t.que) {
    case 'ir': return !t.pedida ? (va ? 'Da una vuelta por los alrededores' : 'Busca huellas') : va ? 'Va adonde le has dicho' : 'Ha llegado y mira alrededor';
    case 'coger': return t.fase === 'vuelve' ? `Lleva ${t.nombre} al ${t.alFuego ? 'fuego' : 'campamento'}` : va ? `Va a por ${t.nombre}` : `Recoge ${t.nombre}`;
    case 'guardar': return 'Guarda lo que lleva';
    case 'agua': return va ? 'Va al agua' : 'Bebe';
    case 'fuego': return t.fase === 'vuelve' ? 'Lleva leña al fuego' : 'Va a por leña para el fuego';
    case 'oficio': return va ? 'Se sienta a trabajar' : `Hace ${t.nombre}`;
    case 'comer': return va ? 'Va a comer algo' : 'Come';
    case 'descansar': return va ? 'Busca dónde sentarse' : 'Descansa';
    case 'dormir': return va ? 'Se va a dormir' : 'Duerme';
    case 'charlar': return va ? `Se acerca a ${t.nombre}` : `Charla con ${t.nombre}`;
    case 'mirar': return va ? 'Se acerca a mirar' : `Observa: ${t.nombre}`;
    case 'corretear': return 'Corretea por el campamento';
    case 'lazos': return t.fase === 'vuelve' ? 'Trae una liebre' : va ? 'Va a mirar los lazos' : 'Busca caza menor';
    case 'obra': return va ? `Va a levantar ${t.nombre}` : `Levanta ${t.nombre}`;
    case 'fiesta': return va ? 'Va a la fiesta' : 'Baila alrededor del fuego';
    case 'huir': return 'Se pone a salvo junto al fuego';
  }
}
