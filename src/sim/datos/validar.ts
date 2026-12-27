import { LUGARES } from '../lugares';
import { BIOMAS, PARA, type Epoca, type Ficha } from './tipos';

const CERTEZAS = ['demostrado', 'probable', 'hipotesis'];

/** Devuelve los problemas de rigor y de coherencia de una época. Vacío = todo bien. */
export function validarEpoca(e: Epoca): string[] {
  const errores: string[] = [];
  const fuentes = new Set<string>();
  for (const f of e.fuentes) {
    if (fuentes.has(f.id)) errores.push(`fuente repetida: ${f.id}`);
    fuentes.add(f.id);
    if (!/^https:\/\//.test(f.url)) errores.push(`fuente sin enlace: ${f.id}`);
    if (!f.autores || !f.titulo || !f.anio) errores.push(`fuente incompleta: ${f.id}`);
  }

  const grupos: [string, Ficha[]][] = [
    ['bioma', e.biomas], ['flora', e.flora], ['roca', e.rocas], ['suelto', e.sueltos], ['de las afueras', e.lejanas],
    ['material', e.materiales], ['objeto', e.objetos], ['técnica', e.tecnicas], ['animal', e.animales], ['pez', e.peces], ['tribu', e.vecinos.pueblos],
  ];
  for (const [tipo, fichas] of grupos) {
    const ids = new Set<string>();
    for (const f of fichas) {
      const quien = `${tipo} ${f.id}`;
      if (ids.has(f.id)) errores.push(`${quien}: id repetido`);
      ids.add(f.id);
      const r = f.respaldo;
      if (!r) { errores.push(`${quien}: sin respaldo`); continue; }
      if (!r.epoca || !r.region) errores.push(`${quien}: falta época o región`);
      if (!CERTEZAS.includes(r.certeza)) errores.push(`${quien}: certeza inválida`);
      if (r.fuentes.length === 0 && !r.pendiente) errores.push(`${quien}: sin fuente y sin marcar pendiente`);
      if (r.fuentes.length === 0 && r.certeza === 'demostrado') errores.push(`${quien}: demostrado sin fuente`);
      for (const id of r.fuentes) if (!fuentes.has(id)) errores.push(`${quien}: fuente desconocida ${id}`);
    }
  }

  for (const b of BIOMAS) if (!e.biomas.some((x) => x.id === b)) errores.push(`falta el bioma ${b}`);
  const materiales = new Set(e.materiales.map((m) => m.id));
  const hitos = new Set(e.mundo.hitos.map((h) => h.id));
  const elementos = new Set([...e.flora, ...e.rocas, ...e.sueltos, ...e.lejanas].map((x) => x.id));
  for (const r of e.rocas) if (!materiales.has(r.material)) errores.push(`roca ${r.id}: material desconocido ${r.material}`);
  for (const x of [...e.flora, ...e.rocas, ...e.sueltos, ...e.lejanas]) {
    for (const c of [x.cercaDe ?? []].flat()) if (!hitos.has(c.hito)) errores.push(`${x.id}: hito desconocido ${c.hito}`);
  }
  for (const h of e.mundo.hitos) {
    if ('elemento' in h && !elementos.has(h.elemento)) errores.push(`hito ${h.id}: elemento desconocido`);
    if (h.respaldo && !h.respaldo.fuentes.length && !h.respaldo.pendiente) errores.push(`hito ${h.id}: sin fuente y sin marcar pendiente`);
    for (const id of h.respaldo?.fuentes ?? []) if (!fuentes.has(id)) errores.push(`hito ${h.id}: fuente desconocida ${id}`);
  }
  for (const m of e.materiales) {
    for (const id of m.fuentePropiedades.fuentes) if (!fuentes.has(id)) errores.push(`material ${m.id}: fuente desconocida ${id}`);
    if (m.fuentePropiedades.fuentes.length === 0 && !m.fuentePropiedades.pendiente) {
      errores.push(`material ${m.id}: propiedades sin fuente y sin marcar pendiente`);
    }
  }
  for (const o of e.objetos) {
    for (const p of o.piezas) for (const m of p.materiales) {
      if (!materiales.has(m)) errores.push(`objeto ${o.id}: material desconocido ${m}`);
    }
  }
  const objetos = new Map(e.objetos.map((o) => [o.id, o]));
  for (const x of [...e.flora, ...e.rocas, ...e.sueltos, ...e.lejanas]) for (const a of x.aprovechar ?? []) for (const d of a.da) {
    const o = objetos.get(d.objeto);
    if (!o) errores.push(`${x.id}: da un objeto desconocido ${d.objeto}`);
    else if (!o.piezas[0].materiales.includes(d.material)) errores.push(`${x.id}: ${d.objeto} no puede ser de ${d.material}`);
    if (a.uso && !a.aguante) errores.push(`${x.id}: ${a.id} necesita aguante`);
  }
  for (const a of e.animales) {
    if (!a.da.length) errores.push(`animal ${a.id}: no da nada`);
    for (const d of a.da) if (!objetos.get(d.objeto)?.piezas[0].materiales.includes(d.material)) errores.push(`animal ${a.id}: ${d.objeto} no puede ser de ${d.material}`);
    if (a.caracter !== 'huye' && (!a.enfado || !a.dano)) errores.push(`animal ${a.id}: ataca sin daño o sin distancia`);
    for (const b of Object.keys(a.densidad)) if (!(BIOMAS as readonly string[]).includes(b)) errores.push(`animal ${a.id}: bioma desconocido ${b}`);
  }
  for (const p of e.peces) {
    if (!p.da.length || p.hondo[0] >= p.hondo[1]) errores.push(`pez ${p.id}: no da nada o no tiene dónde nadar`);
    for (const d of p.da) if (!objetos.get(d.objeto)?.piezas[0].materiales.includes(d.material)) errores.push(`pez ${p.id}: ${d.objeto} no puede ser de ${d.material}`);
  }
  for (const o of e.objetos) if (!o.sirve && !o.futura) errores.push(`objeto ${o.id}: no dice para qué sirve`);
  const v = e.vecinos;
  const da = (q: string, d: { objeto: string; material: string }) => { if (!objetos.get(d.objeto)?.piezas[0].materiales.includes(d.material)) errores.push(`${q}: ${d.objeto} no puede ser de ${d.material}`); };
  for (const p of v.pueblos) {
    for (const d of p.sobra) da(`tribu ${p.id}`, d);
    for (const id of p.falta) if (!objetos.has(id)) errores.push(`tribu ${p.id}: objeto desconocido ${id}`);
  }
  for (const b of BIOMAS) if (v.hallazgos[b]) da(`hallazgo de ${b}`, v.hallazgos[b]); else errores.push(`falta el hallazgo de ${b}`);
  for (const h of e.mundo.hitos) if (!v.rumores[h.id]) errores.push(`falta el rumor de ${h.id}`);
  const edades = new Set(e.info.edades.map((x) => x.id));
  for (const t of e.tecnicas) {
    if (!edades.has(t.edad)) errores.push(`técnica ${t.id}: edad desconocida ${t.edad}`);
    if (!PARA.includes(t.para)) errores.push(`técnica ${t.id}: no dice para qué es`);
    if (!t.resultado.objeto === !t.resultado.lugar) errores.push(`técnica ${t.id}: debe dar un objeto o un lugar`);
    for (const p of [...t.piezas, t.resultado]) if (p.objeto && !objetos.has(p.objeto)) errores.push(`técnica ${t.id}: objeto desconocido ${p.objeto}`);
    if (t.exige && !t.fallo) errores.push(`técnica ${t.id}: exige algo pero no explica el fallo`);
  }
  const g = e.guia;
  const tecnicas = new Set(e.tecnicas.map((t) => t.id));
  const ids = [...g.pasos, ...g.objetivos, g.principal].map((x) => x.id);
  if (new Set(ids).size < ids.length) errores.push('guía: id repetido');
  for (const o of g.objetivos) if (!g.capitulos.some((c) => c.id === o.capitulo && !c.cerrado)) errores.push(`guía: ${o.id} no está en ningún capítulo abierto`);
  for (const t of [...g.pasos.flatMap((p) => p.tareas), ...g.objetivos.map((o) => o.tarea), ...g.principal.tareas]) {
    if (t.tecnica && !tecnicas.has(t.tecnica)) errores.push(`guía: técnica desconocida ${t.tecnica}`);
    if (t.objeto && !objetos.has(t.objeto)) errores.push(`guía: objeto desconocido ${t.objeto}`);
    if ((t.tipo === 'tecnica' || t.tipo === 'sabe') && !t.tecnica) errores.push('guía: tarea sin técnica');
  }
  const gente = e.tribu.personas;
  if (new Set(gente.map((p) => p.id)).size < gente.length) errores.push('tribu: persona repetida');
  if (gente.filter((p) => p.tu).length !== 1) errores.push('tribu: tiene que haber una sola persona de partida');
  const pasos = e.aprender.capitulos.flatMap((c) => c.pasos);
  if (new Set(pasos.map((p) => p.id)).size !== pasos.length) errores.push('aprender: pasos repetidos');
  for (const p of pasos) { const o = p.que.split(':')[1]; if ((p.que.startsWith('pide:') || p.que.startsWith('hecho:')) && !e.trato.pedir.some((q) => q.objeto === o)) errores.push(`aprender ${p.id}: no se puede pedir ${o}`); }
  const caracteres = new Set(e.trato.caracteres.map((c) => c.id));
  for (const p of gente) if (!p.caracter || !caracteres.has(p.caracter)) errores.push(`tribu: ${p.id} no tiene carácter`);
  for (const c of e.trato.caracteres) if (!c.no.length || !c.manera.length || !c.hola.length) errores.push(`carácter ${c.id}: le faltan frases`);
  for (const a of e.trato.asuntos) if (a.respuestas.length < 2 || a.respuestas.length > 3 || !a.dice.length) errores.push(`asunto ${a.id}: tiene que preguntar algo con dos o tres respuestas`);
  const males = new Set<string>(e.ingenio.problemas.map((p) => p.id));
  for (const i of e.ingenio.inventos) {
    if (!i.problemas.length || i.problemas.some((p) => !males.has(p))) errores.push(`invento ${i.id}: no arregla ningún problema conocido`);
    if (!LUGARES[i.lugar]) errores.push(`invento ${i.id}: lugar desconocido ${i.lugar}`);
    if (i.objeto && !objetos.has(i.objeto.id)) errores.push(`invento ${i.id}: objeto desconocido ${i.objeto.id}`);
    if (!i.idea || !i.fallo || !i.logrado || !i.efecto || !i.trae) errores.push(`invento ${i.id}: le falta contar algo`);
  }
  for (const p of e.trato.pedir) if (!e.tecnicas.some((t) => t.resultado.objeto === p.objeto)) errores.push(`pedir: nadie sabe hacer ${p.objeto}`);
  for (const id of e.tribu.oficios) {
    const t = e.tecnicas.find((q) => q.id === id);
    if (!t?.resultado.objeto || t.cerca) errores.push(`tribu: ${id} no se puede hacer sentado en el campamento`);
  }
  return errores;
}
