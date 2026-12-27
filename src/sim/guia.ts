import type { Epoca, MaterialDef, Objeto, ObjetoDef, TecnicaDef, Uso } from './datos/tipos';
import type { Catalogo } from './objetos/mochila';

/** Respuestas en cristiano a «¿qué es esto?», «¿para qué sirve?» y «¿de dónde lo saco?». Todo sale de los datos. */
export class Guia {
  constructor(private epoca: Epoca, private cat: Catalogo) {}

  /** De dónde sale un objeto, una frase por camino. */
  origen(objeto: string): string[] {
    const e = this.epoca;
    const r: string[] = [];
    const nombres = (l: string[]) => {
      const u = [...new Set(l.map((x) => x.toLowerCase()))];
      return u.length > 1 ? `${u.slice(0, -1).join(', ')} y ${u.at(-1)}` : u[0];
    };
    const mano: string[] = [], util: string[] = [], suelo: string[] = [];
    const uso = { cortar: 'cortando', picar: 'picando', clavar: 'clavando' };
    let como: Uso = 'cortar';
    for (const x of [...e.flora, ...e.rocas, ...e.lejanas]) for (const a of x.aprovechar ?? []) {
      if (!a.da.some((d) => d.objeto === objeto)) continue;
      if (a.uso) { util.push(x.nombre); como = a.uso; } else mano.push(x.nombre);
    }
    for (const x of e.sueltos) if (x.aprovechar?.some((a) => a.da.some((d) => d.objeto === objeto))) suelo.push(x.nombre);
    if (suelo.length) r.push('Hay por el suelo.');
    if (mano.length) r.push(`A mano, de: ${nombres(mano)}.`);
    if (util.length) r.push(`Con herramienta, ${uso[como]}: ${nombres(util)}.`);
    const caza = e.animales.filter((a) => a.da.some((d) => d.objeto === objeto)).map((a) => a.nombre);
    if (caza.length) r.push(`Cazando: ${nombres(caza)}.`);
    const pesca = e.peces.filter((p) => p.da.some((d) => d.objeto === objeto)).map((p) => p.nombre);
    if (pesca.length) r.push(`Pescando: ${nombres(pesca)}.`);
    for (const t of e.tecnicas) if (t.resultado.objeto === objeto) r.push(`Se fabrica: ${t.piezas.map((p) => `${p.cuantos > 1 ? `${p.cuantos} × ` : ''}${this.cat.objetos.get(p.objeto)!.nombre.toLowerCase()}`).join(' + ')}${t.cerca ? ', junto a una hoguera' : ''}.`);
    return r;
  }

  /** Lo que se puede hacer con algo. */
  usos(objeto: string): TecnicaDef[] {
    return this.epoca.tecnicas.filter((t) => t.piezas.some((p) => p.objeto === objeto));
  }

  /** Qué gana o pierde un objeto por estar hecho de ese material. */
  porMaterial(m: MaterialDef): string[] {
    const p = m.propiedades;
    const r: string[] = [];
    if (p.durezaMohs) r.push(p.durezaMohs >= 6 ? 'Muy duro: pica y corta bien.' : p.durezaMohs >= 4 ? 'De dureza media.' : 'Más bien blando: pierde fuerza al golpear.');
    if (p.fragilidad !== null && p.durezaMohs) r.push(p.fragilidad >= 0.6 ? 'Salta en lascas con mucho filo, pero se parte antes.' : p.fragilidad >= 0.35 ? 'Aguanta golpes; no saca filo.' : 'Tenaz: cede antes de partirse y dura mucho.');
    if (m.tenacidad) r.push(m.tenacidad > 0.85 ? 'De mango, de lo mejor: dura mucho.' : m.tenacidad > 0.6 ? 'De mango va bien.' : 'De mango es blanda y dura poco.');
    if ((p.toxicidad ?? 0) > 0.3) r.push('Cuidado: cruda es tóxica.');
    return r;
  }

  /** Nota en palabras para una eficacia. */
  static palabra(v: number): string {
    return v >= 2 ? 'Genial' : v >= 1.3 ? 'Muy bien' : v >= 0.8 ? 'Bien' : v >= 0.5 ? 'Regular' : 'Mal';
  }

  categoria(d: ObjetoDef): 'herramientas' | 'comida' | 'llevar' | 'materiales' {
    if (d.comestible) return 'comida';
    if (d.contenedor || d.bebida || d.abrigo) return 'llevar';
    return d.piezas.length > 1 || d.prende || d.pesca || (d.vida && !d.combustible && d.forma !== 'piedra') || this.epoca.tecnicas.some((t) => t.piezas.some((p) => p.rol === 'util' && p.objeto === d.id) && !d.combustible) ? 'herramientas' : 'materiales';
  }

  /** Cuánto le queda a algo, en palabras. */
  estado(o: Objeto): string {
    const d = this.cat.objetos.get(o.def)!;
    if (d.bebida) {
      const n = Math.round((1 - o.desgaste) * d.bebida.tragos);
      return n ? `${n} de ${d.bebida.tragos} tragos` : 'Vacío';
    }
    const q = 1 - o.desgaste;
    if (d.comestible?.aguanta) return q > 0.6 ? 'Fresco' : q > 0.25 ? 'Cómetelo pronto' : 'A punto de pasarse';
    if (!d.vida) return '';
    return q > 0.97 ? 'Nuevo' : q > 0.6 ? 'En buen estado' : q > 0.25 ? 'Gastado' : 'A punto de romperse';
  }
}
