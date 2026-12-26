import type { Fuente, Ficha } from './datos/tipos';

/** Las ocho etapas del avance dentro del juego. No confundir con las fases de `PLAN.md`, que son el orden en que se programa. */
export interface Etapa {
  id: number;
  nombre: string;
  desde: number;
  hasta: number;
  /** Edad de `epoca.json` a la que corresponde en la interfaz actual. */
  edad: string;
  /** Verdadero si sus fichas están completas; si no, solo hay esquema. */
  completa: boolean;
  vive: string;
  mecanica: string[];
  problemas: string[];
  /** Datos con fuente que sostienen algún problema de la etapa. */
  apoyo?: { texto: string; fuentes: string[] }[];
  /** Cómo se vivía junto a otros. Sin fuentes, está pendiente y el texto lo dice. */
  convivencia?: { texto: string; fuentes: string[] }[];
  hito: { texto: string; condiciones: string[] };
}
export interface Recurso { id: string; nombre: string }

export interface Requisitos {
  /** Conocimiento: otras técnicas que hay que saber. */
  tecnicas: string[];
  /** Recursos del mundo o productos de otras técnicas, herramientas incluidas. */
  materiales: string[];
  temperaturaC?: [number, number];
  atmosfera?: 'con oxígeno' | 'pobre en oxígeno';
  gente?: number;
  /** Hace falta comida de sobra para dedicarse a esto. */
  excedente?: boolean;
}

export interface FichaTecnica extends Ficha {
  etapa: number;
  /** Años, negativos antes de Cristo. */
  fecha: [number, number];
  /** Se conocía ya antes del año en que empieza la partida. */
  yaSeSabia?: boolean;
  requiere: Requisitos;
  produce: string[];
  /** Técnicas de `tecnicas.json` que ya se pueden jugar. */
  juego?: string[];
  principio: string;
  // Lo que sigue es obligatorio en las etapas completas.
  acciones?: string[];
  calidad?: { mala: string; buena: string; excelente: string };
  fallos?: string[];
  pistas?: string[];
  coste?: string;
}

export interface Cronologia { etapas: Etapa[]; recursos: Recurso[]; fichas: FichaTecnica[]; fuentes: Fuente[] }

/** Qué técnicas permite cada una. Se calcula al revés de los requisitos, así nunca se contradicen. */
export function facilita(fichas: FichaTecnica[]): Map<string, string[]> {
  const m = new Map<string, string[]>(fichas.map((f) => [f.id, []]));
  for (const f of fichas) for (const t of f.requiere.tecnicas) m.get(t)?.push(f.id);
  return m;
}

/** Técnicas que se pueden llegar a hacer empezando sin nada, solo con lo que da el mundo. */
export function alcanzables(c: Pick<Cronologia, 'recursos' | 'fichas'>): Set<string> {
  const hay = new Set(c.recursos.map((r) => r.id));
  const sabe = new Set<string>();
  for (let cambia = true; cambia;) {
    cambia = false;
    for (const f of c.fichas) {
      if (sabe.has(f.id) || !f.requiere.tecnicas.every((t) => sabe.has(t)) || !f.requiere.materiales.every((m) => hay.has(m))) continue;
      sabe.add(f.id);
      for (const p of f.produce) hay.add(p);
      cambia = true;
    }
  }
  return sabe;
}

/** Cadenas de requisitos que vuelven al principio. */
export function circulos(fichas: FichaTecnica[]): string[][] {
  const por = new Map(fichas.map((f) => [f.id, f]));
  const estado = new Map<string, 'dentro' | 'hecho'>();
  const salida: string[][] = [];
  const visitar = (id: string, camino: string[]) => {
    if (estado.get(id) === 'hecho') return;
    if (estado.get(id) === 'dentro') { salida.push([...camino.slice(camino.indexOf(id)), id]); return; }
    estado.set(id, 'dentro');
    for (const t of por.get(id)?.requiere.tecnicas ?? []) visitar(t, [...camino, id]);
    estado.set(id, 'hecho');
  };
  for (const f of fichas) visitar(f.id, []);
  return salida;
}

/** Revisa el árbol entero y devuelve los problemas, en palabras. Vacío si todo está bien. */
export function revisar(c: Cronologia): string[] {
  const mal: string[] = [];
  const ids = new Set(c.fichas.map((f) => f.id));
  const etapas = new Map(c.etapas.map((e) => [e.id, e]));
  const fuentes = new Set(c.fuentes.map((f) => f.id));
  const existe = new Set([...c.recursos.map((r) => r.id), ...c.fichas.flatMap((f) => f.produce)]);
  for (const [que, l] of [['ficha', c.fichas], ['recurso', c.recursos], ['fuente', c.fuentes]] as const) {
    const vistos = new Set<string>();
    for (const x of l) { if (vistos.has(x.id)) mal.push(`${que} repetida: ${x.id}`); vistos.add(x.id); }
  }
  for (const f of c.fichas) {
    const e = etapas.get(f.etapa);
    if (!e) { mal.push(`${f.id}: etapa ${f.etapa} no existe`); continue; }
    const r = f.respaldo;
    if (!r.fuentes.length && !r.pendiente) mal.push(`${f.id}: sin fuente y sin marcar como pendiente`);
    if (r.pendiente && r.certeza === 'demostrado') mal.push(`${f.id}: pendiente y demostrado a la vez`);
    for (const x of r.fuentes) if (!fuentes.has(x)) mal.push(`${f.id}: fuente desconocida ${x}`);
    if (!r.epoca || !r.region || !f.principio || !f.produce.length) mal.push(`${f.id}: faltan época, región, principio o producto`);
    if (f.fecha[0] > f.fecha[1]) mal.push(`${f.id}: fechas al revés`);
    if (f.fecha[0] >= e.hasta || f.fecha[1] < e.desde) mal.push(`${f.id}: su fecha (${f.fecha.join(' a ')}) no cae en la etapa ${e.id}`);
    for (const t of f.requiere.tecnicas) {
      if (!ids.has(t)) mal.push(`${f.id}: pide una técnica desconocida, ${t}`);
      else if (c.fichas.find((x) => x.id === t)!.etapa > f.etapa) mal.push(`${f.id}: pide ${t}, que es de una etapa posterior`);
    }
    for (const m of f.requiere.materiales) if (!existe.has(m)) mal.push(`${f.id}: pide un material que nadie produce, ${m}`);
    if (e.completa && !(f.acciones?.length && f.calidad && f.fallos?.length && f.pistas?.length && f.coste)) mal.push(`${f.id}: ficha incompleta`);
  }
  for (const e of c.etapas) for (const a of [...(e.apoyo ?? []), ...(e.convivencia ?? [])]) for (const x of a.fuentes) if (!fuentes.has(x)) mal.push(`etapa ${e.id}: fuente desconocida ${x}`);
  for (const x of circulos(c.fichas)) mal.push(`círculo: ${x.join(' → ')}`);
  const llega = alcanzables(c);
  for (const f of c.fichas) if (!llega.has(f.id)) mal.push(`${f.id}: imposible de alcanzar`);
  return mal;
}

/** Fuentes que se citan en alguna ficha o en los problemas de una etapa. */
export const citadas = (c: Cronologia) => new Set([...c.fichas.flatMap((f) => f.respaldo.fuentes), ...c.etapas.flatMap((e) => [...(e.apoyo ?? []), ...(e.convivencia ?? [])].flatMap((a) => a.fuentes))]);

// ── Documento ──
const anio = (a: number) => String(-a).replace(/\B(?=(\d{3})+$)/g, '.');
const nodo = (id: string) => id.replaceAll('-', '_');

/** Árbol en Mermaid de unas etapas. Lo que viene de etapas anteriores sale con borde discontinuo. */
export function mermaid(c: Cronologia, etapas: number[]): string {
  const dentro = c.fichas.filter((f) => etapas.includes(f.etapa));
  const fuera = new Set(dentro.flatMap((f) => f.requiere.tecnicas).filter((t) => !dentro.some((f) => f.id === t)));
  const l = ['flowchart LR'];
  if (fuera.size) {
    l.push('  subgraph antes["De etapas anteriores"]');
    for (const t of fuera) l.push(`    ${nodo(t)}["${c.fichas.find((f) => f.id === t)!.nombre}"]:::antes`);
    l.push('  end');
  }
  for (const n of etapas) {
    const e = c.etapas.find((x) => x.id === n)!;
    l.push(`  subgraph etapa${n}["${n}. ${e.nombre}"]`);
    for (const f of dentro.filter((x) => x.etapa === n)) l.push(`    ${nodo(f.id)}["${f.nombre}"]:::${f.respaldo.pendiente ? 'pendiente' : f.respaldo.certeza}`);
    l.push('  end');
  }
  for (const f of dentro) for (const t of f.requiere.tecnicas) l.push(`  ${nodo(t)} --> ${nodo(f.id)}`);
  l.push('  classDef demostrado fill:#dbe8c4,stroke:#5f7a2c,color:#20180f', '  classDef probable fill:#f6e3b4,stroke:#a0762c,color:#20180f', '  classDef hipotesis fill:#e4dcea,stroke:#7a6a86,color:#20180f',
    '  classDef pendiente fill:#f3cfc4,stroke:#b04a30,color:#20180f,stroke-dasharray:5 3', '  classDef antes fill:#ffffff,stroke:#888888,color:#444444,stroke-dasharray:3 3');
  return l.join('\n');
}

const CERTEZA = { demostrado: 'Demostrado', probable: 'Probable', hipotesis: 'Hipótesis' };

/** `CRONOLOGIA.md` entero, a partir de los datos. */
export function documento(c: Cronologia): string {
  const s: string[] = [];
  const pone = facilita(c.fichas);
  const nombre = (id: string) => c.fichas.find((f) => f.id === id)!.nombre;
  const material = new Map([...c.recursos.map((r) => [r.id, r.nombre] as const)]);
  const fechas = (f: FichaTecnica) => (f.yaSeSabia ? `antes de ${anio(-10000)}` : `${anio(f.fecha[0])}-${anio(f.fecha[1])}`);
  const usadas = citadas(c);
  const total = (q: (f: FichaTecnica) => boolean) => c.fichas.filter(q).length;
  s.push('# Cronología: las ocho etapas', '',
    '> Este documento sale de `src/epocas/creciente-fertil/cronologia/`. No se edita a mano: se cambian los datos y se ejecuta `npm run cronologia`.', '',
    'Las **etapas** son el avance dentro del juego. Las **fases** de `PLAN.md` son el orden en que se programa. Todas las fechas son a. C., aproximadas y del Próximo Oriente, salvo que se diga otra zona.', '',
    `Hay ${c.fichas.length} técnicas: ${total((f) => !f.respaldo.pendiente && f.respaldo.certeza === 'demostrado')} demostradas, ${total((f) => !f.respaldo.pendiente && f.respaldo.certeza === 'probable')} probables, ${total((f) => !f.respaldo.pendiente && f.respaldo.certeza === 'hipotesis')} hipótesis con fuente y ${total((f) => !!f.respaldo.pendiente)} pendientes de fuente. Las etapas 1 y 2 están completas; de la 3 a la 8 solo hay esquema.`, '',
    '## Reglas de progresión', '',
    '- Nada se desbloquea por fecha ni por puntos: hacen falta material, herramienta, temperatura, conocimiento, gente y excedente.',
    '- Cada técnica pasa por tres niveles: descubierta, dominada y extendida.',
    '- Se cambia de etapa por cómo vive el grupo, con un hito de varias condiciones. Lo anterior sigue siendo útil.',
    '- Hay dos relojes: el año de la partida y la época real equivalente. Adelantarse o retrasarse no se castiga.', '',
    '## Árbol de dependencias', '',
    'Verde: demostrado. Amarillo: probable. Violeta: hipótesis. Rojo discontinuo: pendiente de fuente.', '',
    '### Etapas 1 y 2', '', '```mermaid', mermaid(c, [1, 2]), '```', '',
    '### Etapas 3 a 5', '', '```mermaid', mermaid(c, [3, 4, 5]), '```', '',
    '### Etapas 6 a 8', '', '```mermaid', mermaid(c, [6, 7, 8]), '```', '');
  for (const e of c.etapas) {
    s.push(`## ${e.id}. ${e.nombre} (${anio(e.desde)}-${anio(e.hasta)} a. C.)`, '', e.vive, '',
      `- **Mecánica:** ${e.mecanica.join(', ')}.`, `- **Problemas:** ${e.problemas.join(', ').toLowerCase()}.`, ...(e.apoyo ?? []).map((a) => `  - ${a.texto} ${a.fuentes.map((x) => `\`${x}\``).join(', ')}`), ...(e.convivencia ? ['- **Convivencia:**', ...e.convivencia.map((a) => `  - ${a.texto} ${a.fuentes.map((x) => `\`${x}\``).join(', ')}`.trimEnd())] : []), `- **Hito:** ${e.hito.texto}`, ...e.hito.condiciones.map((x) => `  - ${x}`), '',
      '| Técnica | Fecha a. C. | Región | Certeza | Fuentes | Facilita |', '|---|---|---|---|---|---|');
    const suyas = c.fichas.filter((f) => f.etapa === e.id);
    for (const f of suyas) s.push(`| ${f.nombre} | ${fechas(f)} | ${f.respaldo.region} | ${CERTEZA[f.respaldo.certeza]}${f.respaldo.pendiente ? ', **pendiente**' : ''} | ${f.respaldo.fuentes.map((x) => `\`${x}\``).join(', ') || 'ninguna'} | ${pone.get(f.id)!.map(nombre).join(', ') || '(nada todavía)'} |`);
    s.push('');
    const notas = suyas.filter((f) => f.respaldo.nota);
    if (notas.length) s.push('Notas:', '', ...notas.map((f) => `- **${f.nombre}.** ${f.respaldo.nota}`), '');
    if (e.completa) {
      s.push('<details><summary>Fichas completas</summary>', '');
      for (const f of suyas) {
        const q = f.requiere;
        const pide = [q.tecnicas.length ? `saber ${q.tecnicas.map((t) => nombre(t).toLowerCase()).join(', ')}` : '', q.materiales.map((m) => (material.get(m) ?? m.replaceAll('-', ' ')).toLowerCase()).join(', '), q.temperaturaC ? `${q.temperaturaC.join('-')} °C` : '', q.gente ? `${q.gente} personas` : '', q.excedente ? 'comida de sobra' : ''].filter(Boolean).join('; ');
        s.push(`#### ${f.nombre}`, '', `- **Requisitos:** ${pide}.`, `- **Acciones:** ${f.acciones!.join(', ')}.`, `- **Principio:** ${f.principio}`, `- **Resultado:** mal, ${f.calidad!.mala.toLowerCase()}; bien, ${f.calidad!.buena.toLowerCase()}; muy bien, ${f.calidad!.excelente.toLowerCase()}.`,
          `- **Fallos:** ${f.fallos!.join('. ')}.`, `- **Pistas:** ${f.pistas!.map((x) => `«${x}»`).join(' ')}`, `- **Coste:** ${f.coste}`, ...(f.juego ? [`- **Ya se juega:** ${f.juego.map((x) => `\`${x}\``).join(', ')}`] : []), '');
      }
      s.push('</details>', '');
    }
  }
  const temp = c.fichas.filter((f) => f.requiere.temperaturaC && f.requiere.temperaturaC[1] >= 600 && f.id !== 'fuego');
  s.push('## Temperaturas', '', '| Proceso | °C | Aire | Fuentes |', '|---|---|---|---|',
    ...temp.map((f) => `| ${f.nombre} | ${f.requiere.temperaturaC!.join('-')} | ${f.requiere.atmosfera ?? 'con oxígeno'} | ${f.respaldo.fuentes.map((x) => `\`${x}\``).join(', ') || 'pendiente'} |`), '',
    'Reducir el mineral (quitarle el oxígeno) y fundir el metal (hacerlo líquido, a 1085 °C en el cobre) son dos procesos distintos y van en fichas separadas.', '');
  s.push('## Fuentes', '', '«Texto»: he buscado los pasajes en el artículo. «Resumen»: solo he visto el resumen o lo que cita un buscador. «Cita por confirmar»: el enlace es bueno, pero no he podido contrastar autor, año o título en la página.', '', '| Id | Referencia | Comprobado |', '|---|---|---|',
    ...c.fuentes.filter((f) => usadas.has(f.id)).map((f) => `| \`${f.id}\` | ${f.autores} (${f.anio ?? 's. f.'}). [${f.titulo}](${f.url}). *${f.publicacion}* | ${f.comprobado}${f.citaPorConfirmar ? ', cita por confirmar' : ''} |`), '');
  return s.join('\n');
}
