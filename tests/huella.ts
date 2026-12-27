import { BIOMAS } from '../src/sim/datos/tipos';
import type { Capa } from '../src/sim/mundo/plantas';
import { montar } from './ayuda';

/** Resume en números el mundo de los primeros 4 × 4 km. Si cambia, se romperían las partidas ya empezadas. */
export function huella(semilla: number): Record<string, number> {
  const { gen, suelo, sembrador } = montar(semilla);
  let a = 2166136261;
  const mete = (n: number) => { a = Math.imul(a ^ Math.round(n * 1000), 16777619) >>> 0; };
  const sello = () => { const r = a; a = 2166136261; return r; };
  const w = new Float32Array(BIOMAS.length);
  for (let x = -2040; x <= 2040; x += 60) for (let z = -2040; z <= 2040; z += 60) mete(suelo.en(x, z));
  const alturas = sello();
  for (let x = -2040; x <= 2040; x += 120) for (let z = -2040; z <= 2040; z += 120) {
    gen.biomas(x, z, gen.altura(x, z), 0.1, w);
    for (let i = 0; i < 6; i++) mete(w[i]);
  }
  const biomas = sello();
  let plantas = 0;
  for (const [capa, lado] of [['alta', 64], ['baja', 32]] as [Capa, number][]) for (let i = 0; i < 26; i++) {
    const c = sembrador.generar(capa, Math.floor((-1950 + i * 151) / lado), Math.floor((1900 - i * 143) / lado));
    for (const t of c.tipos) {
      for (const l of sembrador.elementos[t.elemento].id) mete(l.charCodeAt(0));
      for (let k = t.desde * 4; k < (t.desde + t.cuantos) * 4; k++) mete(c.datos[k]);
      plantas += t.cuantos;
    }
  }
  return { alturas, biomas, siembra: sello(), plantas };
}
