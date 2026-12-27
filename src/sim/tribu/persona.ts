import type { Afan, CaracterDef, Inventario, Objeto, PersonaDef, TipoLugar } from '../datos/tipos';
import type { IngenioGuardado } from './ingenio';
import type { EstadoCuerpo } from '../cuerpo';
import type { Gesto } from '../faena';
import type { EstadoPersonaje, Personaje } from '../personaje/personaje';

export type Que = 'ir' | 'coger' | 'guardar' | 'agua' | 'fuego' | 'oficio' | 'comer' | 'descansar' | 'dormir' | 'charlar' | 'mirar' | 'corretear' | 'huir' | 'obra' | 'fiesta' | 'lazos' | 'util' | 'cazar' | 'pescar' | 'perderse' | 'buscar' | 'velar'
  | 'acarrear' | 'limpiar' | 'sembrar' | 'segar' | 'revisar' | 'sacar';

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

/** Un sitio que alguien recuerda: `n` va de 0 (allí ya no queda) a 1 (había mucho). */
export interface Sitio { a: Afan; x: number; z: number; n: number; dia: number }
/** Le fallan las fuerzas o las heridas. `fin` es el día en que ya no se levanta, si no mejora antes. */
export interface Achaque { de: 'edad' | 'fiebre'; dia: number; fin: number }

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
  sabe?: Sitio[];
  /** Día en que tenía los años de su ficha. */
  desde?: number;
  achaque?: Achaque | null;
}
/** Algo que se levanta entre varios. `hecho` y `total`, en segundos de trabajo de una persona. */
export interface ObraTribu { tipo: TipoLugar; x: number; y: number; z: number; giro: number; hecho: number; total: number; /** El invento que se levanta, por dónde va si es una zanja, cuántas veces ha salido mal y lo que hay que saber de él. */ ingenio?: string; cauce?: [number, number, number][]; fallos?: number; hondo?: number; quien?: string }
export interface TribuGuardada {
  campamento: { x: number; z: number };
  personas: PersonaGuardada[];
  /** Quien se ha unido después de empezar, y quien se ha marchado. */
  nuevas?: PersonaDef[];
  idas?: string[];
  /** Lo pisado alrededor de casa. */
  senderos?: string;
  obra?: ObraTribu | null;
  ingenio?: IngenioGuardado;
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
  /** Por dónde va: puntos, en cuál está y hacia dónde era. `no`: no hay paso. */
  ruta: { x: number; z: number; l: [number, number][]; i: number; no: boolean; corta: boolean } | null = null;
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
  /** Dónde ha visto cosas, y dónde ya no quedan. */
  sabe: Sitio[] = [];
  /** Lo último que ha sopesado, para poder contarlo. */
  piensa: { porque: string; dudas: { texto: string; pero: string }[] } | null = null;
  desde = 0;
  achaque: Achaque | null = null;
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
  /** Lo que mide: quien es pequeño va creciendo. */
  get talla(): number { const a = this.anios, t = this.def.aspecto.talla; return this.def.anios >= 16 || !this.edad ? t : a >= 17 ? 0.98 : Math.max(t, 0.45 + a * 0.031); }
  cumplir(dias: number, anio: number): boolean { const e = Math.max(0, Math.floor((dias - this.desde) / anio)), si = e > this.edad; this.edad = e; return si; }
  /** Años que tiene hoy. `edad` son los que han pasado desde que se le conoce. */
  get anios(): number { return this.def.anios + this.edad; }
  edad = 0;
  get menor(): boolean { return this.anios < 13 && !this.mayor; }

  /** Lo ligero que anda: cada cual a su paso, y con cansancio, carga o heridas, más despacio. */
  get brio(): number {
    const a = this.anios, edad = a < 13 ? 0.86 + a * 0.012 : a < 40 ? 1.04 : a < 55 ? 0.97 : 0.84;
    return 1.28 * edad * (1 + (this.propio - 0.5) * 0.12) * (1 - Math.max(0, this.cansancio - 45) / 260) * (this.cuerpo.salud < 45 ? 0.75 : 1) * (this.brazos.length > 5 ? 0.92 : 1);
  }
  /** De 0 a 1, siempre el mismo para cada persona. */
  get propio(): number {
    let h = 7;
    for (const c of this.def.id) h = (h * 31 + c.charCodeAt(0)) % 997;
    return h / 997;
  }

  fiarse(n: number): void { this.fe = Math.max(0, Math.min(100, this.fe + n)); }
  /** Guarda en la memoria algo que pasó por una decisión tuya. */
  acordarse(dia: number, texto: string, gusto: number): void {
    this.recuerdos.push({ dia, texto, gusto });
    if (this.recuerdos.length > 6) this.recuerdos.shift();
  }
  /** Apunta cómo está un sitio. Lo de muy cerca es el mismo sitio. */
  anotar(a: Afan, x: number, z: number, n: number, dia: number): void {
    this.sabe = this.sabe.filter((s) => s.a !== a || Math.hypot(s.x - x, s.z - z) > 14);
    this.sabe.push({ a, x: Math.round(x), z: Math.round(z), n: Math.round(Math.min(1, n) * 100) / 100, dia: Math.round(dia * 10) / 10 });
    if (this.sabe.length > 14) this.sabe.shift();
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
    return { id: this.def.id, e: { ...this.e }, inv: this.inv, cuerpo: this.cuerpo, cansancio: Math.round(this.cansancio), brazos: this.brazos, encargo: this.tarea?.pedida ? this.tarea : null, fe: Math.round(this.fe), practica: this.practica, recuerdos: this.recuerdos, mano: this.mano, mayor: this.mayor, sabe: this.sabe, desde: this.desde, achaque: this.achaque };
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
    case 'acarrear': return t.fase === 'vuelve' ? 'Trae agua en los odres' : 'Va a llenar los odres';
    case 'limpiar': return va ? 'Va a limpiar la zanja' : 'Saca barro de la zanja';
    case 'sembrar': return va ? 'Va al sembrado' : 'Siembra grano';
    case 'segar': return t.fase === 'vuelve' ? 'Trae la cosecha' : va ? 'Va a segar' : 'Siega';
    case 'revisar': return t.fase === 'vuelve' ? 'Trae lo que ha caído en los lazos' : va ? 'Va a mirar los lazos' : 'Vuelve a armar los lazos';
    case 'sacar': return t.fase === 'vuelve' ? 'Trae piedra de la cantera' : va ? 'Va a la cantera' : 'Saca piedra';
    case 'huir': return 'Se pone a salvo junto al fuego';
  }
}
