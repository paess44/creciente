import { crecienteFertil } from '../src/epocas/creciente-fertil';
import { Generador } from '../src/sim/mundo/generador';
import { montarCon } from './montaje';

export const epoca = crecienteFertil;
export const LIMITE = epoca.mundo.lado / 2 - 8;
export const montar = (semilla: number) => montarCon(new Generador(epoca, semilla), epoca, LIMITE);
