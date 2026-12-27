import type { Afan } from '../datos/tipos';
import { limitar } from '../nucleo/mates';
import { duraDe } from '../objetos/taller';
import { destreza } from './caracter';
import type { Mana, Persona, Sitio, Tarea } from './persona';
import { COMIDA, NOMBRE, type Tribu } from './tribu';

type Punto = { x: number; z: number };

/** Algo que alguien se plantea hacer: cuánto le pesa, por qué, y qué le frena. */
export interface Idea {
  /** Dicho en infinitivo: «ir a por leña». */
  texto: string;
  n: number;
  /** Por qué no es lo mejor ahora, si se sabe. */
  pero?: string;
  hacer: () => Tarea | null;
}

/** Metros por segundo con los que se echan cuentas. */
const PASO = 2;
const AFANES: Afan[] = ['comida', 'rama', 'fibra', 'piedra'];
const MANA: Record<Afan, Mana> = { comida: 'recoger', rama: 'talar', fibra: 'manos', piedra: 'piedra' };

/** Lo que se sabe entre todos de cómo está la casa. Se repasa cada poco. */
export interface Cuenta {
  /** Días que dura lo guardado, contando lo que ya viene de camino. */
  comida: number;
  /** Lo que falta de cada cosa, de 0 (hay de sobra) a 1 (no queda nada). */
  falta: Record<Afan, number>;
  /** Horas de luz que quedan. */
  luz: number;
  /** Quedan pocos días para que apriete el frío y no haya qué recoger. */
  invierno: boolean;
  /** Metros que hay que andar hasta algo de beber. */
  agua: number;
}

export function echarCuentas(t: Tribu): Cuenta {
  const vienen: Record<Afan, number> = { rama: 0, comida: 0, fibra: 0, piedra: 0 };
  for (const p of t.personas) if (p.tarea?.que === 'coger' && !p.tarea.alFuego) for (const a of AFANES) if (p.tarea.nombre === NOMBRE[a]) vienen[a] += p.brazos.length + (p.tarea.quedan ?? 0) * 0.7;
  const falta = {} as Cuenta['falta'];
  for (const a of AFANES) falta[a] = limitar(1 - (t.hay(a) + vienen[a]) / t.reserva(a), 0, 1);
  const d = (t.w.reloj.dias % t.w.reloj.def.diasPorAnio) / t.w.reloj.def.diasPorAnio;
  return {
    comida: (t.hay('comida') + vienen.comida) / (t.personas.length * COMIDA), falta,
    luz: Math.max(0, 20.2 - t.w.reloj.hora), invierno: d > 0.58 && d < 0.95, agua: t.beber(t.campamento)?.m ?? 999,
  };
}

/** Horas de juego que lleva ir a un sitio, hacer algo allí y volver. */
export function horasDe(t: Tribu, metros: number, faena = 14): number {
  return ((metros * 2) / PASO + faena) / (t.w.reloj.def.segundosPorDia / 24);
}

const dias = (n: number) => (n < 0.35 ? 'casi nada' : n < 1.2 ? 'un día' : `${Math.round(n)} días`);
function porqueDe(a: Afan, c: Cuenta, t: Tribu): string {
  if (a === 'comida') return c.comida < 1.2 ? `Queda comida para ${dias(c.comida)}` : c.invierno ? 'Llega el frío y entonces habrá poco que recoger' : `Hay para ${dias(c.comida)}: mejor no esperar a que falte`;
  if (a === 'rama') return t.w.reloj.hora > 14 && c.falta.rama > 0.6 ? 'Con esta leña el fuego no llega a mañana' : c.falta.rama > 0.6 ? 'Queda poca leña para el fuego' : 'Mejor tener leña antes de que haga falta';
  if (a === 'fibra') return c.falta.fibra > 0.6 ? 'Sin fibra no hay cordel ni cestos' : 'La fibra siempre acaba haciendo falta';
  return c.falta.piedra > 0.6 ? 'No quedan piedras para tallar' : 'Buenas piedras, buenas herramientas';
}

/** El mejor sitio que recuerda para algo, si aún se fía de su memoria. */
export function mejorSitio(t: Tribu, p: Persona, a: Afan): Sitio | undefined {
  const c = t.campamento, hoy = t.w.reloj.dias, tope = p.menor ? 48 : 105;
  let mejor: Sitio | undefined, n0 = 0;
  for (const s of p.sabe) {
    const d = Math.hypot(s.x - c.x, s.z - c.z);
    if (s.a !== a || s.n < 0.2 || hoy - s.dia > 7 || d > tope) continue;
    const n = s.n * 40 - d * 0.25 - (hoy - s.dia) * 3;
    if (!mejor || n > n0) { mejor = s; n0 = n; }
  }
  return mejor;
}
/** Si recuerda que por ahí ya no queda. */
export function agotado(t: Tribu, p: Persona, a: Afan, q: Punto): boolean {
  return p.sabe.some((s) => s.a === a && s.n < 0.1 && t.w.reloj.dias - s.dia < 1.5 && Math.hypot(s.x - q.x, s.z - q.z) < 16);
}
/** Al charlar se cuentan dónde han visto las cosas. Devuelve lo que ha aprendido la segunda persona. */
export function contarse(de: Persona, a: Persona): Sitio | undefined {
  const s = de.sabe.filter((q) => q.n > 0.3 && !a.sabe.some((o) => o.a === q.a && Math.hypot(o.x - q.x, o.z - q.z) < 14)).sort((q, r) => r.n - q.n)[0];
  if (s) a.anotar(s.a, s.x, s.z, s.n * 0.9, s.dia);
  return s;
}

/** Lo que podría hacer ahora, con lo que pesa cada cosa. */
export function pensar(t: Tribu, p: Persona, c: Cuenta): Idea[] {
  const { reloj } = t.w, casa = t.campamento, r: Idea[] = [];
  const otros = (q: (x: Tarea) => boolean) => t.personas.filter((o) => o !== p && o.tarea && q(o.tarea)).length;
  const aSitio = t.asiento(p), hora = reloj.hora, tarde = hora > 18;
  const cuerpo = p.cuerpo, cansa = p.cansancio;

  // ── Lo que hace falta en casa ──
  for (const a of AFANES) {
    if (p.menor && (a === 'piedra' || a === 'fibra')) continue;
    const falta = c.falta[a], s = mejorSitio(t, p, a);
    const m = s ? Math.hypot(s.x - casa.x, s.z - casa.z) : 45;
    const texto = `ir a por ${NOMBRE[a]}`, van = otros((x) => (x.que === 'coger' && x.nombre === NOMBRE[a]) || (x.que === 'lazos' && a === 'comida'));
    if (falta <= 0.04) { r.push({ texto, n: 1, pero: 'hay de sobra', hacer: () => null }); continue; }
    if (horasDe(t, m, 22) > c.luz) { r.push({ texto, n: 6, pero: 'anochecería antes de volver', hacer: () => null }); continue; }
    let n = 12 + 46 * Math.pow(falta, 0.7);
    // La comida y el fuego de esta noche no esperan.
    if (a === 'comida') n += c.comida < 0.8 ? 44 : c.comida < 1.8 ? 24 : c.invierno ? 12 : 0;
    if (a === 'rama' && falta > 0.55) n += hora > 13 ? 26 : 8;
    if (t.reparto[a]) n += t.reparto[a] > 0 ? 24 : -26;
    n += destreza(p, MANA[a]) * 16 + (p.def.suele === a ? 10 : 0) - m * 0.09 - cansa * 0.12 - van * (c.comida < 1 && a === 'comida' ? 2 : 8) - (p.menor ? 14 : 0);
    r.push({ texto, n, pero: van > 1 ? `ya van ${van}` : undefined, hacer: () => t.buscar(p, a, porqueDe(a, c, t)) });
  }

  // ── Trabajos en casa ──
  const o = t.obra;
  if (o && !p.menor) {
    const hay = otros((x) => x.que === 'obra'), caben = o.cauce ? 6 : 4;
    const lejos = Math.hypot(o.x - casa.x, o.z - casa.z);
    const texto = `ayudar con ${t.nombreObra(o)}`;
    if (hay >= caben) r.push({ texto, n: 8, pero: 'ya hay bastantes manos', hacer: () => null });
    else if (c.luz < 1) r.push({ texto, n: 8, pero: 'ya no se ve bien', hacer: () => null });
    else r.push({ texto, n: 58 + destreza(p, 'manos') * 10 - hay * 5 - lejos * 0.06 - cansa * 0.18 - (c.comida < 0.6 ? 26 : 0), pero: c.comida < 0.6 ? 'primero hay que comer' : undefined, hacer: () => t.aLaObra(p) });
  }
  const tec = p.menor ? undefined : t.oficio();
  if (tec) r.push({ texto: `hacer ${tec.nombre.toLowerCase()}`, n: 24 + destreza(p, 'manos') * 24 - otros((x) => x.que === 'oficio') * 10, hacer: () => t.empezar(p, { que: 'oficio', ...aSitio, cerca: 0.6, dura: duraDe(tec) * 3, prisa: false, tecnica: tec.id, nombre: tec.nombre.toLowerCase(), porque: 'Hay material y nadie lo está haciendo' }) });
  r.push(...t.ingenio.faenas(p, c));

  // ── Estar con los demás, descansar ──
  const amigo = t.personas.find((q) => q !== p && q !== t.dentro && q.tarea && !q.tarea.pedida && q.tarea.fase === 'hace' && (q.tarea.que === 'descansar' || (q.tarea.que === 'charlar' && !q.tarea.con)));
  if (amigo) r.push({ texto: `sentarse con ${amigo.def.nombre}`, n: (tarde ? 52 : 14) + (p.caracter.id === 'alegre' ? 10 : 0) - otros((x) => x.que === 'charlar') * 7, hacer: () => {
    const g = Math.atan2(p.e.x - amigo.e.x, p.e.z - amigo.e.z);
    return t.empezar(p, { que: 'charlar', x: amigo.e.x + Math.sin(g) * 1.1, z: amigo.e.z + Math.cos(g) * 1.1, cerca: 0.5, dura: 11 + t.w.azar() * 10, prisa: false, con: amigo.def.id, nombre: amigo.def.nombre, porque: tarde ? 'Al caer la tarde apetece compañía' : 'Quiere contarle lo que ha visto' });
  } });
  r.push({ texto: 'descansar', n: (tarde ? 42 : 8) + cansa * 0.62, hacer: () => t.empezar(p, { que: 'descansar', ...aSitio, cerca: 0.6, dura: tarde ? 26 : 12 + t.w.azar() * 10, prisa: false, porque: tarde ? 'Ya ha hecho bastante por hoy' : 'Recupera fuerzas para luego' }) });
  if (p.menor) r.push({ texto: 'jugar', n: 44 + t.w.azar() * 20 - cansa * 0.4, hacer: () => t.empezar(p, { que: 'corretear', ...t.alrededor(3, 11), cerca: 0.8, dura: 0.5, prisa: true, porque: 'Tiene ganas de jugar' }) });
  else {
    // Se explora por gusto o porque nadie sabe dónde queda lo que falta.
    const busca = AFANES.find((a) => c.falta[a] > 0.45 && !mejorSitio(t, p, a) && p.sabe.some((s) => s.a === a && s.n < 0.1));
    const n = 12 + destreza(p, 'rastrear') * 18 + (busca ? 34 : 0) - cansa * 0.2 - otros((x) => x.que === 'ir' && !x.pedida) * 12 - (cuerpo.salud < 60 ? 20 : 0);
    r.push({ texto: 'salir a explorar cerca', n: horasDe(t, 65) > c.luz ? 2 : n, pero: horasDe(t, 65) > c.luz ? 'queda poca luz' : undefined, hacer: () => {
      const q = t.alrededor(30, busca ? 100 : 78);
      return t.seLlega(casa, q) ? t.empezar(p, { que: 'ir', ...q, cerca: 2, dura: 7, prisa: false, porque: busca ? `Donde siempre ya no queda: busca otro sitio con ${NOMBRE[busca]}` : 'Quiere ver si hay huellas o algo nuevo' }) : null;
    } });
  }
  return r;
}

/** Elige lo que más pesa, con lo que cada cual tiene de imprevisible, y recuerda por qué ha dejado lo demás. */
export function escoger(t: Tribu, p: Persona, l: Idea[]): Tarea | null {
  const suelta = p.caracter.id === 'impaciente' || p.caracter.id === 'alegre' ? 11 : p.caracter.id === 'prudente' || p.caracter.id === 'paciente' ? 5 : 8;
  const q = l.map((i) => ({ i, n: i.n + (t.w.azar() - 0.5) * 2 * suelta })).sort((a, b) => b.n - a.n);
  for (const { i } of q.slice(0, 5)) {
    const x = i.hacer();
    if (!x) { i.pero ??= 'no sabe dónde'; continue; }
    p.piensa = {
      porque: x.porque,
      dudas: l.filter((o) => o !== i && (o.n > 14 || (o.pero && o.pero !== 'hay de sobra')) && o.texto !== 'jugar' && !(o.texto === 'descansar' && o.n < 34) && !o.texto.startsWith('sentarse')).sort((a, b) => b.n - a.n).slice(0, 2).map((o) => ({ texto: o.texto, pero: o.pero ?? (x.que === 'descansar' ? 'ahora no le quedan fuerzas' : x.que === 'ir' || x.que === 'charlar' ? 'ahora le apetece más esto' : 'esto corre más prisa') })),
    };
    return x;
  }
  return null;
}
