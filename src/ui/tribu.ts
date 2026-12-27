import type { Juego } from '../juego';
import { gentesDe } from '../render/pueblos';
import type { Afan, PersonaDef, TareaMeta } from '../sim/datos/tipos';
import { limitar } from '../sim/nucleo/mates';
import { AMIGOS, comoVa, TOPE, type AccionEncuentro, type QueSalida, type Salida, type SucesoSociedad } from '../sim/tribu/sociedad';
import type { Levantable } from '../sim/tribu/tribu';
import { COSTE } from '../sim/tribu/tribu';
import { destreza, SABE } from '../sim/tribu/caracter';
import { haciendo, type Mana, type Persona } from '../sim/tribu/persona';
import { cara, caraDe, fe } from './alta';
import { iconoLugar, trazo, TRAZOS } from './iconos';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

type Vista = 'gente' | 'ficha' | 'guia' | 'metas' | 'hacer' | 'tribus' | 'diario' | 'explorar' | 'cazar' | 'levantar' | 'grupo' | 'mudar' | 'ideas';
export interface DestinoMapa { x: number; z: number; nombre: string; pueblo?: string }
interface Plan { que: QueSalida; x: number; z: number; nombre: string; pueblo?: string; animal?: string; quienes: string[] }
interface Enlaces {
  avisar(t: string, ms?: number): void;
  suena(que: 'toca' | 'va' | 'no' | 'hecho' | 'gran'): void;
  /** Abre el mapa para señalar un sitio; con `null`, solo lo abre. */
  enMapa(titulo: string, alElegir: (d: DestinoMapa) => void): void;
  guardar(): void;
  /** Enseña a alguien en el mundo. */
  verA(p: Persona): void;
  cuaderno(): void;
  alAbrir(): void;
  /** Si hay algo abierto que no conviene tapar. */
  ocupado(): boolean;
  /** Se está leyendo la tarjeta de algo: las noticias esperan. */
  leyendo(): boolean;
}

const BANDERA = 'M6 21V4M6 5c4-2.500 8 2.500 13 0v8c-5 2.500-9-2.500-13 0';
const PASOS = 'M9 4c2 0 2.500 3 2 5s-3.500 2-4 0 0-5 2-5zM7.500 12l3-.5M15 11c2 0 2.500 3 2 5s-3.500 2-4 0 0-5 2-5zM13.500 19l3-.5';
const LANZA = 'M4 20L15 9M13 5l7-1-1 7-3 0-3-3zM5 14l5 5';
const CHOZA = 'M12 4L3 20h18zM12 11l-3.500 9h7zM10 2.500l4 3M14 2.500l-4 3';
const FIESTA = 'M12 3c3 4 5 6 5 9.500a5 5 0 0 1-10 0C7 10.500 8.500 9.500 9 7.500c1.500 1 2 2 2 3 1-2 1.500-4.500 1-7.500zM5 21h14';
const MANOS = 'M3 12l4-5 5 2 5-2 4 5-4 4-3 3-3-2-4 1zM12 9l-3 4';
const MUDA = 'M4 19l5-10 5 10zM14 12h7M18 8.500l3.500 3.500-3.500 3.500';
const GUIAS = 'M12 3a9 9 0 1 0 .01 0M15.5 8.5l-2 5-5 2 2-5z';
const IDEA = 'M9 18h6M10 21h4M8.500 15.500C6 14 5 12 5 9.500a7 7 0 0 1 14 0c0 2.500-1 4.500-3.500 6zM12 8v4M10 10l2 2 2-2';
const HECHO = 'M5 12.500l4.500 4.500L19 7.500';

/** Qué se puede hacer por cada tarea de una meta. */
const COMO: Record<TareaMeta, [texto: string, accion: string]> = {
  comida: ['Cazar juntos', 'ver:cazar'], lena: ['Repartir', 'ver:hacer'], chozas: ['Levantar', 'ver:levantar'], hoyos: ['Levantar', 'ver:levantar'], gente: ['', ''],
  salidas: ['Explorar', 'ver:explorar'], parajes: ['Explorar', 'ver:explorar'], climas: ['Explorar', 'ver:explorar'], conocidos: ['Buscarlos', 'ver:tribus'], amigos: ['Visitar', 'ver:tribus'],
  trueques: ['Visitar', 'ver:tribus'], sabe: ['Visitar', 'ver:tribus'], fiestas: ['Celebrar', 'ver:hacer'], encuentro: ['Visitar', 'ver:tribus'],
};
const REPARTO: [Afan, string][] = [['comida', 'Comida'], ['rama', 'Leña'], ['fibra', 'Fibra'], ['piedra', 'Piedra']];
const km = (m: number) => (m < 950 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
/** Ida y vuelta a buen paso, en minutos de reloj. */
const minutos = (m: number) => Math.max(1, Math.round((m * 2.4) / 13 / 60 + 0.4));
const suerteDice = (s: number) => (s > 0.75 ? 'Casi seguro' : s > 0.55 ? 'Buenas posibilidades' : s > 0.35 ? 'Puede salir mal' : 'Muy arriesgado');

/** Metas, acciones de la tribu, tratos con otras y lo que va pasando. */
export class TribuUI {
  private juego!: Juego;
  private vista: Vista = 'gente';
  private quien = '';
  private plan: Plan | null = null;
  private nuevaCasa: DestinoMapa | null = null;
  private pintado = '';
  private ultima = 0;
  private chip = '';
  private cola: { titulo: string; texto: string; gran: boolean }[] = [];
  private finNoticia = 0;
  private trata: Salida | null = null;
  private dicho = '';

  constructor(private en: Enlaces) {
    $('a-tribu').onclick = () => { if (this.abierto) this.cerrar(); else this.abrir(this.plan ? 'hacer' : undefined); en.suena('toca'); };
    $('b-meta').onclick = () => {
      const s = this.encuentro();
      if (s) this.hablar(s); else this.abrir(this.juego.aprende.paso ? 'guia' : 'metas');
      en.suena('toca');
    };
    $('panel').onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (b?.dataset.a) this.pulsar(b.dataset.a);
    };
    $('encuentro').onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (b?.dataset.a) this.responder(b.dataset.a);
    };
    $('noticia').onclick = () => { this.finNoticia = 0; };
  }

  poner(j: Juego): void {
    this.juego = j;
    this.pintado = this.chip = '';
    this.plan = null;
    this.trata = null;
    this.cola = [];
    $('encuentro').hidden = true;
    $('noticia').hidden = true;
    this.vista = 'gente';
    this.cerrar();
    j.alSociedad = (s) => this.contar(s);
  }

  get abierto(): boolean { return !$('panel').hidden; }
  get tratando(): boolean { return !!this.trata; }
  abrir(v: Vista = this.vista === 'grupo' ? 'hacer' : this.vista === 'guia' || this.vista === 'ficha' ? 'gente' : this.vista): void {
    this.en.alAbrir();
    this.vista = v;
    if (v === 'metas') this.juego.aprende.pasa('ve:metas');
    if (v === 'ficha') this.juego.aprende.pasa('ficha');
    this.pintado = '';
    $('panel').hidden = false;
    $('mandos').classList.add('conpanel');
    this.pintarPanel();
    $('panel').querySelector('.cuerpo')!.scrollTop = 0;
  }
  cerrar(): void {
    $('panel').hidden = true;
    $('mandos').classList.remove('conpanel');
  }

  ficha(p: Persona): void { this.quien = p.def.id; this.abrir('ficha'); }
  /** Una noticia con su momento: espera a que se lea la anterior. */
  /** Lo que quedaba por contar ya es viejo tras un salto. */
  callar(): void { this.cola = []; $('noticia').hidden = true; }
  noticia(titulo: string, texto: string, gran = false): void { this.cola.push({ titulo, texto, gran }); }

  // ── Lo que va pasando ──
  private contar(s: SucesoSociedad): void {
    if (s.que === 'encuentro' && s.salida) {
      if (this.juego.mirandoDesdeFuera && !this.en.ocupado() && !this.trata) { this.dicho = s.texto; this.hablar(s.salida); return; }
      this.en.avisar(`${s.titulo}: habéis llegado. ${s.texto}`, 5000);
      return;
    }
    if (s.que === 'meta') {
      const m = this.juego.sociedad.meta;
      this.cola.push({ titulo: `Conseguido: ${s.titulo}`, texto: `${s.texto}${m ? ` Ahora: ${m.nombre.charAt(0).toLowerCase()}${m.nombre.slice(1)}.` : ''}`, gran: true });
    } else if (s.titulo) this.cola.push({ titulo: s.titulo, texto: s.texto, gran: !!s.gran });
    else { this.en.avisar(s.texto, 3800); this.en.suena('va'); }
  }
  private noticias(t: number): void {
    const n = $('noticia');
    // Con el panel abierto las noticias esperan: taparían lo que se lee.
    if (t < this.finNoticia || this.abierto || this.trata || this.en.ocupado() || this.en.leyendo()) return;
    const q = this.cola.shift();
    if (!q) { if (!n.hidden) n.hidden = true; return; }
    n.hidden = false;
    n.className = q.gran ? 'gran' : '';
    n.querySelector('b')!.textContent = q.titulo;
    n.querySelector('span')!.textContent = q.texto;
    this.finNoticia = t + 3200 + q.texto.length * 45;
    this.en.suena(q.gran ? 'gran' : 'hecho');
  }

  /** Quien está ahora mismo ante otra tribu esperando respuesta. */
  private encuentro(): Salida | undefined {
    return this.juego.sociedad.g.salidas.find((s) => s.pueblo && s.fase === 'alli');
  }

  // ── Cada fotograma ──
  pintar(t: number): void {
    const j = this.juego;
    if (!j.mirandoDesdeFuera && this.abierto) this.cerrar();
    this.noticias(t);
    if (t - this.ultima < 350) return;
    this.ultima = t;
    this.pintarChip();
    if (this.abierto) this.pintarPanel();
  }
  private pintarChip(): void {
    const { sociedad } = this.juego, e = this.encuentro(), m = sociedad.meta;
    const q = sociedad.tareas().find((k) => !k.hecha), g = this.juego.aprende.paso;
    const html = e ? `<i>${trazo(MANOS)}</i><span><small>Os esperan</small><b>${sociedad.pueblo(e.pueblo!).nombre}</b></span>`
      : g ? `<i>${trazo(GUIAS)}</i><span><small>Guía: ${this.juego.aprende.capitulo!.nombre.toLowerCase()}</small><b>${g.haz}</b></span>${g.n > 1 ? `<em>${this.juego.aprende.van(g)}/${g.n}</em>` : ''}`
      : m && q ? `<i>${trazo(BANDERA)}</i><span><small>${m.nombre}</small><b>${q.texto}</b></span><em>${this.cuanto(q.hay)}/${q.n}</em>` : `<i>${trazo(BANDERA)}</i><span><small>Meta</small><b>${m ? m.nombre : 'La tribu más grande que se recuerda'}</b></span>`;
    if (html === this.chip) return;
    this.chip = html;
    $('b-meta').innerHTML = html;
    $('b-meta').classList.toggle('llama', !!e);
  }
  private cuanto(n: number): string {
    return Number.isInteger(n) ? String(n) : (Math.floor(n * 10) / 10).toString().replace('.', ',');
  }

  // ── Panel ──
  private pintarPanel(): void {
    const v = this.vista, pie = v === 'explorar' || v === 'cazar' || v === 'levantar' || v === 'mudar' || v === 'ideas' ? 'hacer' : v === 'grupo' ? 'hacer' : v === 'ficha' ? 'gente' : v;
    for (const b of $('panel').querySelectorAll<HTMLElement>('header [data-a^="ver:"]')) b.classList.toggle('activo', b.dataset.a === `ver:${pie}`);
    const html = { gente: () => this.gente(), ficha: () => this.fichaDe(), guia: () => this.guia(), metas: () => this.metas(), hacer: () => this.hacer(), tribus: () => this.tribus(), diario: () => this.diario(), explorar: () => this.explorar(), cazar: () => this.cazar(), levantar: () => this.levantar(), mudar: () => this.mudar(), ideas: () => this.ideas(), grupo: () => this.grupo() }[v]();
    if (html === this.pintado) return;
    this.pintado = html;
    const c = $('panel').querySelector('.cuerpo')!, y = c.scrollTop;
    c.innerHTML = html;
    c.scrollTop = y;
  }
  private barra(k: number, color = '#ffc65a'): string {
    return `<u style="--k:${limitar(k, 0, 1).toFixed(3)};--c:${color}"></u>`;
  }
  private atras(titulo: string, a = 'hacer'): string {
    return `<div class="miga"><button data-a="ver:${a}" aria-label="Atrás">${trazo('M14 5l-7 7 7 7')}</button><h3>${titulo}</h3></div>`;
  }

  // ── La gente ──
  private gente(): string {
    const { tribu } = this.juego;
    return `<div class="lista-gente">${tribu.personas.map((p) => `<button data-a="ficha:${p.def.id}"><i>${cara(p)}</i><span><b>${p.def.nombre}</b><small>${haciendo(p)}</small></span><em class="fe f${p.fe >= 72 ? 3 : p.fe >= 48 ? 2 : p.fe >= 26 ? 1 : 0}"><i></i><i></i><i></i></em></button>`).join('')}</div><p><small>Los puntos dicen cuánto se fía cada cual de ti.</small></p>`;
  }
  private fichaDe(): string {
    const { tribu, sociedad, epoca } = this.juego, p = tribu.personas.find((q) => q.def.id === this.quien);
    if (!p) return this.gente();
    const manas = (Object.keys(SABE) as Mana[]).map((m) => ({ m, n: destreza(p, m) })).sort((a, b) => b.n - a.n).slice(0, 3);
    const hola = p.caracter.hola[(p.def.nombre.length + Math.floor(sociedad.g.diario.length)) % p.caracter.hola.length];
    const def = epoca.info.tiempo;
    return `${this.atras(p.def.nombre, 'gente')}<div class="persona"><i>${cara(p)}</i><div><p class="dicho">«${hola}»</p><small>${p.anios} años${p.menor ? '. Es una criatura todavía' : ''}. ${haciendo(p)}.</small></div><button data-a="mira:${p.def.id}">${trazo(TRAZOS.otear)}Ver</button></div>
      <h4>${p.caracter.nombre}</h4><p>${p.caracter.texto}</p>
      <h4>Confianza</h4><p>${fe(p)}</p>${this.barra(p.fe / 100, p.fe < 26 ? '#ff9f86' : p.fe < 48 ? '#ffc65a' : '#9cc25a')}
      <h4>Lo que mejor se le da</h4><div class="manas">${manas.map((q) => `<div><b>${SABE[q.m].charAt(0).toUpperCase()}${SABE[q.m].slice(1)}</b>${this.barra(q.n, '#ffc65a')}</div>`).join('')}</div>
      <h4>Lo que recuerda</h4>${[...p.recuerdos].reverse().map((r) => `<p class="${r.gusto < 0 ? 'mal' : 'bien'}">${r.texto} <small>Día ${((r.dia - 1) % def.diasPorAnio) + 1}</small></p>`).join('') || '<p>Todavía nada contigo.</p>'}`;
  }

  // ── La guía ──
  private guia(): string {
    const a = this.juego.aprende, ahora = a.paso;
    if (!a.g.activa) return '<h3>Guía</h3><p>Está apagada. Lo que hagas se sigue contando.</p><button class="carta ancha" data-a="guia:pon"><span><b>Encender la guía</b></span></button>';
    return `${ahora ? `<div class="meta"><small>${a.capitulo!.nombre}</small><h3>${ahora.haz}</h3><p>${ahora.texto}</p><div class="pie-guia"><button data-a="guia:salta">Saltar este paso</button><button data-a="guia:quita">Apagar la guía</button></div></div>` : '<div class="meta"><h3>Guía terminada</h3><p>Ya lo sabes todo. Si quieres repasar algo, en Menú, Guía.</p></div>'}
      ${a.def.capitulos.map((c, i) => { const n = c.pasos.filter((p) => a.hecho(p)).length, abierto = c === a.capitulo; return `<h4>${i + 1}. ${c.nombre} <small>${n} de ${c.pasos.length}</small></h4>${abierto || n === c.pasos.length ? '' : `<p><small>${c.texto}</small></p>`}${abierto ? c.pasos.map((p) => `<div class="paso ${a.hecho(p) ? 'hecha' : ''} ${p === ahora ? 'ahora' : ''}"><i>${a.hecho(p) ? trazo(HECHO) : ''}</i><span>${p.haz}</span>${p.n > 1 ? `<em>${a.van(p)}/${p.n}</em>` : ''}</div>`).join('') : this.barra(n / c.pasos.length, '#9cc25a')}`; }).join('')}
      <button class="carta ancha" data-a="cuaderno">${trazo('M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 8h6M9 12h6')}<span><b>Cuaderno</b><small>Plantas, animales y piedras que habéis visto</small></span></button>`;
  }

  private metas(): string {
    const { sociedad: s, tribu, epoca } = this.juego, m = s.meta, an = Math.round(s.g.animo);
    const cifra = (n: string, t: string, mal = false) => `<div class="${mal ? 'mal' : ''}"><b>${n}</b><small>${t}</small></div>`;
    let h = `<div class="cifras">${cifra(String(s.bocas), s.g.bebes.length ? `personas, ${s.g.bebes.length} de pecho` : 'personas')}${cifra(this.cuanto(Math.min(99, s.diasComida)), 'días de comida', s.diasComida < 0.7)}${cifra(`${Math.min(tribu.plazas, s.bocas)}/${s.bocas}`, 'bajo techo', tribu.plazas < s.bocas)}${cifra(an > 70 ? 'Alto' : an > 45 ? 'Bueno' : an > 25 ? 'Bajo' : 'Mal', 'ánimo', an < 30)}</div>`;
    if (m) {
      h += `<div class="meta"><small>Meta ${s.g.meta + 1} de ${epoca.vecinos.metas.length}</small><h3>${m.nombre}</h3><p>${m.porque}</p>`;
      s.tareas().forEach((q, i) => {
        const [como, a] = COMO[m.tareas[i].que];
        h += `<div class="paso ${q.hecha ? 'hecha' : ''}"><i>${q.hecha ? trazo(HECHO) : ''}</i><span>${q.texto}${this.barra(q.hecha ? 1 : q.hay / q.n)}</span><em>${q.hecha ? q.n : this.cuanto(q.hay)}/${q.n}</em>${!q.hecha && como ? `<button data-a="${a}">${como}</button>` : ''}</div>`;
      });
      h += '</div>';
    } else h += '<div class="meta"><h3>La tribu más grande que se recuerda</h3><p>Has llegado al final de lo que hay por ahora. Podéis seguir viviendo, explorando y celebrando.</p></div>';
    const no = s.frena();
    h += `<h4>¿Vendrá más gente?</h4><p>${no ? `${no}.` : 'Sí: hay techo, comida y buen ánimo. Cualquier mañana llega alguien.'} <small>Caben ${TOPE}.</small></p>`;
    h += `<h4>El ánimo</h4><ul class="factores">${s.factores().map((f) => `<li class="${f.n < 0 ? 'mal' : f.n ? 'bien' : ''}">${f.texto}</li>`).join('')}</ul>`;
    const sig = epoca.vecinos.metas.slice(s.g.meta + 1, s.g.meta + 4);
    if (sig.length) h += `<h4>Después</h4><p class="despues">${sig.map((q) => q.nombre).join(' · ')}</p>`;
    return h;
  }

  private hacer(): string {
    const { sociedad: s, tribu } = this.juego;
    const carta = (a: string, icono: string, t: string, d: string, no?: string | null) => `<button class="carta" data-a="${a}" ${no ? 'disabled' : ''}>${trazo(icono)}<span><b>${t}</b><small>${no || d}</small></span></button>`;
    const fuera = s.g.salidas.filter((q) => q.nombre !== 'de vuelta');
    let h = '';
    for (const q of fuera) {
      const van = s.de(q), falta = q.fase === 'alli' ? '' : ` · ${Math.max(1, Math.round(s.falta(q) / 60))} min`;
      h += `<div class="fuera"><i>${van.slice(0, 4).map((p) => caraDe(p.def)).join('')}</i><span><b>${q.nombre}</b><small>${q.fase === 'va' ? 'De camino' : q.fase === 'alli' ? 'Están allí' : 'Vuelven a casa'}${falta}</small></span>${q.pueblo && q.fase === 'alli' ? `<button data-a="habla:${q.id}" class="principal">Hablar</button>` : q.fase === 'va' && q.que !== 'mudarse' ? `<button data-a="vuelve:${q.id}">Que vuelvan</button>` : ''}<button data-a="sigue:${q.id}">${trazo(TRAZOS.otear)}Ver</button></div>`;
    }
    if (tribu.obra) h += `<div class="fuera"><i>${trazo(CHOZA)}</i><span><b>${tribu.obra.ingenio ? 'Probando' : 'Levantando'} ${tribu.nombreObra(tribu.obra)}</b>${this.barra(tribu.obra.hecho / tribu.obra.total)}</span></div>`;
    h += `<div class="cartas">${carta('ver:explorar', PASOS, 'Explorar', 'Un grupo va a ver qué hay')}${carta('ver:cazar', LANZA, 'Cazar juntos', 'Cuantos más, mejor sale')}${carta('ver:levantar', CHOZA, 'Levantar', 'Chozas, cestos y hoyos')}${carta('ver:ideas', IDEA, 'Ideas', this.quePasa())}${carta('fiesta', FIESTA, 'Fiesta', s.invitados.length ? `Vendrán ${s.invitados.length} tribus` : `Cuesta ${Math.ceil(s.bocas * 1.5)} raciones y sube el ánimo`, s.pegaFiesta())}${carta('ver:tribus', MANOS, 'Visitar', 'Regalar, cambiar, aprender')}${carta('mudar', MUDA, 'Mudarse', 'Toda la tribu a otro sitio')}</div>`;
    h += '<h4>A qué se le da importancia</h4><div class="reparto">';
    for (const [k, n] of REPARTO) {
      const v = tribu.reparto[k];
      h += `<div><b>${n}</b><small>${tribu.hay(k)}</small>${([[-1, 'Poca'], [0, 'Normal'], [1, 'Mucha']] as const).map(([q, t]) => `<button data-a="reparto:${k}:${q}" class="${v === q ? 'activo' : ''}">${t}</button>`).join('')}</div>`;
    }
    return `${h}</div>`;
  }

  private explorar(): string {
    const { sociedad: s } = this.juego;
    const r = s.rumores().slice(0, 9);
    return `${this.atras('¿Qué queréis ir a ver?')}<button class="carta ancha" data-a="mapa">${trazo('M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14')}<span><b>Elegir en el mapa</b><small>Cualquier sitio, aunque nadie lo haya pisado</small></span></button><h4>Lo que se cuenta</h4>${r.map((q) => `<button class="rumor" data-a="rumor:${q.id}"><span>«${q.texto}»</span><em>${km(q.lejos)}</em></button>`).join('') || '<p>No queda ningún rumor por comprobar. Lo demás está en el mapa.</p>'}`;
  }
  private cazar(): string {
    const s = this.juego.sociedad, l = s.presas(5);
    return `${this.atras('¿Qué cazáis?')}${l.map((q) => `<button class="rumor" data-a="presa:${q.def.id}"><span><b>${q.def.nombre}</b><small>${suerteDice(q.suerte)} si van 5${q.def.caracter === 'embiste' ? ' · Puede embestir' : ''}</small></span><em>${km(q.lejos)}</em></button>`).join('') || '<p>Por aquí no quedan animales grandes. Quizá sea hora de mudarse.</p>'}<p><small>Con lanzas en el almacén o encima sale mejor. Al volver traen carne, pieles y hueso.</small></p>`;
  }
  private levantar(): string {
    const { tribu } = this.juego;
    const uno = (k: Levantable, t: string) => {
      const q = COSTE[k], no = tribu.pegaObra(k), n = k === 'choza' ? tribu.chozas().length : tribu.almacenes.filter((l) => l.tipo === k).length;
      const pide = [q.rama && `${q.rama} de leña`, q.fibra && `${q.fibra} de fibra`].filter(Boolean).join(' y ') || 'Solo trabajo';
      return `<button class="rumor" data-a="obra:${k}" ${no ? 'disabled' : ''}><span><b>${k === 'choza' ? 'Choza' : k === 'cesto' ? 'Cesto grande' : 'Hoyo con tapa'}</b><small>${t} ${pide}.${no ? ` <strong>${no}</strong>` : ''}</small></span><em>${n}</em></button>`;
    };
    return `${this.atras('¿Qué levantáis?')}${uno('choza', `Duermen ${tribu.porChoza} personas.`)}${uno('cesto', 'Guarda 40 kilos.')}${uno('hoyo', 'Guarda 90 kilos y la comida dura más del doble.')}<p><small>En el almacén: ${tribu.hay('rama')} de leña y ${tribu.hay('fibra')} de fibra.</small></p>`;
  }

  /** Lo que más aprieta ahora, en una frase. */
  private quePasa(): string {
    const [q] = this.juego.tribu.ingenio.problemas();
    return q.n >= 30 ? q.def.nombre : 'Inventar algo que haga falta';
  }
  /** Lo que falta en casa y lo que se podría probar para arreglarlo. */
  private ideas(): string {
    const { tribu, epoca } = this.juego, g = tribu.ingenio, q = g.g.quiere;
    const quien = (id: string) => tribu.personas.find((p) => p.def.id === id)?.def.nombre ?? 'Alguien';
    let h = `${this.atras('Lo que aprieta')}<div class="problemas">${g.problemas().map((p) => `<div>${p.def.nombre}${this.barra(p.n / 100, p.n > 55 ? '#ff9f86' : p.n > 30 ? '#ffc65a' : '#9cc25a')}</div>`).join('')}</div>`;
    if (q) h += `<div class="idea"><i>${iconoLugar(g.def(q.id).lugar)}</i><span><b>Quieren probar ${g.def(q.id).un}</b><small>${g.detalle(q.id)}. Lo están juntando.</small></span><button data-a="olvida">Dejarlo</button></div>`;
    const l = epoca.ingenio.inventos.map((i) => ({ i, hecho: g.tiene(i.id), idea: g.g.ideas[i.id], no: g.pega(i.id), n: Math.max(...i.problemas.map((p) => g.g.nivel[p as 'agua'] ?? 0)) }));
    const una = (x: (typeof l)[number]) => `<div class="idea ${x.hecho ? 'hecha' : x.no ? 'no' : ''}"><i>${iconoLugar(x.i.lugar)}</i><span><b>${x.i.nombre}</b><small>${x.hecho ? x.i.efecto : x.no ? `${x.no}.` : `${x.idea ? `Se le ha ocurrido a ${quien(x.idea.quien)}. ` : ''}${g.detalle(x.i.id)}.`}</small></span>${x.hecho || x.no || tribu.obra || q ? '' : `<button data-a="prueba:${x.i.id}">Que lo prueben</button>`}</div>`;
    const hay = l.filter((x) => !x.hecho && x.idea && !x.no), tal = l.filter((x) => !x.hecho && !(x.idea && !x.no) && x.i.id !== q?.id).sort((a, b) => Number(!!a.no) - Number(!!b.no) || b.n - a.n), si = l.filter((x) => x.hecho);
    if (hay.length) h += `<h4>Se les ha ocurrido</h4>${hay.filter((x) => x.i.id !== q?.id).map(una).join('')}`;
    if (tal.length) h += `<h4>También podría servir</h4>${tal.slice(0, 7).map(una).join('')}`;
    if (si.length) h += `<h4>Lo que ya funciona</h4>${si.map(una).join('')}`;
    return `${h}<p><small>Cuando algo falta de verdad, a alguien se le ocurre cómo arreglarlo y te lo cuenta. A la primera puede salir mal. Cada intento enseña algo, y cada invento trae su propio trabajo.</small></p>`;
  }

  private tribus(): string {
    const { sociedad: s, epoca, catalogo } = this.juego, c = s.casa;
    const nombre = (id: string) => catalogo.objetos.get(id)!.nombre.toLowerCase();
    const l = epoca.vecinos.pueblos.map((p) => ({ p, si: s.conoce(p.id), d: Math.hypot(s.sitio(p.id).x - c.x, s.sitio(p.id).z - c.z) })).sort((a, b) => Number(b.si) - Number(a.si) || a.d - b.d);
    return l.map(({ p, si, d }) => {
      if (!si) return `<div class="pueblo no"><i>?</i><span><b>Sin conocer</b><p>«${p.rumor}»</p></span><button data-a="rumor:${p.id}">Buscarlos<small>${km(d)}</small></button></div>`;
      const t = s.trato(p.id);
      return `<div class="pueblo" style="--c:${p.color}"><i>${caraDe(gentesDe(epoca, p.id, 1)[0])}</i><span><b>${p.nombre}</b><small>${comoVa(t.trato)} · ${s.gente(p.id)} personas</small>${this.barra(t.trato / 100, p.color)}<p>Les sobra: ${p.sobra.map((q) => nombre(q.objeto)).join(', ')}.<br>Agradecen: ${p.faltaTexto.toLowerCase()}.</p><p class="${t.aprendido ? 'bien' : ''}">${t.aprendido ? 'Aprendido' : 'Saben'}: ${p.ensena.nombre}. ${p.ensena.efecto}</p>${t.invitado ? '<p class="bien">Vendrán a la próxima fiesta.</p>' : ''}</span><button data-a="visita:${p.id}">Visitar<small>${km(d)}</small></button></div>`;
    }).join('');
  }
  private diario(): string {
    const { diario } = this.juego.sociedad.g, def = this.juego.epoca.info.tiempo;
    let antes = -1;
    return diario.map((q) => {
      const dia = q.dia === antes ? '' : `<h4>Año ${Math.floor(q.dia / def.diasPorAnio) + 1}, día ${(q.dia % def.diasPorAnio) + 1}</h4>`;
      antes = q.dia;
      return `${dia}<p>${q.texto}</p>`;
    }).join('') || '<p>Aquí se irá apuntando lo que le pase a la tribu.</p>';
  }

  // ── Formar un grupo ──
  private planear(que: QueSalida, d: DestinoMapa & { animal?: string }): void {
    const s = this.juego.sociedad, libres = s.candidatos(), n = que === 'cazar' ? 5 : 3;
    const ya = this.juego.elegidas.filter((p) => libres.includes(p));
    this.plan = { que, ...d, quienes: (ya.length ? ya : libres.slice(0, Math.min(n, libres.length - 3))).map((p) => p.def.id) };
    this.abrir('grupo');
  }
  private grupo(): string {
    const q = this.plan, { sociedad: s, tribu } = this.juego;
    if (!q) return this.hacer();
    const d = Math.hypot(q.x - s.casa.x, q.z - s.casa.z), n = q.quienes.length;
    const nota = q.que === 'cazar' ? `<b>${suerteDice(s.presas(n).find((p) => p.def.id === q.animal)?.suerte ?? 0)}</b>` : q.que === 'visitar' && s.conoce(q.pueblo!) ? `Llevarán ${this.lleva(q.pueblo!, n)}` : 'Lo que vean quedará en el mapa';
    const gente = [...tribu.personas].filter((p) => !p.menor).map((p) => {
      const si = q.quienes.includes(p.def.id), puede = tribu.disponible(p);
      return `<button data-a="va:${p.def.id}" class="${si ? 'activo' : ''}" ${puede ? '' : 'disabled'}><i>${caraDe(p.def)}</i><span><b>${p.def.nombre}</b><small>${p.viaje ? 'De viaje' : !puede ? 'Ahora no puede' : p.cansancio > 60 ? 'Con cansancio' : 'En forma'}</small></span></button>`;
    }).join('');
    return `${this.atras(q.que === 'cazar' ? `Cazar: ${q.nombre.toLowerCase()}` : q.nombre)}<p>${km(d)}. Ida y vuelta, unos ${minutos(d)} min. ${nota}.</p><div class="quienes">${gente}</div><div class="pie"><button class="principal" data-a="salen" ${n ? '' : 'disabled'}>Que ${n > 1 ? 'salgan' : 'salga'}${n ? ` (${n})` : ''}</button></div>`;
  }
  private lleva(id: string, n: number): string {
    const l = this.juego.sociedad.presentes(id, n), c = new Map<string, number>();
    for (const o of l) { const k = this.juego.catalogo.nombre(o).toLowerCase(); c.set(k, (c.get(k) ?? 0) + 1); }
    return l.length ? [...c].map(([k, q]) => `${k} (${q})`).join(', ') : 'las manos vacías: aquí no sobra nada';
  }

  private pulsar(a: string): void {
    const j = this.juego, s = j.sociedad, [que, x, y] = a.split(':');
    const sal = () => s.g.salidas.find((q) => q.id === Number(x));
    this.en.suena('toca');
    if (que === 'cerrar') this.cerrar();
    else if (que === 'ver') this.abrir(x as Vista);
    else if (que === 'ficha') { this.quien = x; this.abrir('ficha'); }
    else if (que === 'mira') { const p = j.tribu.personas.find((q) => q.def.id === x); if (p) { this.cerrar(); this.en.verA(p); } }
    else if (que === 'cuaderno') { this.cerrar(); this.en.cuaderno(); }
    else if (que === 'guia') { if (x === 'salta') j.aprende.saltar(); else j.aprende.g.activa = x === 'pon'; }
    else if (que === 'reparto') { j.tribu.reparto[x as Afan] = Number(y); j.aprende.pasa('reparto'); }
    else if (que === 'va' && this.plan) { const { quienes } = this.plan; this.plan.quienes = quienes.includes(x) ? quienes.filter((q) => q !== x) : [...quienes, x]; }
    else if (que === 'rumor' || que === 'visita') {
      const p = j.epoca.vecinos.pueblos.find((q) => q.id === x);
      if (p) this.planear('visitar', { ...s.sitio(p.id), nombre: s.conoce(p.id) ? p.nombre : 'Unos desconocidos', pueblo: p.id });
      else { const h = j.epoca.mundo.hitos.find((q) => q.id === x)!; this.planear('explorar', { x: h.x, z: h.z, nombre: 'Un sitio del que se habla' }); }
    } else if (que === 'presa') { const p = s.presas(5).find((q) => q.def.id === x); if (p) this.planear('cazar', { x: p.x, z: p.z, nombre: p.def.nombre, animal: x }); }
    else if (que === 'mapa') this.en.enMapa('Toca adónde quieres que vayan', (d) => this.planear(d.pueblo ? 'visitar' : 'explorar', d));
    else if (que === 'mudar') this.en.enMapa('Toca dónde queréis vivir ahora', (d) => { this.nuevaCasa = d; this.abrir('mudar'); });
    else if (que === 'muda' && this.nuevaCasa) {
      const r = s.salir('mudarse', j.tribu.personas.map((p) => p.def.id), this.nuevaCasa);
      if (typeof r === 'string') { this.en.avisar(r, 3600); this.en.suena('no'); this.abrir('hacer'); }
      else { this.cerrar(); j.verA(j.tribu.personas[0], 24); this.en.guardar(); }
    } else if (que === 'prueba') {
      const no = j.tribu.ingenio.emprender(x);
      this.en.avisar(no ? `${no}.` : j.tribu.obra ? `Se ponen con ${j.tribu.ingenio.def(x).un}.` : `Primero juntan lo que falta para ${j.tribu.ingenio.def(x).un}.`, 3600);
      if (!no) { this.cerrar(); if (j.tribu.obra) { j.siguiendo = null; j.alta.volar(j.tribu.obra.x, j.tribu.obra.z, 20); } }
    } else if (que === 'olvida') j.tribu.ingenio.olvidar();
    else if (que === 'fiesta') { const no = s.celebrar(); if (no) this.en.avisar(no); else { this.cerrar(); j.alCampamento(); } }
    else if (que === 'obra') { const no = j.tribu.levantar(x as Levantable); this.en.avisar(no ?? `Se ponen a levantar ${COSTE[x as Levantable].nombre}.`); if (!no) { j.aprende.pasa('obra'); this.cerrar(); j.alCampamento(); } }
    else if (que === 'salen' && this.plan) {
      const q = this.plan, r = s.salir(q.que, q.quienes, q);
      if (typeof r === 'string') { this.en.avisar(r, 3600); this.en.suena('no'); } else { j.aprende.pasa('salida'); this.plan = null; this.cerrar(); this.en.guardar(); }
    } else if (que === 'vuelve') { const q = sal(); if (q) s.volver(q); }
    else if (que === 'sigue') { const q = sal(), p = q && s.de(q)[0]; if (p) { this.cerrar(); this.en.verA(p); } }
    else if (que === 'habla') { const q = sal(); if (q) this.hablar(q); }
    if (this.abierto) this.pintarPanel();
  }
  /** Mudarse se pregunta: es de lo poco que no se deshace con otro toque. */
  private mudar(): string {
    const { casa } = this.juego.sociedad, d = this.nuevaCasa;
    return d ? `${this.atras('Mudar el campamento')}<p>A ${km(Math.hypot(d.x - casa.x, d.z - casa.z))} de aquí. Va toda la tribu, con lo guardado y las chozas a cuestas. Si después no os gusta, se puede volver.</p><div class="pie"><button data-a="ver:hacer">Mejor no</button><button class="principal" data-a="muda">Nos vamos</button></div>` : this.hacer();
  }

  // ── Encuentros ──
  private hablar(s: Salida): void {
    this.trata = s;
    this.cerrar();
    s.t = 0;
    if (!this.dicho) this.dicho = 'Se sientan enfrente y esperan.';
    this.juego.pausado = true;
    $('encuentro').hidden = false;
    this.pintarEncuentro();
    this.en.suena('hecho');
  }
  private pintarEncuentro(): void {
    const s = this.trata!, j = this.juego, p = j.sociedad.pueblo(s.pueblo!), t = j.sociedad.trato(p.id);
    const caras = (l: PersonaDef[]) => l.map((d) => `<i>${caraDe(d)}</i>`).join('');
    $('encuentro').style.setProperty('--c', p.color);
    $('encuentro').querySelector('.hoja')!.innerHTML = `<header><div class="caras">${caras(j.sociedad.de(s).slice(0, 4).map((q) => q.def))}</div><div class="caras ellos">${caras(gentesDe(j.epoca, p.id, 4))}</div></header>
      <div class="titular"><h2>${p.nombre}</h2><button data-a="irse">Despedirse</button></div><div class="trato"><small>${comoVa(t.trato)}</small>${this.barra(t.trato / 100, p.color)}<small>${t.trato < AMIGOS ? `Faltan ${AMIGOS - Math.floor(t.trato)} para ser amigos` : ''}</small></div>
      <p class="dicho">${this.dicho}</p><p><small>Agradecen: ${p.faltaTexto.toLowerCase()}. Lleváis: ${this.carga(s)}.</small></p>
      <div class="cartas">${j.sociedad.acciones(s).filter((a) => a.id !== 'irse').map((a) => `<button class="carta" data-a="${a.id}" ${a.falta ? 'disabled' : ''}><span><b>${a.nombre}</b><small>${a.falta ?? a.detalle}</small></span></button>`).join('')}</div>`;
  }
  private carga(s: Salida): string {
    const c = new Map<string, number>();
    for (const o of s.carga) { const k = this.juego.catalogo.nombre(o).toLowerCase(); c.set(k, (c.get(k) ?? 0) + 1); }
    return [...c].map(([k, q]) => `${k} (${q})`).join(', ') || 'nada';
  }
  private responder(a: string): void {
    const s = this.trata;
    if (!s) return;
    this.dicho = this.juego.sociedad.hacer(s, a as AccionEncuentro['id']);
    this.en.suena(a === 'irse' ? 'toca' : 'hecho');
    if (a !== 'irse') { this.pintarEncuentro(); return; }
    this.trata = null;
    this.en.avisar(this.dicho, 3600);
    this.dicho = '';
    $('encuentro').hidden = true;
    this.juego.pausado = false;
    this.en.guardar();
  }
}
