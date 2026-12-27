import type { Epoca } from '../datos/tipos';
import { Generador, type MundoGenerado } from './generador';
import type { Atlas } from './real/atlas';
import { GeneradorReal } from './real/generador-real';

/** Con mapa, el mundo real; sin él, el de las primeras partidas. */
export const crearMundo = (epoca: Epoca, semilla: number, atlas?: Atlas): MundoGenerado => (atlas ? new GeneradorReal(epoca, semilla, atlas) : new Generador(epoca, semilla));
