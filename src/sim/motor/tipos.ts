/** El mundo a lo lejos: zonas y grupos, año a año. Todo lo que cambia es JSON: se guarda y se retoma tal cual. */

export interface PaisajeMotor {
  nombre: string;
  /** Comida que cabe en una zona entera, en raciones (una ración = lo que come una persona adulta en un año). */
  caza: number; pesca: number; plantas: number; pasto: number;
  /** De 0 a 1. */
  cereal: number; crias: number; bosque: number; suelo: number; riego: number;
}
export type Senal = 'hambre' | 'mal-anio' | 'caza-escasa' | 'plantas-escasas' | 'suelo-cansado' | 'bosque-ralo' | 'abundancia' | 'arraigo' | 'bocas' | 'vecinos' | 'campos';
export type Condicion = 'cereal' | 'crias' | 'bosque' | 'plantas' | 'cultivo' | 'arraigo' | 'trato' | 'tiempo';
export type Uso = 'siempre' | 'caza' | 'cultivo' | 'rebano' | 'arraigo' | 'trato' | 'bosque';
export interface TecnicaMotor {
  /** El mismo id que en la cronología. */
  id: string; nombre: string; requiere: string[]; gente: number;
  /** Cuánto se avanza al año con todo a favor. */
  ritmo: number;
  /** Sin esto no hay manera: material, tierra, costumbre o tiempo. */
  necesita: Partial<Record<Condicion, number>>;
  /** Qué empuja a buscarla y cuánto. */
  impulsos: Partial<Record<Senal, number>>;
  usa: Uso; nace: string; trae: string;
}
export interface TribuMotor { id: string; nombre: string; gente: number; saben: string[]; zona: number }
export interface DatosMotor {
  anioInicial: number;
  paisajes: Record<string, PaisajeMotor | null>;
  /** Año → lluvia y calor, siendo 1 lo bueno. Viene de fuera: nadie lo decide. */
  clima: [number, number][];
  tribus: TribuMotor[];
  tecnicas: TecnicaMotor[];
  nombres: Record<string, string[]>;
}
/** Lo que no cambia de una zona. */
export interface ZonaFija extends Omit<PaisajeMotor, 'nombre'> {
  id: number; col: number; fila: number; x: number; z: number;
  /** El paisaje que más ocupa, o ninguno si es mar abierto. */
  paisaje: string | null;
  /** Parte de la zona que es tierra. */
  tierra: number;
  vecinas: number[];
}
/** Lo que cambia. Caza, pesca y plantas en raciones; bosque y suelo, de 0 a 1 de lo que cabe. */
export interface ZonaViva { caza: number; pesca: number; plantas: number; bosque: number; suelo: number }

export type QueSuceso = 'empieza' | 'tecnica' | 'olvido' | 'senal' | 'fin-senal' | 'separan' | 'unen' | 'marcha' | 'fin' | 'enfermedad' | 'ayuda' | 'trato' | 'clima' | 'cereal' | 'pueblo';
/** Algo que ha pasado y por qué. `causas` son los sucesos de los que viene. */
export interface Suceso { id: number; anio: number; que: QueSuceso; grupo: number; zona: number; tema?: string; texto: string; porque: string[]; causas: number[] }

export type Sexo = 'm' | 'h';
/** Alguien con nombre. Solo existe para quien se ha visto de cerca; el resto de su grupo son cuentas. */
export interface Conocida { id: number; nombre: string; sexo: Sexo; nacio: number }

export interface Grupo {
  id: number; nombre: string;
  /** De qué gente se sienten. Cambia con el tiempo y no da ninguna ventaja. */
  pueblo: string;
  zona: number; desde: number; nacio: number; madre?: number; fin?: number;
  /** Cuántas personas hay de cada edad. */
  mujeres: number[]; hombres: number[];
  conocidas: Conocida[];
  /** Qué parte de sus antepasados viene de cada una de las seis tribus. */
  raices: number[];
  despensa: number; rebano: number;
  /** Cuánto se ha hecho el cereal a la mano, de 0 a 1. */
  mejora: number;
  /** Técnica → lo que se practica (menos de 1: se está olvidando). */
  sabe: Record<string, number>;
  /** Técnica → lo que llevan andado hacia ella. */
  tanteo: Record<string, number>;
  /** Trato con otros grupos, de 0 a 1. */
  trato: Record<number, number>;
  senales: Partial<Record<Senal, number>>;
  /** Señal viva → suceso que la contó. */
  avisos: Partial<Record<Senal, number>>;
  /** Técnica → suceso en que la aprendieron. */
  origenes: Record<string, number>;
  /** El último suceso que les cambió la vida. */
  ultimo: number;
  /** Años seguidos en que no les ha llegado. */
  apuros: number;
  ano: AnioGrupo;
}
/** Lo que hizo un grupo el último año. */
export interface AnioGrupo { caza: number; pesca: number; plantas: number; cultivo: number; rebano: number; falta: number; tiempo: number; nacidos: number; muertos: number }

export interface EstadoMotor {
  version: 1; semilla: number;
  /** Años desde el principio. */
  anio: number;
  zonas: ZonaViva[]; grupos: Grupo[]; sucesos: Suceso[];
  iniciales: number; nacidos: number; muertos: number;
  siguiente: { grupo: number; suceso: number; persona: number };
  nombres: string[];
}
