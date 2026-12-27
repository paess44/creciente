import type { CaracterDef, Inventario, Objeto, PersonaDef, TipoLugar } from '../datos/tipos';
import type { EstadoCuerpo } from '../cuerpo';
import type { Gesto } from '../faena';
import type { EstadoPersonaje, Personaje } from '../personaje/personaje';

export type Que = 'ir' | 'coger' | 'guardar' | 'agua' | 'fuego' | 'oficio' | 'comer' | 'descansar' | 'dormir' | 'charlar' | 'mirar' | 'corretear' | 'huir' | 'obra' | 'fiesta' | 'lazos' | 'util' | 'cazar' | 'pescar' | 'perderse' | 'buscar' | 'velar';

/** Lo que se le puede dar bien a alguien. */
export type Mana = 'recoger' | 'talar' | 'piedra' | 'manos' | 'cazar' | 'rastrear';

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
  /** Trabajo con herramienta: primero se pasa a por ella y luego se va aquí. */
  luego?: { x: number; z: number };
  /** Qué se aprovecha: ejemplar y manera. */
  clave?: string;
  accion?: string;
  /** Golpes que le faltan. */
  aguante?: number;
  /** A quién se persigue, se busca o se cuida. */
  animal?: number;
  /** El encargo de una herramienta del que forma parte. */
  pedido?: number;
  material?: string;
  /** Lo hace como le parece. */
  manera?: boolean;
}

export interface Recuerdo { dia: number; texto: string; /** Si le sentó bien (1) o mal (−1). */ gusto: number }

export interface PersonaGuardada {
  id: string;
  e: EstadoPersonaje;
  inv: Inventario;
  cuerpo: EstadoCuerpo;
  cansancio: number;
  brazos: Objeto[];
  encargo: Tarea | null;
  /** Cuánto se fía de quien los guía, de 0 a 100. */
  fe?: number;
  practica?: Partial<Record<Mana, number>>;
  recuerdos?: Recuerdo[];
  mano?: Objeto | null;
  /** Era pequeña y ya aprende con los mayores. */
  mayor?: boolean;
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
  pedidos?: Pedido[];
  /** Materiales y cosas que alguna vez han entrado en casa. */
  vistos?: string[];
  /** Técnicas que ya han salido bien alguna vez. */
  hechas?: string[];
}
/** Una herramienta encargada. Entre todos juntan lo que falta y `quien` la termina. */
export interface Pedido { id: number; tecnica: string; material?: string; quien: string; /** Cuántas veces se ha buscado algo sin encontrarlo. */ fallos: number }

const SIN_CARACTER: CaracterDef = { id: '', nombre: '', texto: '', miedo: 0, terco: 0, no: ['No.'], manera: ['Voy.'], hola: ['Aquí estoy.'] };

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
  /** De 0 a 100. Se gana con lo que pasa después de hacerle caso. */
  fe = 50;
  practica: Partial<Record<Mana, number>> = {};
  recuerdos: Recuerdo[] = [];
  /** La herramienta que ha cogido del cesto para trabajar. */
  mano: Objeto | null = null;
  mayor = false;
  /** Segundos que le dura el no. */
  noQuiere = 0;
  /** Segundos hasta volver a mirar si hay peligro. */
  vigila = 0;

  constructor(
    readonly def: PersonaDef, readonly mov: Personaje, readonly inv: Inventario, readonly cuerpo: EstadoCuerpo,
    /** De 0 (fresca) a 100 (no puede más). */
    public cansancio: number, readonly brazos: Objeto[],
    readonly caracter: CaracterDef = SIN_CARACTER,
  ) {
    this.recordar();
  }

  get e(): EstadoPersonaje { return this.mov.e; }
  get menor(): boolean { return this.def.anios < 13 && !this.mayor; }

  fiarse(n: number): void { this.fe = Math.max(0, Math.min(100, this.fe + n)); }
  /** Guarda en la memoria algo que pasó por una decisión tuya. */
  acordarse(dia: number, texto: string, gusto: number): void {
    this.recuerdos.push({ dia, texto, gusto });
    if (this.recuerdos.length > 6) this.recuerdos.shift();
  }
  recordar(): void {
    const { x, y, z, rumbo } = this.e;
    this.previa = { x, y, z, rumbo };
  }
  decir(texto: string, segundos = 5): void {
    this.dice = texto;
    this.queda = segundos;
  }
  guardar(): PersonaGuardada {
    return { id: this.def.id, e: { ...this.e }, inv: this.inv, cuerpo: this.cuerpo, cansancio: Math.round(this.cansancio), brazos: this.brazos, encargo: this.tarea?.pedida ? this.tarea : null, fe: Math.round(this.fe), practica: this.practica, recuerdos: this.recuerdos, mano: this.mano, mayor: this.mayor };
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
    case 'util': return t.fase === 'vuelve' ? `Vuelve con ${t.nombre}` : t.luego ? 'Va a por la herramienta' : va ? `Va a por ${t.nombre}` : p.gesto?.tipo === 'golpe' ? 'Trabaja a golpes' : 'Recoge lo que ha sacado';
    case 'cazar': return t.fase === 'vuelve' ? 'Vuelve con la caza' : t.luego ? 'Va a por la lanza' : va ? `Se acerca sin ruido: ${t.nombre}` : 'Despieza la caza';
    case 'pescar': return t.fase === 'vuelve' ? 'Vuelve con lo pescado' : t.luego ? 'Va a por los útiles de pesca' : va ? 'Va a la orilla' : 'Pesca sin hacer ruido';
    case 'perderse': return va ? 'Se ha alejado mucho' : 'No sabe volver';
    case 'buscar': return `Busca a ${t.nombre}`;
    case 'velar': return `Cuida de ${t.nombre}`;
    case 'huir': return 'Se pone a salvo junto al fuego';
  }
}
