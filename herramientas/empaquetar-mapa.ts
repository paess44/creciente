import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import type { Plugin } from 'vite';

const N = 1024;
/** Junta los tres binarios de `mapa/` en un solo texto comprimido. `cargar.ts` hace el camino contrario. */
export function empaquetar(carpeta: string): string {
  const b = readFileSync(`${carpeta}/alturas.bin`), n = N * N;
  if (b.length !== n * 2) throw new Error('alturas.bin no mide lo que debe');
  const alto = Buffer.alloc(n), bajo = Buffer.alloc(n);
  const h = (k: number) => b.readInt16LE(k * 2);
  for (let k = 0; k < n; k++) {
    const i = k % N, j = k >= N;
    const d = h(k) - (i && j ? h(k - 1) + h(k - N) - h(k - N - 1) : i ? h(k - 1) : j ? h(k - N) : 0);
    const z = ((d << 1) ^ (d >> 31)) & 0xffff;
    alto[k] = z >> 8;
    bajo[k] = z & 255;
  }
  return deflateSync(Buffer.concat([alto, bajo, readFileSync(`${carpeta}/paisajes.bin`), readFileSync(`${carpeta}/costa_futura.bin`)]), { level: 9 }).toString('base64');
}
/** `import texto from 'virtual:mapa-real'` */
export function mapaReal(carpeta: string): Plugin {
  const id = 'virtual:mapa-real';
  return {
    name: 'mapa-real',
    resolveId: (q) => (q === id ? `\0${id}` : undefined),
    load: (q) => (q === `\0${id}` ? `export default ${JSON.stringify(empaquetar(carpeta))}` : undefined),
  };
}
