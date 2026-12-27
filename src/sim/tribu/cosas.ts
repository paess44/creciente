import type { Aprovechamiento } from '../datos/tipos';
import { LUGARES } from '../lugares';
import { radioDe, type Blanco } from '../mundo/recursos';
import { destreza, SABE } from './caracter';
import type { Mana, Persona } from './persona';
import type { Destino, Tribu } from './tribu';

/** Una cosa del mundo que se ha tocado y lo que se puede hacer con ella, lo más corriente primero. */
export interface Cosa {
  nombre: string;
  /** Qué da o qué es, en una línea. */
  da: string;
  x: number; z: number;
  /** Radio del aro que la señala. */
  r: number;
  tipo: 'planta' | 'piedra' | 'animal' | 'fuego' | 'cesto' | 'casa' | 'agua' | 'suelo';
  opciones: Destino[];
}

const lista = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0] ?? '');
/** Lo más que puede con una pieza una sola persona. */
const SOLO = 65;
const ICONO_FALTA = { cortar: 'Falta un hacha', picar: 'Falta una piedra dura para golpear', clavar: 'Falta una lanza' } as const;

function deRecurso(t: Tribu, b: Blanco): Cosa {
  const { catalogo: cat, recursos } = t.w;
  const el = b.elemento, todas = el.aprovechar!;
  const nombre = (id: string) => cat.objetos.get(id)!.nombre.toLowerCase();
  const que = [...new Set(todas.flatMap((a) => a.da.map((d) => nombre(d.objeto))))];
  const hay = todas.filter((a) => recursos.disponible(b.clave, a));
  const radio = radioDe(el, b.escala);
  const op = (a: Aprovechamiento): Destino => {
    const o = cat.objetos.get(a.da[0].objeto)!;
    const base = { x: b.x, z: b.z, verbo: a.verbo, nombre: o.nombre.toLowerCase() };
    if (!a.uso) return { ...base, que: 'coger', objetos: [o.id], mana: 'recoger' };
    const u = t.util(t.notaDe(a));
    return {
      ...base, que: 'util', mana: a.uso === 'picar' ? 'piedra' : 'talar', clave: b.clave, accion: a.id, material: el.id, radio,
      ...(u ? {} : { falta: ICONO_FALTA[a.uso], pide: a.uso === 'cortar' ? (a.aguante! >= 8 ? 'hacha' : 'cuchillo') : undefined }),
    };
  };
  const opciones = hay.map(op).sort((p, q) => Number(p.que === 'util') - Number(q.que === 'util'));
  opciones.push({ que: 'ir', x: b.x + radio + 0.8, z: b.z, verbo: 'Ir hasta allí', mana: 'rastrear' });
  const piedra = el.modelo === 'penasco' || el.modelo === 'aguja' || el.modelo === 'canto';
  return {
    nombre: el.nombre, da: hay.length ? `Da ${lista(que)}` : `Ya se ha recogido. Volverá a dar ${lista(que)}`, x: b.x, z: b.z, r: Math.max(0.8, radio + 0.5), tipo: piedra ? 'piedra' : 'planta', opciones,
  };
}

/** Qué hay donde se ha tocado. `margen`: metros que perdona el dedo. */
export function cosaEn(t: Tribu, x: number, z: number, margen: number): Cosa {
  const { lugares, recursos } = t.w;
  const m = Math.max(1, margen);
  const a = t.w.animales().map((q) => ({ q, d: Math.hypot(q.x - x, q.z - z) - q.def.forma.largo * 0.5 })).filter((q) => q.d < m + 0.6).sort((q, r) => q.d - r.d)[0]?.q;
  if (a) {
    const nombre = a.def.nombre.toLowerCase(), aqui = { x: a.x, z: a.z, nombre, animal: a.id };
    if (a.estado === 'muerto') return { nombre: a.def.nombre, da: 'Caza abatida', x: a.x, z: a.z, r: a.def.forma.largo * 0.7, tipo: 'animal', opciones: [{ ...aqui, que: 'cazar', verbo: 'Despiezar y traer', accion: 'despiezar', mana: 'cazar' }] };
    const fiera = a.def.caracter !== 'huye', grande = fiera || a.def.vida > SOLO;
    return {
      nombre: a.def.nombre, da: fiera ? 'Peligroso de cerca' : a.estado === 'huye' ? 'Se ha asustado' : 'Huye si oye pasos', x: a.x, z: a.z, r: Math.max(0.8, a.def.forma.largo * 0.7), tipo: 'animal',
      opciones: [
        { ...aqui, que: 'cazar', verbo: 'Cazar', mana: 'cazar', riesgo: 0.12, ...(grande ? { falta: 'Es mucho para una persona. Prepara una cacería en Tribu, Hacer' } : t.util(t.notaLanza) ? {} : { falta: ICONO_FALTA.clavar, pide: 'lanza' }) },
        { ...aqui, que: 'mirar', verbo: 'Observar de lejos', mana: 'rastrear', peligro: fiera ? nombre : undefined },
      ],
    };
  }
  const cosas = recursos.alAlcance(x, t.suelo(x, z), z, Math.min(6, m)).map((b) => {
    const hay = b.elemento.aprovechar!.filter((q) => recursos.disponible(b.clave, q));
    // Antes lo que destaca que la hierba, que está por todas partes, y antes lo que aún da algo.
    const hierba = b.elemento.modelo === 'hierba';
    return { b, hierba, n: b.distancia + (hierba ? m * 2 + 2 : 0) + (hay.length ? (hay.some((q) => !q.uso) ? 0 : 1) : 3) };
  }).filter((q) => !(q.hierba && q.b.distancia > 0.6)).sort((q, r) => q.n - r.n);
  const c = cosas[0];
  const sitio = lugares.lista.map((q) => ({ q, d: Math.hypot(q.x - x, q.z - z) - (q.tipo === 'choza' ? 1.6 : 0.5) })).filter((q) => q.d < m).sort((q, r) => q.d - r.d)[0];
  // Lo que está más cerca del dedo gana.
  const l = sitio && !(c && !c.hierba && c.b.distancia < Math.max(0, sitio.d)) ? sitio.q : undefined;
  if (l) {
    const aqui = { x: l.x, z: l.z };
    if (l.tipo === 'hoguera') {
      const h = Math.max(0, l.hasta - t.w.reloj.dias) * 24;
      return { nombre: 'Hoguera', da: h > 0 ? `Le queda leña para unas ${Math.max(1, Math.round(h))} horas` : 'Está apagada', ...aqui, r: 1.3, tipo: 'fuego', opciones: [{ ...aqui, que: 'fuego', verbo: 'Echar leña', mana: 'recoger' }, { ...aqui, x: l.x + 2.2, que: 'descansar', verbo: 'Sentarse al fuego' }] };
    }
    if (l.guarda) {
      const c0 = t.campamento, op: Destino[] = [];
      const NOM = { comida: 'comida', rama: 'leña', fibra: 'fibra', piedra: 'piedras' } as const;
      for (const af of ['comida', 'rama', 'fibra', 'piedra'] as const) {
        const objetos = t.queSirve(af), f = t.fuente(c0.x, c0.z, 90, objetos, c0);
        if (f) op.push({ que: 'coger', ...f, verbo: `Traer ${NOM[af]}`, nombre: NOM[af], objetos, mana: 'recoger' });
      }
      return { nombre: LUGARES[l.tipo].nombre, da: `Hay ${t.hay('comida')} raciones, ${t.hay('rama')} de leña, ${t.hay('fibra')} de fibra y ${t.hay('piedra')} piedras`, ...aqui, r: 0.9, tipo: 'cesto', opciones: op.length ? op.slice(0, 3) : [{ ...aqui, que: 'guardar', verbo: 'Guardar lo que lleva' }] };
    }
    return { nombre: LUGARES[l.tipo].nombre, da: LUGARES[l.tipo].texto, ...aqui, r: 2.1, tipo: 'casa', opciones: [{ ...aqui, que: 'descansar', verbo: 'Descansar aquí' }] };
  }
  if (t.hondo(x, z) > 0.06) {
    const o = t.orilla(x, z, 30, true) ?? { x, z };
    const dulce = t.orilla(x, z, 30);
    const u = t.util(t.notaPesca);
    return {
      nombre: dulce ? 'Agua dulce' : 'Agua salada', da: dulce ? 'Se puede beber y pescar' : 'No se puede beber', x, z, r: 1.2, tipo: 'agua',
      opciones: [...(dulce ? [{ que: 'agua' as const, ...dulce, verbo: 'Beber' }] : []), { que: 'pescar', ...o, verbo: 'Pescar', nombre: 'pescado', mana: 'rastrear', ...(u ? {} : { falta: 'Falta una lanza o un sedal', pide: 'lanza' }) }],
    };
  }
  if (c) return deRecurso(t, c.b);
  const lejos = Math.round(Math.hypot(x - t.campamento.x, z - t.campamento.z));
  return { nombre: 'Este sitio', da: lejos < 25 ? 'En el campamento' : `A ${lejos} metros de casa`, x, z, r: 0.9, tipo: 'suelo', opciones: [{ que: 'ir', x, z, verbo: 'Ir a mirar', mana: 'rastrear' }] };
}

export interface Candidato { p: Persona; porque: string }
const VA: Record<Mana, string> = { recoger: 'es quien más rápido recoge', talar: 'es quien mejor tala', piedra: 'es quien mejor golpea la piedra', manos: 'es quien mejor trabaja con las manos', cazar: 'es quien mejor caza', rastrear: 'es quien mejor lee el terreno' };
/** Quién iría, de mejor a peor, y por qué. Cuenta lo bien que se le da, lo cerca que está y lo descansado que anda. */
export function quienVa(t: Tribu, d: Destino): Candidato[] {
  const l = t.personas.filter((p) => t.disponible(p) && !t.pega(p, d)).map((p) => {
    const m = Math.hypot(p.e.x - d.x, p.e.z - d.z), des = d.mana ? destreza(p, d.mana) : 0.5;
    const sed = d.que === 'agua' ? (100 - p.cuerpo.agua) / 40 : d.que === 'descansar' ? p.cansancio / 40 : 0;
    // Lo de ir a coger cuatro bellotas no hace falta que lo haga quien mejor caza.
    return { p, m, des, n: des * (d.mana === 'recoger' ? 1.4 : 3) + sed - m / 55 - p.cansancio / 60 - (p.noQuiere > 0 ? 5 : 0) - (p.tarea && p.tarea.que !== 'descansar' && p.tarea.que !== 'charlar' ? 0.35 : 0) };
  }).sort((a, b) => b.n - a.n);
  const cerca = Math.min(...l.map((q) => q.m)), mejor = Math.max(...l.map((q) => q.des));
  return l.map((q) => ({
    p: q.p,
    porque: d.que === 'agua' ? 'es quien más sed tiene' : d.que === 'descansar' ? 'es quien más cansancio lleva' : d.mana && q.des >= mejor - 0.001 && mejor > 0.5 ? VA[d.mana] : q.m <= cerca + 4 ? 'está más cerca' : d.mana && q.des > 0.55 ? `${SABE[d.mana]} bien` : 'está libre',
  }));
}
