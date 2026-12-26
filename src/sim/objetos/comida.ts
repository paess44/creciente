import type { Objeto } from '../datos/tipos';
import type { Catalogo } from './mochila';

/** Hace pasar `dias` por la comida de una lista, a un ritmo (1 = al aire), y saca de ella la que se ha pasado. */
export function envejecer(lista: Objeto[], dias: number, ritmo: number, cat: Catalogo): Objeto[] {
  const fuera: Objeto[] = [];
  for (let i = lista.length - 1; i >= 0; i--) {
    const aguanta = cat.objetos.get(lista[i].def)?.comestible?.aguanta;
    if (!aguanta) continue;
    lista[i].desgaste += (dias * ritmo) / aguanta;
    if (lista[i].desgaste >= 1) fuera.push(...lista.splice(i, 1));
  }
  return fuera;
}
