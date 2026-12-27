import { prepararAtlas, REJILLA, type Atlas } from '../../../sim/mundo/real/atlas';

let hecho: Promise<Atlas> | undefined;
/** Trae el mapa real la primera vez que hace falta. Va comprimido en un trozo aparte: quien sigue en el mapa antiguo no lo descarga. */
export function cargarAtlas(): Promise<Atlas> {
  hecho ??= (async () => {
    const { default: texto } = await import('virtual:mapa-real');
    const comprimido = Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
    const b = await new Response(new Blob([comprimido]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
    const n = REJILLA * REJILLA;
    // Las alturas van con los octetos altos primero y como diferencia con las celdas de al lado: ocupan un tercio.
    const o = new Uint8Array(b), alturas = new Int16Array(n);
    for (let k = 0; k < n; k++) {
      const z = (o[k] << 8) | o[n + k], d = (z >> 1) ^ -(z & 1), i = k % REJILLA, j = k >= REJILLA;
      alturas[k] = d + (i && j ? alturas[k - 1] + alturas[k - REJILLA] - alturas[k - REJILLA - 1] : i ? alturas[k - 1] : j ? alturas[k - REJILLA] : 0);
    }
    return prepararAtlas({ alturas, paisajes: o.slice(n * 2, n * 3), futura: o.slice(n * 3, n * 4) });
  })();
  hecho.catch(() => { hecho = undefined; });
  return hecho;
}
