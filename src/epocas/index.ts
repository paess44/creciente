import type { Epoca } from '../sim/datos/tipos';
import { crecienteFertil } from './creciente-fertil';

/** Todas las épocas disponibles. Añadir una época = añadir una carpeta y una línea aquí. */
export const EPOCAS: Record<string, Epoca> = { [crecienteFertil.info.id]: crecienteFertil };
export const EPOCA_INICIAL = crecienteFertil.info.id;
