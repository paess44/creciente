import { Color, Vector2, Vector3 } from 'three';

/** Valores que comparten varios sombreadores. Se actualizan una vez por fotograma. */
export const U = {
  uTiempo: { value: 0 },
  uOjo: { value: new Vector3() },
  /** Centro del detalle del terreno. */
  uCentro: { value: new Vector3() },
  uJugador: { value: new Vector3() },
  uViento: { value: new Vector2(0.8, 0.6) },
  uCielo: { value: new Color() },
  uHorizonte: { value: new Color() },
  uSol: { value: new Vector3(0, 1, 0) },
  uSolColor: { value: new Color() },
  uLuz: { value: 1 },
};
