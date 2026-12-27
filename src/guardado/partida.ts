import type { EstadoPersonaje, Modo } from '../sim/personaje/personaje';
import type { Tierra } from '../epocas';
import type { Inventario } from '../sim/datos/tipos';
import { inventarioVacio } from '../sim/datos/inventario';
import { mapaVacio, type MapaGuardado } from '../sim/mapa';
import type { Cambios } from '../sim/mundo/recursos';
import { saberVacio, type Saber } from '../sim/objetos/taller';
import type { Suelto } from '../sim/faena';
import { cuerpoSano, type EstadoCuerpo } from '../sim/cuerpo';
import type { Cazados } from '../sim/fauna';
import { guiaVeterana, MAX_ELEGIDOS, type GuiaGuardada } from '../sim/consejero';
import { LUGARES, type DatoLugar, type Lugar } from '../sim/lugares';
import { ingenioNuevo, type IngenioGuardado } from '../sim/tribu/ingenio';
import type { ObraTribu, TribuGuardada } from '../sim/tribu/persona';
import { aprendeNuevo, type AprendeGuardado } from '../sim/aprende';
import { asuntosNuevos, type AsuntosGuardados } from '../sim/tribu/asuntos';
import { sociedadNueva, type Salida, type SociedadGuardada } from '../sim/tribu/sociedad';
import type { PersonaDef } from '../sim/datos/tipos';

export const VERSION = 10;

export interface Partida {
  juego: 'creciente';
  version: number;
  epoca: string;
  /** En qué mapa se juega. Las partidas de antes del mapa real siguen en el suyo. */
  tierra: Tierra;
  semilla: number;
  dias: number;
  personaje: EstadoPersonaje;
  camara: { yaw: number; pitch: number; zoom: number };
  inventario: Inventario;
  /** Lo que ya se ha visto y se sabe hacer. */
  saber: Saber;
  mapa: MapaGuardado;
  /** Plantas y rocas aprovechadas, y objetos por el suelo. */
  cambios: Cambios;
  sueltos: Suelto[];
  cuerpo: EstadoCuerpo;
  /** Hogueras, camas, chozas y sitios de guardar, con lo que tienen dentro. */
  lugares: Lugar[];
  cazados: Cazados;
  refugio: { x: number; z: number } | null;
  guia: GuiaGuardada;
  /** Las demás personas y su campamento. Quien juega desde el principio sigue en `personaje`, `inventario` y `cuerpo`. */
  tribu: TribuGuardada | null;
  /** Metas, ánimo, salidas y trato con otras tribus. */
  sociedad: SociedadGuardada;
  /** Lo que la tribu ha preguntado y cuándo toca volver a preguntar. */
  asuntos: AsuntosGuardados;
  /** Por dónde va la guía. */
  aprender: AprendeGuardado;
  /** Viene de una versión en la que cada cual llevaba sus cosas encima. No se guarda. */
  vieja?: boolean;
  segundosJugados: number;
  guardada: string;
}

export function aTexto(p: Partida): string {
  return JSON.stringify(p);
}

const num = (v: unknown, nombre: string): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`Dato no válido en la partida: ${nombre}`);
  return v;
};
const MODOS: Modo[] = ['suelo', 'aire', 'trepar', 'resbalar', 'nadar', 'descansar'];

const lista = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const textos = (v: any): Partial<Saber> => Object.fromEntries(['vistos', 'hechas', 'ensayos'].map((k) => [k, lista(v?.[k]).filter((x) => typeof x === 'string')]));
const esObjeto = (o: any): boolean => typeof o?.def === 'string' && Array.isArray(o.piezas) && o.piezas.length > 0 && Number.isFinite(o.desgaste)
  && o.piezas.every((p: any) => typeof p?.material === 'string' && Number.isFinite(p.masaKg));
function inventario(v: any): Inventario {
  const r = inventarioVacio();
  r.carga = lista(v?.carga).filter(esObjeto);
  r.mano = typeof v?.mano === 'string' ? v.mano : null;
  r.puesto = typeof v?.puesto === 'string' ? v.puesto : null;
  r.barra = r.barra.map((_, i) => (typeof v?.barra?.[i] === 'string' ? v.barra[i] : null));
  return r;
}

function guia(v: any): GuiaGuardada {
  const r = guiaVeterana();
  if (!v || typeof v !== 'object') return r;
  const h = v.humo;
  return {
    activa: v.activa !== false,
    primerDia: v.primerDia === true,
    cuenta: v.cuenta && typeof v.cuenta === 'object' ? Object.fromEntries(Object.entries(v.cuenta).filter(([, n]) => Number.isFinite(n))) as Record<string, number> : {},
    hechos: lista(v.hechos).filter((x) => typeof x === 'string'),
    elegidos: lista(v.elegidos).filter((x) => typeof x === 'string').slice(0, MAX_ELEGIDOS),
    humo: Number.isFinite(h?.x) && Number.isFinite(h?.z) ? { x: h.x, z: h.z, visto: !!h.visto } : null,
  };
}

const estado = (p: any): EstadoPersonaje => ({
  x: num(p.x, 'x'), y: num(p.y, 'y'), z: num(p.z, 'z'),
  vx: num(p.vx ?? 0, 'vx'), vy: num(p.vy ?? 0, 'vy'), vz: num(p.vz ?? 0, 'vz'),
  rumbo: num(p.rumbo, 'rumbo'),
  modo: MODOS.includes(p.modo) ? p.modo : 'aire',
  agachado: !!p.agachado,
  energia: Math.max(0, Math.min(100, num(p.energia, 'energía'))),
  agotado: !!p.agotado,
});
const cuerpo = (v: any): EstadoCuerpo => Object.fromEntries(Object.entries(cuerpoSano())
  .map(([k, n]) => [k, Number.isFinite(v?.[k]) ? Math.max(k === 'salud' ? 5 : 0, Math.min(100, v[k])) : n])) as unknown as EstadoCuerpo;

/** Lo que acaba escrito en pantalla no puede traer etiquetas. */
const limpio = (t: string): string => t.replace(/[<>&"]/g, '').slice(0, 300);

const cauce = (l: any): [number, number, number][] | undefined => { const r = lista(l).filter((q) => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite)); return r.length > 1 ? r.slice(0, 200) as [number, number, number][] : undefined; };
/** Lo que se recuerda de un invento. Si falta algo, vale como recién hecho. */
function dato(tipo: string, v: any): DatoLugar {
  const uno = (n: any, si: number, max = 1) => (Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : si);
  return {
    ...(typeof v?.quien === 'string' ? { quien: limpio(v.quien) } : {}),
    ...(tipo === 'odres' ? { agua: uno(v?.agua, 0, 20) } : {}), ...(tipo === 'balsa' ? { agua: uno(v?.agua, 0.3) } : {}),
    ...(tipo === 'zanja' ? { cauce: cauce(v?.cauce), limpia: uno(v?.limpia, 1) } : {}), ...(tipo === 'pozo' ? { hondo: uno(v?.hondo, 2, 12) } : {}),
    ...(tipo === 'huerto' ? { fase: ['sembrado', 'maduro'].includes(v?.fase) ? v.fase : 'tierra', crece: uno(v?.crece, 0), riego: uno(v?.riego, 0) } : {}),
    ...(tipo === 'trampas' ? { n: Math.floor(uno(v?.n, 0, 4)), crece: uno(v?.crece, 0) } : {}),
  };
}
const CON_DATO = ['odres', 'balsa', 'zanja', 'pozo', 'huerto', 'trampas', 'tumba', 'secadero', 'lenera', 'granero', 'cantera'];
function ingenio(v: any, dias: number): IngenioGuardado {
  const r = ingenioNuevo(dias);
  if (!v || typeof v !== 'object') return r;
  const q = v.quiere, n = (x: any, si: number) => (Number.isFinite(x) ? x : si);
  return {
    nivel: Object.fromEntries(Object.entries(numeros(v.nivel)).map(([k, x]) => [k, Math.max(0, Math.min(100, x))])), hechos: numeros(v.hechos), fallos: numeros(v.fallos), pausa: numeros(v.pausa),
    ideas: Object.fromEntries(Object.entries(v.ideas ?? {}).filter(([, i]: any) => typeof i?.quien === 'string' && typeof i.problema === 'string' && Number.isFinite(i.dia))) as IngenioGuardado['ideas'],
    quiere: typeof q?.id === 'string' && typeof q.quien === 'string' && Number.isFinite(q.dia) ? { id: q.id, quien: q.quien, dia: q.dia } : null,
    ...(['x', 'z', 'dias'].every((k) => Number.isFinite(v.aqui?.[k])) ? { aqui: { x: v.aqui.x, z: v.aqui.z, dias: Math.max(0, v.aqui.dias) } } : {}),
    perdida: Math.max(0, n(v.perdida, 0)), dia: Math.min(Math.floor(dias), n(v.dia, r.dia)), repaso: Math.min(dias, n(v.repaso, dias)),
  };
}

/** Una persona con datos dañados se rehace; las demás no se tocan. */
function tribu(v: any, dias: number): TribuGuardada | null {
  const c = v?.campamento;
  if (!Number.isFinite(c?.x) || !Number.isFinite(c?.z)) return null;
  const t = (q: any) => (q && typeof q.que === 'string' && ['va', 'hace', 'vuelve'].includes(q.fase) && [q.x, q.z, q.t, q.dura, q.cerca].every(Number.isFinite) ? q : null);
  const COLOR = /^#[0-9a-f]{6}$/;
  const defs = lista(v.nuevas).filter((q): q is PersonaDef => typeof q?.id === 'string' && typeof q.nombre === 'string' && Number.isFinite(q.anios) && ['rama', 'comida', 'fibra', 'piedra'].includes(q.suele)
    && ['piel', 'pelo', 'ropa', 'ribete'].every((k) => COLOR.test(q.aspecto?.[k])) && ['corto', 'moño', 'largo'].includes(q.aspecto.peinado) && Number.isFinite(q.aspecto.panza) && Number.isFinite(q.aspecto.talla));
  const o = v.obra;
  const dentro = (n: unknown, si: number) => (Number.isFinite(n) ? Math.max(0, Math.min(100, n as number)) : si);
  const opcional = (l: unknown) => (Array.isArray(l) ? l.filter((x) => typeof x === 'string') : undefined);
  return {
    ...(Array.isArray(v.pedidos) ? { pedidos: v.pedidos.filter((q: any) => Number.isInteger(q?.id) && typeof q.tecnica === 'string' && typeof q.quien === 'string').slice(0, 3).map((q: any) => ({ id: q.id, tecnica: q.tecnica, ...(typeof q.material === 'string' ? { material: q.material } : {}), quien: q.quien, fallos: dentro(q.fallos, 0) })) } : {}),
    ...(opcional(v.vistos) ? { vistos: opcional(v.vistos) } : {}), ...(opcional(v.hechas) ? { hechas: opcional(v.hechas) } : {}),
    nuevas: defs.map((q) => ({ ...q, nombre: limpio(q.nombre) })), idas: lista(v.idas).filter((x) => typeof x === 'string'),
    obra: o?.tipo in LUGARES && [o.x, o.y, o.z, o.giro, o.hecho, o.total].every(Number.isFinite) ? { ...(o as ObraTribu), ingenio: typeof o.ingenio === 'string' ? o.ingenio : undefined, cauce: cauce(o.cauce), quien: typeof o.quien === 'string' ? o.quien : undefined } : null,
    ...(typeof v.senderos === 'string' && /^[0-9a-z,;]*$/.test(v.senderos) ? { senderos: v.senderos } : {}),
    ingenio: ingenio(v.ingenio, dias),
    campamento: { x: c.x, z: c.z },
    personas: lista(v.personas).flatMap((p) => {
      try {
        return [{
          id: String(p.id), e: estado(p.e), inv: inventario(p.inv), cuerpo: cuerpo(p.cuerpo), cansancio: Math.max(0, Math.min(100, num(p.cansancio, 'cansancio'))),
          brazos: lista(p.brazos).filter(esObjeto), encargo: t(p.encargo),
          ...(p.fe === undefined ? {} : {
            fe: dentro(p.fe, 50), practica: Object.fromEntries(Object.entries(numeros(p.practica)).map(([k, n]) => [k, dentro(n, 0)])), mano: esObjeto(p.mano) ? p.mano : null, mayor: p.mayor === true,
            recuerdos: lista(p.recuerdos).filter((q) => Number.isFinite(q?.dia) && typeof q.texto === 'string').slice(-6).map((q) => ({ dia: q.dia, texto: limpio(q.texto), gusto: q.gusto < 0 ? -1 : 1 })),
          }),
          desde: Number.isFinite(p.desde) ? Math.min(p.desde, dias) : dias,
          sabe: lista(p.sabe).filter((q) => Number.isFinite(q?.x) && Number.isFinite(q?.z) && typeof q.a === 'string' && Number.isFinite(q.n) && Number.isFinite(q.dia)).slice(-16),
          achaque: ['edad', 'fiebre'].includes(p.achaque?.de) && Number.isFinite(p.achaque.dia) && Number.isFinite(p.achaque.fin) ? { de: p.achaque.de, dia: p.achaque.dia, fin: p.achaque.fin } : null,
        }];
      } catch { return []; }
    }),
  };
}

const numeros = (v: any): Record<string, number> => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, n]) => Number.isFinite(n))) as Record<string, number> : {});
function sociedad(v: any, dias: number): SociedadGuardada {
  const r = sociedadNueva(dias);
  if (!v || typeof v !== 'object') return r;
  const n = (x: any, si: number) => (Number.isFinite(x) ? x : si);
  const punto = (q: any) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite);
  return {
    animo: Math.max(0, Math.min(100, n(v.animo, r.animo))), meta: Math.max(0, Math.floor(n(v.meta, 0))), logrado: lista(v.logrado).filter(Number.isInteger), cuenta: numeros(v.cuenta),
    pueblos: Object.fromEntries(Object.entries(v.pueblos ?? {}).filter(([, t]: any) => Number.isFinite(t?.trato)).map(([k, t]: any) => [k, { trato: t.trato, aprendido: !!t.aprendido, invitado: !!t.invitado, ultima: n(t.ultima, -9), llego: n(t.llego, -9), ...(Number.isFinite(t.gente) ? { gente: Math.max(0, Math.min(200, Math.round(t.gente))) } : {}) }])),
    // Una salida con datos dañados se da por acabada: su gente aparece en casa.
    salidas: lista(v.salidas).filter((s): s is Salida => ['explorar', 'cazar', 'visitar', 'mudarse'].includes(s?.que) && ['va', 'alli', 'vuelve'].includes(s.fase) && lista(s.ruta).length > 1 && s.ruta.every(punto)
      && [s.id, s.tramo, s.en, s.t].every(Number.isFinite) && s.tramo < s.ruta.length && Array.isArray(s.quienes) && (s.que !== 'visitar' || typeof s.pueblo === 'string') && (s.que !== 'cazar' || typeof s.animal === 'string') && (s.que !== 'mudarse' || !!s.casa))
      .map((s) => ({ ...s, nombre: limpio(String(s.nombre)), carga: lista(s.carga).filter(esObjeto), notas: lista(s.notas).filter((x) => typeof x === 'string').map(limpio) })),
    climas: lista(v.climas).filter((x) => typeof x === 'string'), reparto: numeros(v.reparto),
    diario: lista(v.diario).filter((q) => Number.isFinite(q?.dia) && typeof q.texto === 'string').slice(0, 40).map((q) => ({ dia: q.dia, texto: limpio(q.texto) })),
    bebes: lista(v.bebes).filter((q) => Number.isFinite(q?.dia) && typeof q.nombre === 'string').map((q) => ({ dia: q.dia, nombre: limpio(q.nombre) })),
    ultima: { dia: n(v.ultima?.dia, r.ultima.dia), fiesta: n(v.ultima?.fiesta, -9), gente: n(v.ultima?.gente, dias), hambre: n(v.ultima?.hambre, 0) },
  };
}

function asuntos(v: any): AsuntosGuardados {
  const r = asuntosNuevos();
  return v && typeof v === 'object' ? {
    falta: Number.isFinite(v.falta) ? Math.max(0, Math.min(600, v.falta)) : r.falta, dia: numeros(v.dia), contestadas: Number.isFinite(v.contestadas) ? v.contestadas : 0,
    fiebres: lista(v.fiebres).filter((q) => typeof q?.id === 'string' && Number.isFinite(q.dia)).map((q) => ({ id: q.id, dia: q.dia })),
  } : r;
}
function aprender(v: any): AprendeGuardado {
  const t = (l: any) => lista(l).filter((x) => typeof x === 'string');
  return v && typeof v === 'object' ? { activa: v.activa !== false, cuenta: numeros(v.cuenta), avisos: t(v.avisos), saltos: t(v.saltos) } : aprendeNuevo();
}

/** Lee y comprueba una partida. Lanza un error legible si el archivo no sirve. */
export function deTexto(texto: string): Partida {
  let d: Record<string, any>;
  try {
    d = JSON.parse(texto);
  } catch {
    throw new Error('El archivo no es una partida o está dañado.');
  }
  if (!d || d.juego !== 'creciente') throw new Error('Este archivo no es una partida de este juego.');
  if (num(d.version, 'versión') > VERSION) throw new Error('La partida es de una versión más nueva del juego. Actualízalo primero.');
  if (d.version === 1) {
    // La versión 1 solo guardaba dónde estabas: el resto empieza de cero.
    d = { ...d, version: 2, inventario: undefined, saber: undefined, mapa: undefined, cambios: undefined, sueltos: undefined };
  }
  // La versión 2 no tenía cuerpo, animales ni fuego: lo que falta toma su valor inicial.
  // La versión 3 no tenía guía: a quien ya jugaba no se le vuelve a enseñar lo básico.
  // La versión 4 no tenía sitios de guardar, y la comida no se pasaba: sigue fresca.
  // La versión 5 no tenía más gente: el campamento se funda al abrirla, junto a su refugio.
  // La versión 7 no decía en qué mapa se jugaba porque solo había uno: ahí se quedan.
  // La versión 6 no tenía metas, otras tribus ni salidas: se empieza por la primera meta, con lo que ya hay hecho.
  // La versión 8 no tenía carácter, confianza, preguntas ni encargos de herramientas: todo el mundo empieza a medias de fiarse.
  // La versión 9 no llevaba la cuenta de los años, ni ideas, ni inventos: la edad cuenta desde el día en que se abre.
  const c = d.camara ?? {};
  return {
    juego: 'creciente',
    version: VERSION,
    epoca: String(d.epoca),
    tierra: d.version >= 8 && d.tierra === 'real' ? 'real' : 'antigua',
    semilla: num(d.semilla, 'semilla') >>> 0,
    dias: num(d.dias, 'tiempo'),
    personaje: estado(d.personaje ?? {}),
    camara: { yaw: num(c.yaw ?? 0, 'cámara'), pitch: num(c.pitch ?? 0.24, 'cámara'), zoom: num(c.zoom ?? 6, 'cámara') },
    inventario: inventario(d.inventario),
    saber: { ...saberVacio(), ...textos(d.saber) },
    mapa: { visto: typeof d.mapa?.visto === 'string' ? d.mapa.visto : mapaVacio().visto, marcas: lista(d.mapa?.marcas).filter((m) => Number.isFinite(m?.x) && Number.isFinite(m?.z)) },
    cambios: d.cambios && typeof d.cambios === 'object' ? d.cambios : {},
    sueltos: lista(d.sueltos).filter((q) => Number.isFinite(q?.x) && Number.isFinite(q?.y) && Number.isFinite(q?.z) && esObjeto(q?.o)),
    cuerpo: cuerpo(d.cuerpo),
    lugares: lista(d.lugares).filter((l) => l?.tipo in LUGARES && [l.x, l.y, l.z, l.giro, l.hasta].every(Number.isFinite))
      .filter((l) => l.tipo !== 'zanja' || cauce(l.dato?.cauce))
      .map((l) => ({ ...l, ...(LUGARES[l.tipo as Lugar['tipo']].guarda ? { guarda: lista(l.guarda).filter(esObjeto) } : {}), ...(CON_DATO.includes(l.tipo) ? { dato: dato(l.tipo, l.dato) } : {}) })),
    cazados: d.cazados && typeof d.cazados === 'object' ? Object.fromEntries(Object.entries(d.cazados).filter(([, c]) => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite))) as Cazados : {},
    refugio: Number.isFinite(d.refugio?.x) && Number.isFinite(d.refugio?.z) ? { x: d.refugio.x, z: d.refugio.z } : null,
    guia: guia(d.guia),
    tribu: tribu(d.tribu, num(d.dias, 'tiempo')),
    sociedad: sociedad(d.sociedad, num(d.dias, 'tiempo')),
    asuntos: asuntos(d.asuntos),
    aprender: aprender(d.aprender),
    ...(d.version < 9 ? { vieja: true } : {}),
    segundosJugados: num(d.segundosJugados ?? 0, 'tiempo jugado'),
    guardada: String(d.guardada ?? ''),
  };
}
