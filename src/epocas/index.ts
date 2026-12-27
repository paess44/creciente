import type { Epoca } from '../sim/datos/tipos';
import { crecienteFertil } from './creciente-fertil';
import { enMapaReal } from './creciente-fertil/real';

/** `antigua`: el mundo inventado de las primeras partidas. `real`: el Creciente Fértil a escala. */
export type Tierra = 'antigua' | 'real';

/** Todas las épocas disponibles. Añadir una época = añadir una carpeta y una línea aquí. */
export const EPOCAS: Record<string, Epoca> = { [crecienteFertil.info.id]: crecienteFertil };
const REALES: Record<string, Epoca> = { [crecienteFertil.info.id]: enMapaReal(crecienteFertil) };
export const EPOCA_INICIAL = crecienteFertil.info.id;
export const epocaDe = (id: string, tierra: Tierra): Epoca | undefined => (tierra === 'real' ? REALES : EPOCAS)[id];
