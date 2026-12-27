import { NIVEL_RAIZ, ladoNivel } from './malla';

export interface Parcela { nivel: number; ix: number; iz: number }
export const claveParcela = (nivel: number, ix: number, iz: number) => nivel * 1048576 + (ix + 512) * 1024 + (iz + 512);

export interface Seleccion {
  /** Parcelas que se dibujan: cubren todo el territorio, sin huecos ni solapes. */
  dibujar: Parcela[];
  /** Parcelas que faltan, de más a menos urgentes. */
  pedir: Parcela[];
}

const distancia = (cx: number, cz: number, nivel: number, ix: number, iz: number) => {
  const l = ladoNivel(nivel);
  const dx = Math.max(ix * l - cx, 0, cx - (ix + 1) * l);
  const dz = Math.max(iz * l - cz, 0, cz - (iz + 1) * l);
  return Math.hypot(dx, dz);
};

/**
 * Recorre el árbol de detalle. Una parcela solo se sustituye por sus cuatro
 * hijas cuando las cuatro están listas; hasta entonces se sigue viendo la madre.
 * Por eso no puede haber huecos en el terreno, cargue lo rápido o lento que cargue.
 */
export function seleccionar(
  cx: number, cz: number, factor: number, lista: (clave: number) => boolean,
): Seleccion {
  const dibujar: Parcela[] = [];
  const pedir: (Parcela & { u: number })[] = [];
  const visitar = (nivel: number, ix: number, iz: number) => {
    if (nivel > 0 && distancia(cx, cz, nivel, ix, iz) < factor * ladoNivel(nivel)) {
      let todas = true;
      for (let k = 0; k < 4; k++) {
        const hx = ix * 2 + (k & 1);
        const hz = iz * 2 + (k >> 1);
        if (!lista(claveParcela(nivel - 1, hx, hz))) {
          todas = false;
          pedir.push({ nivel: nivel - 1, ix: hx, iz: hz, u: distancia(cx, cz, nivel - 1, hx, hz) - nivel * 400 });
        }
      }
      if (todas) {
        for (let k = 0; k < 4; k++) visitar(nivel - 1, ix * 2 + (k & 1), iz * 2 + (k >> 1));
        return;
      }
    }
    dibujar.push({ nivel, ix, iz });
  };
  // El territorio son cuatro parcelas raíz, de -8192 a 8192. Cerca del límite se añaden las de más allá.
  for (let ix = -2; ix <= 1; ix++) for (let iz = -2; iz <= 1; iz++) {
    if ((ix < -1 || iz < -1 || ix > 0 || iz > 0) && distancia(cx, cz, NIVEL_RAIZ, ix, iz) > 5200) continue;
    if (lista(claveParcela(NIVEL_RAIZ, ix, iz))) visitar(NIVEL_RAIZ, ix, iz);
    else pedir.push({ nivel: NIVEL_RAIZ, ix, iz, u: -1e9 });
  }
  pedir.sort((a, b) => a.u - b.u);
  return { dibujar, pedir };
}
