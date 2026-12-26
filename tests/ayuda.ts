import { crecienteFertil } from '../src/epocas/creciente-fertil';
import { Generador } from '../src/sim/mundo/generador';
import { SueloVisible } from '../src/sim/mundo/malla';
import { MundoSolido } from '../src/sim/mundo/obstaculos';
import { CAPAS, Sembrador } from '../src/sim/mundo/plantas';
import { Personaje, estadoInicial } from '../src/sim/personaje/personaje';

export const epoca = crecienteFertil;
export const LIMITE = epoca.mundo.lado / 2 - 8;

export function montar(semilla: number) {
  const gen = new Generador(epoca, semilla);
  const suelo = new SueloVisible(gen);
  const sembrador = new Sembrador(gen, suelo, epoca);
  const solido = new MundoSolido(gen, suelo, sembrador.elementos);
  /** Carga las celdas de alrededor, como hace el juego. */
  const cargar = (x: number, z: number) => {
    const L = CAPAS.alta.lado;
    const cx = Math.floor(x / L);
    const cz = Math.floor(z / L);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      if (!solido.tiene(cx + i, cz + j)) solido.poner(sembrador.generar('alta', cx + i, cz + j));
    }
  };
  const nacer = (x: number, z: number) => {
    cargar(x, z);
    return new Personaje(estadoInicial(x, suelo.en(x, z) + 0.1, z, 0), solido, LIMITE);
  };
  return { gen, suelo, sembrador, solido, cargar, nacer };
}
