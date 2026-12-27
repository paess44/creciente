/**
 * Contrato de los datos de una época. El motor solo conoce estos tipos:
 * todo lo histórico vive en `src/epocas/<época>/` como JSON.
 */

// ── Rigor ────────────────────────────────────────────────────────────────

export type Certeza = 'demostrado' | 'probable' | 'hipotesis';

export interface Fuente {
  id: string;
  autores: string;
  /** Nulo si la página no lleva fecha. */
  anio: number | null;
  titulo: string;
  publicacion: string;
  url: string;
  /** Hasta dónde se ha comprobado: pasajes buscados en el artículo completo, resumen, o solo la referencia. */
  comprobado: 'texto' | 'resumen' | 'referencia';
  /** Autoría, año o título sin contrastar con la página original. */
  citaPorConfirmar?: boolean;
}

/** Respaldo histórico obligatorio de toda ficha. */
export interface Respaldo {
  /** Ids de `fuentes.json`. Vacío solo si `pendiente` es true. */
  fuentes: string[];
  epoca: string;
  region: string;
  certeza: Certeza;
  /** Verdadero cuando no se ha encontrado fuente: nunca se inventa. */
  pendiente?: boolean;
  nota?: string;
}

export interface Ficha {
  id: string;
  nombre: string;
  respaldo: Respaldo;
}

// ── Mundo (fase 1) ───────────────────────────────────────────────────────

/** Los seis primeros son los del centro; el orden no se toca: decide cómo se guarda y se siembra el mundo. */
export const BIOMAS = ['valle', 'bosque', 'estepa', 'marisma', 'colinas', 'montana', 'desierto', 'costa', 'cedros', 'meseta'] as const;
export type BiomaId = (typeof BIOMAS)[number];

export interface Bioma extends Ficha {
  id: BiomaId;
  /** Dos tonos de suelo (hex) que el generador mezcla con ruido. */
  suelo: [string, string];
}

export type ModeloPlanta =
  | 'copa-ancha' | 'copa-redonda' | 'alamo' | 'enebro' | 'arbusto'
  | 'carrizo' | 'hierba' | 'espigas' | 'artemisia' | 'rama'
  | 'cedro' | 'pino' | 'palmera' | 'mata' | 'cojin';
export type ModeloRoca = 'penasco' | 'aguja' | 'abrigo' | 'canto';

export interface ElementoMundo extends Ficha {
  modelo: ModeloPlanta | ModeloRoca;
  /** `alta`: se ve de lejos y puede chocar. `baja`: solo cerca del jugador. */
  capa: 'alta' | 'baja';
  /** Ejemplares por hectárea en cada bioma. */
  densidad: Partial<Record<BiomaId, number>>;
  /** Escala mínima y máxima sobre el modelo base. */
  escala: [number, number];
  color: string;
  colorSecundario?: string;
  /** Radio del tronco con escala 1, en metros (0 = se atraviesa). */
  tronco?: number;
  pendienteMax: number;
  /** Profundidad de agua admitida [mín, máx]; negativa = en seco. */
  agua: [number, number];
  /** Solo aparece a menos de `radio` metros de este hito. */
  cercaDe?: Cerca | Cerca[];
  /** Lo que se le puede sacar, por orden de preferencia. */
  aprovechar?: Aprovechamiento[];
}

export type Uso = 'cortar' | 'picar' | 'clavar';

/** Una forma de sacar algo de una planta o una roca. */
export interface Aprovechamiento {
  id: string;
  verbo: string;
  da: { objeto: string; material: string; min: number; max: number }[];
  /** Días de juego que tarda en volver. */
  renueva: number;
  /** Herramienta necesaria; sin él se hace con las manos y de una vez. */
  uso?: Uso;
  /** Daño que aguanta con escala 1 antes de dar su fruto. */
  aguante?: number;
  /** Veces que se puede repetir antes de agotarse. */
  cargas?: number;
  /** El ejemplar desaparece al aprovecharlo. */
  quita?: boolean;
}

export interface PlantaDef extends ElementoMundo {
  cientifico: string;
}

export interface RocaDef extends ElementoMundo {
  modelo: ModeloRoca;
  /** Material que dará en la fase 2 (id de materiales.json). */
  material: string;
}

export interface RioDef {
  nombre: string;
  /** Puntos aguas abajo: [x, z, nivel del agua, semianchura]. */
  puntos: [number, number, number, number][];
  /** Si desemboca en otro río: índice del río y del punto. */
  desemboca?: [number, number];
}

/** Solo cerca de un hito. */
export interface Cerca { hito: string; radio: number }
/** Lo que puede llevar cualquier hito. */
interface HitoComun {
  /** Año en que la gente empieza a usarlo; antes solo es terreno y nadie lo nombra. */
  desde?: number;
  respaldo?: Respaldo;
}
export type HitoDef = HitoComun & (
  | { id: string; nombre: string; tipo: 'volcan' | 'mesa' | 'picos'; x: number; z: number; radio: number; alto: number }
  | { id: string; nombre: string; tipo: 'agujas' | 'arbol' | 'cueva'; x: number; z: number; elemento: string }
  | { id: string; nombre: string; tipo: 'paraje'; x: number; z: number; radio: number });

/** Un paisaje de las afueras: empieza a notarse en `tramo[0]` metros en esa dirección y manda del todo en `tramo[1]`. */
export interface RegionDef {
  bioma: 'desierto' | 'costa' | 'cedros' | 'meseta';
  hacia: [number, number];
  tramo: [number, number];
  /** Solo al oeste de aquí: de donde ya no hay nada a donde está entero. */
  oeste?: [number, number];
}
/** Agua quieta, o su fondo seco y blanco. */
export interface LagoDef { x: number; z: number; radio: number; nivel: number; seco?: boolean }

export interface MundoDef {
  lado: number;
  /** Mitad del lado del territorio de las primeras versiones: ahí dentro no cambia nada, para no romper partidas. */
  nucleo: number;
  regiones: RegionDef[];
  lagos: LagoDef[];
  /** A cuántos metros hacia el oeste está la orilla del mar. */
  mar: number;
  /** Dirección hacia la que sube el terreno (unitaria). */
  haciaMontana: [number, number];
  /** Tramo de esa dirección donde nacen colinas y montaña. */
  colinas: [number, number];
  montana: [number, number];
  cotaNieve: number;
  marisma: { x: number; z: number; radio: number };
  rios: RioDef[];
  hitos: HitoDef[];
  inicio: { x: number; z: number; rumbo: number };
  colores: { roca: string; rocaOscura: string; orilla: string; nieve: string; volcan: string; arena: string; sal: string };
}

export interface TiempoDef {
  segundosPorDia: number;
  diasPorAnio: number;
  latitud: number;
  /** Fracción de día (0-1) y día del año al empezar; día 0 = equinoccio de primavera. */
  horaInicial: number;
  diaInicial: number;
  /** Aire en °C: media anual, cuánto oscila en el año y en el día, y cambio por metro de altura. */
  temperatura: { media: number; estacion: number; dia: number; porMetro: number };
  /** Grados que suma cada paisaje de las afueras: a media tarde y de madrugada. */
  climas: Record<RegionDef['bioma'], { tarde: number; noche: number }>;
}

// ── Animales ─────────────────────────────────────────────────────────────

/** Medidas en metros y proporciones para dibujarlo. */
export interface FormaAnimal {
  alto: number; largo: number; ancho: number;
  cuello: number; cabeza: number; orejas: number; giba: number; hocico?: number;
  /** Un ave que corre: dos patas y cuello largo. */
  ave?: boolean;
  cuernos: 'ninguno' | 'lira' | 'caracol' | 'sable' | 'colmillos' | 'toro' | 'recto' | 'astas' | 'palas';
  cola: 'corta' | 'borla' | 'larga' | 'pincel';
  barba?: boolean;
  lomo: string; vientre: string; colorCuerno: string;
}

export interface AnimalDef extends Ficha {
  cientifico: string;
  texto: string;
  forma: FormaAnimal;
  /** Peso relativo de cada bioma: grupos por km². */
  densidad: Partial<Record<BiomaId, number>>;
  manada: [number, number];
  activo: 'dia' | 'noche' | 'siempre';
  andar: number;
  correr: number;
  /** Metros a los que detecta a alguien que anda. */
  ve: number;
  vida: number;
  caracter: 'huye' | 'embiste' | 'caza';
  /** Distancia a la que se siente amenazado o se fija en alguien. */
  enfado?: number;
  dano: number;
  /** Pendiente máxima (tangente) por la que anda. */
  trepa?: number;
  da: { objeto: string; material: string; min: number; max: number }[];
  /** Días que tarda la zona en recuperarse de una pieza cazada. */
  vuelve: number;
}

/** Un pez de río o de laguna. Medidas en metros. */
export interface PezDef extends Ficha {
  cientifico: string;
  texto: string;
  largo: [number, number];
  lomo: string;
  vientre: string;
  /** Profundidad de agua en la que se mueve [mín, máx]. */
  hondo: [number, number];
  /** Cuántos van juntos. */
  grupo: [number, number];
  da: { objeto: string; material: string; min: number; max: number }[];
}

// ── Materiales, objetos e inventario (estructura; el sistema llega en fases 2 y 3) ──

/** Propiedades físicas. Unidades en el nombre; `null` = desconocida o no aplicable. */
export interface PropiedadesMaterial {
  durezaMohs: number | null;
  /** 0 = tenaz, 1 = se rompe como el vidrio. */
  fragilidad: number | null;
  /** 0 = nada moldeable, 1 = se moldea a mano. */
  plasticidad: number | null;
  densidadKgM3: number | null;
  ignicionC: number | null;
  fusionC: number | null;
  /** 0 = inocuo, 1 = mortal en pequeña dosis. */
  toxicidad: number | null;
  energiaKcal100g: number | null;
}

export interface MaterialDef extends Ficha {
  propiedades: PropiedadesMaterial;
  color: string;
  /** Aguante como mango, de 0 a 1. Escala propia del juego. */
  tenacidad?: number;
  /** Procedencia de los valores físicos, aparte del respaldo histórico. `estimadas`: valores de juego, sin medir. */
  fuentePropiedades: { fuentes: string[]; pendiente: boolean; estimadas?: (keyof PropiedadesMaterial)[] };
}

export type RolPieza = 'cabeza' | 'mango' | 'atadura' | 'adhesivo' | 'cuerpo';
export type FormaObjeto =
  | 'piedra' | 'rama' | 'tronco' | 'haz' | 'fruto' | 'lasca' | 'cordel' | 'cuchillo' | 'hacha' | 'lanza' | 'cesta'
  | 'carne' | 'asado' | 'piel' | 'hueso' | 'cuerno' | 'punzon' | 'taladro' | 'monton' | 'torta' | 'zurron' | 'odre' | 'capa'
  | 'pez' | 'anzuelo' | 'sedal' | 'concha';

/** Lo que se monta en el suelo y se queda ahí. */
export type TipoLugar = 'hoguera' | 'cama' | 'choza' | 'cesto' | 'hoyo' | 'odres' | 'pozo' | 'balsa' | 'huerto' | 'zanja' | 'trampas' | 'secadero' | 'granero' | 'lenera' | 'cantera' | 'tumba';

export interface ObjetoDef extends Ficha {
  /** Para qué sirve, en una frase. */
  sirve?: string;
  forma: FormaObjeto;
  /** Piezas que lo forman. Un objeto simple tiene un solo `cuerpo`. */
  piezas: { rol: RolPieza; materiales: string[]; opcional?: boolean }[];
  /** 0 = suma de lo que pesan sus piezas. */
  masaKg: number;
  volumenL: number;
  /** Para qué sirve empuñado y con cuánta fuerza, antes de contar los materiales. */
  uso?: Partial<Record<Uso, number>>;
  /** Golpes que aguanta con materiales normales. */
  vida?: number;
  /** Aliento que da ahora mismo, cuánto quita el hambre y cambia la salud, y días que `aguanta` sin pasarse (sin él, no se pasa). */
  comestible?: { energia: number; texto: string; comida: number; salud?: number; aguanta?: number };
  /** Se puede lanzar: alcance en metros y daño por punto de eficacia. */
  lanzable?: { alcance: number; dano: number };
  /** Se echa al agua para pescar: metros de sedal. */
  pesca?: { alcance: number };
  /** Lleva agua. El desgaste del objeto es lo que se ha bebido. */
  bebida?: { tragos: number; agua: number };
  /** Días que alimenta una hoguera. */
  combustible?: number;
  /** Sirve para encender fuego. */
  prende?: boolean;
  /** Grados que protege puesto. */
  abrigo?: number;
  /** Si contiene cosas: cuánto y de qué tipo. */
  contenedor?: { volumenL: number; pesoMaxKg: number; admite: ('solido' | 'grano' | 'liquido')[]; max?: number };
  /** Preparado para una fase posterior: todavía no se puede hacer. */
  futura?: boolean;
}

/** Estado de un objeto concreto. */
export interface Objeto {
  def: string;
  piezas: { rol: RolPieza; material: string; masaKg: number }[];
  /** 0 = nuevo, 1 = roto. En la comida, 1 = pasada. */
  desgaste: number;
}

/** Los objetos iguales comparten clave (`claveDe`) y se apilan. */
export interface Inventario {
  carga: Objeto[];
  /** Clave de lo empuñado. */
  mano: string | null;
  barra: (string | null)[];
  /** Clave de lo que se lleva puesto. */
  puesto: string | null;
}

export type RolTecnica = RolPieza | 'percutor' | 'util';

/** Una manera de transformar o montar cosas. */
/** Para qué se quiere una técnica: así se ordena la hoja de fabricar. */
export const PARA = ['herramientas', 'comida', 'llevar', 'campamento'] as const;
export type Para = (typeof PARA)[number];

export interface TecnicaDef extends Ficha {
  edad: string;
  para: Para;
  verbo: string;
  piezas: { rol: RolTecnica; nombre: string; objeto: string; cuantos: number; conserva?: boolean }[];
  /** Condición física. Si no se cumple, el intento falla y enseña por qué. */
  exige?: { rol: RolTecnica; propiedad: keyof PropiedadesMaterial; minimo: number };
  fallo?: string;
  /** Un objeto o algo que se queda montado en el suelo. */
  resultado: { objeto?: string; lugar?: TipoLugar; cuantos: number; materialDe?: RolTecnica };
  /** Solo se puede hacer al lado de esto. */
  cerca?: TipoLugar;
  pista: string;
  porque: string;
}

export interface EpocaDef {
  id: string;
  nombre: string;
  descripcion: string;
  anioInicial: number;
  region: string;
  tiempo: TiempoDef;
  /** Grandes etapas del progreso, en orden. */
  edades: { id: string; nombre: string; texto: string }[];
}

/** Algo que se puede contar. Con `coger`, `beber`, `tecnica`… cuenta lo que se hace; con `sabe`, `vistos`, `dias` y `comida`, cómo se está. */
export interface TareaDef {
  tipo: 'andar' | 'girar' | 'coger' | 'tecnica' | 'beber' | 'comer' | 'dormir' | 'humo' | 'sabe' | 'vistos' | 'dias' | 'comida' | 'gente';
  n: number;
  texto?: string;
  objeto?: string;
  tecnica?: string;
  /** Si no, el del paso. */
  icono?: string;
  /** Comienzo de las claves del cuaderno que cuentan; varias, separadas por «|». */
  clave?: string;
  senala?: 'andar' | 'mirar' | 'accion' | 'mochila';
  /** Por qué no se puede todavía. */
  luego?: string;
  /** Dónde se hace, si no es en cualquier parte. */
  donde?: 'agua';
}
export interface PasoDef { id: string; nombre: string; icono: string; texto: string; tareas: TareaDef[] }
/** `haz` es la orden que se lee en pantalla; `texto`, para qué sirve. */
export interface ObjetivoDef { id: string; capitulo: string; nombre: string; icono: string; haz: string; texto: string; tarea: TareaDef }
export interface CapituloDef { id: string; nombre: string; icono: string; texto: string; cerrado?: boolean }
/** Cómo se enseña el principio y qué se puede perseguir después. */
export interface GuiaDef {
  pasos: PasoDef[];
  /** Lo que viene después del primer día, por orden. */
  capitulos: CapituloDef[];
  principal: { id: string; nombre: string; icono: string; texto: string; tareas: TareaDef[] };
  objetivos: ObjetivoDef[];
  pistas: Record<'agua' | 'comida' | 'fuego' | 'dormir' | 'objeto', string>;
  encuentro: string;
}

/** Cómo es alguien por fuera. */
export interface Aspecto {
  piel: string; pelo: string; ropa: string; ribete: string;
  peinado: 'corto' | 'moño' | 'largo';
  barba: boolean;
  /** De 0 (delgado) a 1 (barrigón). */
  panza: number;
  /** 1 = adulto. */
  talla: number;
  /** Lo que sigue es opcional: a quien no lo trae se le elige siempre lo mismo a partir de lo demás (`vestuario.ts`). */
  silueta?: 'normal' | 'recia' | 'fina';
  prenda?: 'faldon' | 'tunica' | 'pieles' | 'manto';
  tocado?: 'nada' | 'cinta' | 'plumas' | 'cuernos' | 'capucha' | 'gorro' | 'flores';
  pintura?: 'nada' | 'mejillas' | 'antifaz' | 'puntos';
  lleva?: 'nada' | 'cesta' | 'lanzas' | 'rollo';
}
/** Lo que alguien recoge más a gusto. */
export type Afan = 'rama' | 'comida' | 'fibra' | 'piedra';
export interface PersonaDef { id: string; nombre: string; anios: number; aspecto: Aspecto; suele: Afan; /** Id de `trato.json`. Quien no lo trae apuntado recibe siempre el mismo, por su id. */ caracter?: string; /** La tribu de la que viene. */ de?: string; /** La persona de las partidas anteriores a la tribu. */ tu?: boolean }
export interface TribuDef { nota: string; /** Técnicas que ya se practican en el campamento sin que nadie lo pida. */ oficios: string[]; personas: PersonaDef[] }

/** Cómo es alguien por dentro. `miedo` y `terco`, de 0 a 1; el miedo puede ser negativo. */
export interface CaracterDef { id: string; nombre: string; texto: string; miedo: number; terco: number; no: string[]; manera: string[]; hola: string[] }
export interface RespuestaDef { id: string; nombre: string; detalle: string; /** Lo que se ve después. */ luego: string; /** Lo que se recordará. */ recuerdo: string }
/** Algo que la tribu te pregunta. Entre llaves van los nombres. */
export interface AsuntoDef { id: string; titulo: string; urge: boolean; dice: string[]; respuestas: RespuestaDef[]; callado: string }
/** Un paso de la guía: se cumple al hacer `que` unas cuantas veces. */
export interface PasoAprender { id: string; haz: string; texto: string; senala?: string; que: string; n: number }
export interface AprenderDef {
  capitulos: { id: string; nombre: string; texto: string; pasos: PasoAprender[] }[];
  avisos: { que: string; titulo: string; texto: string }[];
  ayuda: { titulo: string; puntos: string[] }[];
}
export interface TratoDef { nota: string; caracteres: CaracterDef[]; asuntos: AsuntoDef[]; /** Lo que se puede pedir que hagan. */ pedir: { objeto: string; para: string; un: string; el: string }[] }

/** Algo que aprieta en casa y hace discurrir. */
export interface ProblemaDef { id: string; nombre: string; corto: string }
/** Una solución que se les puede ocurrir. `ficha` es la de la cronología, con lo que se sabe de verdad. */
export interface InventoDef {
  id: string; ficha: string; nombre: string; un: string;
  problemas: string[];
  lugar: TipoLugar;
  /** Segundos de trabajo de una persona, más los de cada metro si se cava. */
  trabajo: number; porMetro?: number;
  material: Partial<Record<Afan, number>>;
  objeto?: { id: string; n: number };
  gente: number;
  /** Probabilidad de que salga a la primera y cuánto alivia el problema, de 0 a 1. */
  prueba: number; alivio: number;
  idea: string; detalle: string; fallo: string; logrado: string; efecto: string; trae: string;
}
export interface IngenioDef { nota: string; problemas: ProblemaDef[]; inventos: InventoDef[] }

export interface Epoca {
  ingenio: IngenioDef;
  trato: TratoDef;
  aprender: AprenderDef;
  tribu: TribuDef;
  vecinos: PueblosDef;
  guia: GuiaDef;
  info: EpocaDef;
  mundo: MundoDef;
  biomas: Bioma[];
  flora: PlantaDef[];
  rocas: RocaDef[];
  /** Lo que hay tirado por el suelo: ramas, cantos… */
  sueltos: ElementoMundo[];
  /** Plantas y cosas sueltas que solo hay en las afueras. Van aparte para no mover el orden de las demás. */
  lejanas: (PlantaDef | ElementoMundo)[];
  materiales: MaterialDef[];
  objetos: ObjetoDef[];
  tecnicas: TecnicaDef[];
  animales: AnimalDef[];
  peces: PezDef[];
  fuentes: Fuente[];
}

// ── Otras tribus y metas (bloque 2) ──────────────────────────────────────

/** Lo que se aprende de otra tribu y para qué vale en la vida diaria. */
export type Costumbre = 'fuego' | 'pesca' | 'conserva' | 'caza' | 'abrigo';
export interface PuebloDef extends Ficha {
  x: number; z: number;
  color: string;
  cuantos: number;
  texto: string;
  /** Lo que se cuenta de ellos antes de conocerlos. */
  rumor: string;
  saludo: string;
  sobra: { objeto: string; material: string; cuantos: number }[];
  /** Objetos que agradecen el doble, y cómo se dice. */
  falta: string[];
  faltaTexto: string;
  ensena: { id: Costumbre; nombre: string; texto: string; efecto: string };
}
export type TareaMeta = 'comida' | 'lena' | 'chozas' | 'hoyos' | 'gente' | 'salidas' | 'parajes' | 'conocidos' | 'amigos' | 'trueques' | 'fiestas' | 'sabe' | 'climas' | 'encuentro';
export interface MetaDef {
  id: string; nombre: string; porque: string;
  tareas: { que: TareaMeta; n: number; texto: string }[];
  premio: { texto: string; gente?: number; animo?: number };
}
export interface PueblosDef {
  nota: string;
  pueblos: PuebloDef[];
  metas: MetaDef[];
  /** Nombres para quien llega o nace. */
  nombres: string[];
  /** Lo que se dice de cada paraje antes de verlo. */
  rumores: Record<string, string>;
  /** Lo que se trae y lo que se cuenta de explorar cada paisaje. */
  hallazgos: Record<BiomaId, { objeto: string; material: string; texto: string }>;
}
