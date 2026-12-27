import type { DatosParcela } from '../sim/mundo/malla';
import type { Capa, CeldaPlantas } from '../sim/mundo/plantas';
import type { LaminaAgua } from '../sim/mundo/laminas';
import type { Atlas } from '../sim/mundo/real/atlas';

export type Encargo =
  | { tipo: 'iniciar'; epoca: string; semilla: number; atlas?: Atlas }
  | { tipo: 'parcela'; id: number; nivel: number; ix: number; iz: number }
  | { tipo: 'plantas'; id: number; capa: Capa; cx: number; cz: number }
  | { tipo: 'mapa'; id: number; i: number; j: number }
  | { tipo: 'agua'; id: number };

export type Entrega =
  | { tipo: 'parcela'; id: number; datos: DatosParcela }
  | { tipo: 'plantas'; id: number; celda: CeldaPlantas }
  | { tipo: 'mapa'; id: number; pixeles: Uint8ClampedArray<ArrayBuffer> }
  | { tipo: 'agua'; id: number; laminas: LaminaAgua[] };
