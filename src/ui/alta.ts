import { completar } from '../render/vestuario';
import { EntradaAlta } from '../entrada/alta';
import type { Juego } from '../juego';
import { Gente } from '../render/gente';
import type { PersonaDef } from '../sim/datos/tipos';
import { confianza } from '../sim/tribu/caracter';
import { cosaEn, quienVa, type Candidato } from '../sim/tribu/cosas';
import { haciendo, type Persona, type Que } from '../sim/tribu/persona';
import type { Destino, SucesoTribu } from '../sim/tribu/tribu';
import { MARCAS, TRAZOS, trazo } from './iconos';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const OIDO = 'M4 5h16v11H11l-4 4v-4H4zM8 9h8M8 12h5';
const PASOS = 'M9 4c2 0 2.500 3 2 5s-3.500 2-4 0 0-5 2-5zM7.500 12l3-.5M15 11c2 0 2.500 3 2 5s-3.500 2-4 0 0-5 2-5zM13.500 19l3-.5';
const MANOS = 'M14 4l6 6-3 3-6-6zM12.500 8.500L4 17l3 3 8.500-8.500';
const LANZA = 'M4 20L17 7M21 3l-2 6-4-4z';
const ICONO: Record<Que, string> = {
  util: TRAZOS.golpear, cazar: LANZA, pescar: TRAZOS.pesca, perderse: PASOS, buscar: TRAZOS.otear, velar: 'M12 20C4 14 3 10 4 7.500 5.500 4 10 4 12 8c2-4 6.500-4 8-.500 1 2.500 0 6.500-8 12.500z',
  ir: PASOS, coger: TRAZOS.coger, guardar: TRAZOS.guardar, agua: TRAZOS.agua, fuego: TRAZOS.fuego, oficio: MANOS, comer: TRAZOS.comer,
  descansar: TRAZOS.descansar, dormir: TRAZOS.dormir, charlar: OIDO, mirar: TRAZOS.otear, corretear: PASOS, lazos: TRAZOS.coger, obra: MANOS, fiesta: 'M9 18a2.500 2.500 0 1 1-2.500-2.500H9zM9 15.500V5l10-2v11M19 14a2.500 2.500 0 1 1-2.500-2.500H19', huir: 'M12 3v11M12 18v2',
  acarrear: TRAZOS.agua, limpiar: MANOS, sembrar: 'M12 21v-9M12 14c-5 0-6-3-6-6 4 0 6 2 6 6zM12 12c0-4 2-6 6-6 0 4-2 6-6 6z', segar: TRAZOS.coger, revisar: TRAZOS.coger, sacar: TRAZOS.golpear,
};

/** Una cara sencilla con los colores de cada cual, para reconocerla de lejos y en las listas. */
export const cara = (p: Persona): string => caraDe(p.def);
export function caraDe(def: PersonaDef): string {
  const a = completar(def.aspecto), p = (c: string, d: string) => `<path fill="${c}" d="${d}"/>`, l = (c: string, d: string, w = 1.2) => `<path stroke="${c}" stroke-width="${w}" d="${d}"/>`;
  const largo = a.peinado === 'largo' ? p(a.pelo, 'M4 11h16l-.5 10h-4l-1-3h-5l-1 3h-4z') : '';
  const mono = a.peinado === 'moño' && a.tocado !== 'gorro' && a.tocado !== 'capucha' ? `<circle cx="12" cy="3" r="2.600" fill="${a.pelo}"/>` : '';
  const barba = a.barba ? p(a.pelo, 'M5 14c2 2 4.500 1.500 7 .500 2.500 1 5 1.500 7-.500-.500 5.500-3 8.500-7 8.500S5.500 19.500 5 14z') + l('#7c3f2e', 'M10.500 17.700q1.500.800 3 0') : l('#7c3f2e', 'M10 17.500q2 1.300 4 0');
  const pinta = { nada: '', mejillas: l('#b8371f', 'M5.800 15.200l3 .500M6 16.900l2.800.200M18.200 15.200l-3 .500M18 16.900l-2.800.200', 1), antifaz: p('#3a2620', 'M5 11.700h14v3H5z'), puntos: '<g fill="#fff3d8"><circle cx="9" cy="10.300" r=".800"/><circle cx="12" cy="10" r=".800"/><circle cx="15" cy="10.300" r=".800"/></g>' }[a.pintura];
  const flequillo = p(a.pelo, 'M4 12.500C3.500 7 7 4 12 4s8.500 3 8 8.500c-2-3.500-5-4.500-8-4.500s-6 1-8 4.500z');
  const cinta = (c: string) => l(c, 'M4.600 8.800Q12 5.600 19.400 8.800', 2);
  const tocado = {
    nada: flequillo, cinta: flequillo + cinta(a.ribete),
    plumas: p('#fff3d8', 'M16 7l3.500-7 1 1.500-2 6z') + p('#c9682f', 'M14 6l1-6 1.800.500L16 7z') + flequillo + cinta('#b8371f'),
    cuernos: l('#e6d6b0', 'M6.500 7C4.500 4.500 4 2.500 2.500 1M17.500 7c2-2.500 2.500-4.500 4-6', 2.6) + flequillo + cinta('#33261f'),
    capucha: p('#8f8a84', 'M4 15C1.500 7 4 5 5 0l4 3.500h6L19 0c1 5 3.500 7 1 15-1-5-4-6.500-8-6.500S5 10 4 15z') + p('#4b3f3a', 'M10.500 5.500h3L12 7.500z'),
    gorro: p('#c9682f', 'M4 9.500C4 3.500 8 1.500 12 1.500s8 2 8 8z') + l('#f0dcb8', 'M4 9.500Q12 6.500 20 9.500', 2.6),
    flores: flequillo + '<circle cx="6" cy="8" r="1.700" fill="#f6d24a"/><circle cx="10" cy="6.300" r="1.700" fill="#fff6e6"/><circle cx="14" cy="6.300" r="1.700" fill="#e2583e"/><circle cx="18" cy="8" r="1.700" fill="#f6d24a"/>',
  }[a.tocado];
  return `<svg viewBox="0 0 24 24" class="cosa" aria-hidden="true">${largo}<circle cx="12" cy="13" r="7.500" fill="${a.piel}"/>${mono}${barba}${pinta}<g fill="${a.pintura === 'antifaz' ? '#fff' : '#2a1a14'}"><circle cx="9" cy="13.200" r="1.200"/><circle cx="15" cy="13.200" r="1.200"/></g>${tocado}</svg>`;
}

/** Tres puntos: cuánto se fía. */
export const fe = (p: Persona): string => {
  const c = confianza(p.fe);
  return `<span class="fe f${c.nivel}"><i></i><i></i><i></i>${c.texto}</span>`;
};
const X = trazo('M6 6l12 12M18 6L6 18');
const CAMBIA = 'M9 6a3 3 0 1 0 .01 0M3 19c0-4 2.500-6 6-6s6 2 6 6M16.500 8a2.300 2.300 0 1 0 .01 0M17 13.500c2.500 0 4 1.700 4 4.500';
const VUELVE = 'M4 12a8 8 0 1 1 3 6M4 19v-5h5';

interface Avisos {
  avisar(t: string, ms?: number): void;
  suena(que: 'toca' | 'va' | 'no' | 'hecho' | 'peligro' | 'nuevo'): void;
  /** Abre Pedir con esa herramienta elegida. */
  pedir(objeto: string): void;
  /** Abre lo de preparar una cacería. */
  caceria(): void;
  /** Abre la ficha entera de alguien. */
  ficha(p: Persona): void;
}
interface Rotulo { caja: HTMLElement; firma: string }
type Tarjeta = { que: 'cosa'; otros: boolean; cuantos: number; elige: number } | { que: 'persona' } | { que: 'no'; persona: Persona; texto: string; destino: Destino };

/** Todo lo que se ve y se toca desde fuera: caras sobre la gente, la tarjeta de lo tocado y la flecha de la guía. */
export class AltaUI {
  readonly entrada: EntradaAlta;
  private juego!: Juego;
  private rotulos = new Map<string, Rotulo>();
  private usados = new Set<string>();
  /** Lo que hay dibujado en pantalla, para acertar con el dedo. */
  private iconos: { x: number; y: number; r: number; quienes: Persona[] }[] = [];
  private seña: { x: number; z: number; y: number; texto: string; fin: number } | null = null;
  private abierta: Tarjeta | null = null;
  private van: Candidato[][] = [];
  private tarjeta = '';
  private pintada = 0;
  private repasada = 0;
  private pista = { id: '', desde: 0 };
  private flecha = { t: -1e9, x: 0, z: 0, hay: false, px: -1e4, py: -1e4 };
  enAlta = true;

  constructor(private av: Avisos) {
    this.entrada = new EntradaAlta($('zona-alta'), () => this.juego.alta, {
      tocar: (x, y) => this.tocar(x, y),
      doble: (x, y) => this.doble(x, y),
      mover: () => { this.juego.siguiendo = null; },
      fin: (que) => this.juego.aprende.pasa(que),
    });
    $('a-casa').onclick = () => { this.juego.alCampamento(); this.cerrar(); av.suena('toca'); };
    $('b-salir').onclick = () => { this.alSalir(); this.juego.salir(); };
    $('tiempo').onclick = (e) => {
      const v = (e.target as HTMLElement).closest('button')?.dataset.v;
      if (v) { this.juego.marcha = Number(v); if (v === '5') this.juego.aprende.pasa('rapido'); }
    };
    $('tarjeta').onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (b?.dataset.a) this.pulsar(b.dataset.a);
    };
  }
  /** Lo que haya que cerrar antes de salir de alguien. */
  alSalir: () => void = () => {};

  poner(j: Juego): void {
    this.juego = j;
    this.rotulos.clear();
    $('rotulos').replaceChildren();
    this.tarjeta = this.pista.id = '';
    this.flecha.t = -1e9;
    this.cerrar();
    j.alTribu = (s) => this.contar(s);
  }

  get abiertaAhora(): boolean { return !!this.abierta; }
  cerrar(): void {
    this.abierta = null;
    if (this.juego) { this.juego.tocada = null; this.juego.elegidas = []; this.pintarTarjeta(); }
  }
  /** Elige a alguien y lo enseña, desde una lista o una noticia. */
  elegir(p: Persona, dist = 13): void {
    this.juego.tocada = null;
    this.juego.elegidas = [p];
    this.abierta = { que: 'persona' };
    this.juego.verA(p, dist);
    this.pintarTarjeta();
  }

  // ── Tocar ──
  private bajo(x: number, y: number): { quienes: Persona[] } | null {
    let mejor: { quienes: Persona[] } | null = null, d0 = 1;
    for (const i of this.iconos) {
      const d = Math.hypot(i.x - x, i.y - y) / i.r;
      if (d < d0) { d0 = d; mejor = i; }
    }
    return mejor;
  }
  /** Dos toques: acercarse a ese sitio. */
  private doble(x: number, y: number): void {
    const j = this.juego, s = j.mirandoDesdeFuera ? j.alta.tocar(x, y) : null;
    if (!s) return;
    this.cerrar();
    j.siguiendo = null;
    j.alta.volar(s.x, s.z, Math.max(8, j.alta.dist * 0.45));
    j.aprende.pasa('zoom');
  }

  private tocar(x: number, y: number): void {
    const j = this.juego;
    if (!j.mirandoDesdeFuera) return;
    // Lo que señala la guía gana a quien esté al lado: se ha pedido tocar justo eso.
    const guia = !this.abierta && j.aprende.paso?.senala === 'cosa' && Math.abs(this.flecha.px - x) < 34 && y > this.flecha.py - 62 && y < this.flecha.py + 34;
    const q = guia ? null : this.bajo(x, y);
    if (q) {
      const [p] = q.quienes;
      j.tocada = null;
      if (q.quienes.length > 1) {
        // Un montón de gente: acercarse hasta poder distinguirla.
        const cx = q.quienes.reduce((s, o) => s + o.e.x, 0) / q.quienes.length, cz = q.quienes.reduce((s, o) => s + o.e.z, 0) / q.quienes.length;
        j.siguiendo = null;
        j.alta.volar(cx, cz, Math.max(12, Math.min(22, j.alta.dist / 2)));
      } else {
        j.elegidas = [p];
        this.abierta = { que: 'persona' };
        j.aprende.pasa('persona');
        this.pintarTarjeta();
      }
      this.av.suena('toca');
      return;
    }
    const s = j.alta.tocar(x, y);
    if (!s) return;
    const margen = Math.min(7, j.alta.metros(s.hondo) * 17);
    const c = guia ? cosaEn(j.tribu, this.flecha.x, this.flecha.z, 1) : cosaEn(j.tribu, s.x, s.z, margen);
    // Tocar el suelo con algo abierto es la manera natural de cerrarlo, salvo que se le esté diciendo a alguien adónde ir.
    if (c.tipo === 'suelo' && this.abierta && this.abierta.que !== 'persona') { this.cerrar(); return; }
    j.tocada = c;
    j.aprende.pasa('cosa');
    this.abierta = { que: 'cosa', otros: false, cuantos: 1, elige: Math.max(0, c.opciones.findIndex((o) => !o.falta)) };
    this.calcular();
    this.pintarTarjeta();
    this.despejar(x, y);
    this.av.suena('toca');
  }
  /** Si la tarjeta tapa lo que se ha tocado, la cámara se corre lo justo. */
  private despejar(x: number, y: number): void {
    const r = $('tarjeta').getBoundingClientRect(), a = this.juego.alta;
    if (x < r.left - 30 || x > r.right + 30 || y < r.top - 30) return;
    const s = a.tocar(x, y), hacia = document.body.classList.contains('zurdo') ? r.right + 70 : r.left - 70, q = a.tocar(hacia, y);
    if (s && q) a.volar(a.fx + s.x - q.x, a.fz + s.z - q.z);
  }
  /** Quién iría a cada cosa. Si se había elegido a alguien, va esa persona. */
  private calcular(): void {
    const j = this.juego, c = j.tocada, p = j.elegidas[0];
    this.van = (c?.opciones ?? []).map((d) => {
      if (d.falta) return [];
      const l = quienVa(j.tribu, d), i = p ? l.findIndex((q) => q.p === p) : -1;
      return i < 0 ? l : [{ p, porque: 'se lo pides tú' }, ...l.filter((_, k) => k !== i)];
    });
  }
  private mandar(d: Destino, quienes: Persona[]): void {
    const j = this.juego;
    const van = quienes.filter((p, i) => j.tribu.encargar(p, d, i, quienes.length));
    if (!van.length) return;
    const y = j.solido.apoyo(d.x, d.z, 1e4);
    this.seña = { x: d.x, z: d.z, y, texto: `${d.verbo}: ${van.length > 2 ? `van ${van.length}` : van.map((p) => p.def.nombre).join(' y ')}`, fin: performance.now() + 2400 };
    this.av.suena('va');
    j.aprende.pasa('mandar');
    if (d.que === 'util') j.aprende.pasa('util');
    if (d.que === 'cazar') j.aprende.pasa('caza');
    // Si no, taparía la negativa que acaba de salir.
    if (this.abierta?.que !== 'no') this.cerrar();
  }

  private pulsar(a: string): void {
    const j = this.juego, t = this.abierta, [que, x] = a.split(':'), p = j.elegidas[0];
    this.av.suena('toca');
    if (que === 'cerrar') { j.siguiendo = null; this.cerrar(); return; }
    if (t?.que === 'cosa' && j.tocada) {
      const d = j.tocada.opciones[Number(x)];
      if (que === 'hacer') {
        if (d.falta) { if (d.pide) { this.cerrar(); this.av.pedir(d.pide); j.aprende.pasa('falta'); } else if (d.que === 'cazar') { this.cerrar(); this.av.caceria(); } else this.av.avisar(`${d.falta}.`); return; }
        const l = this.van[Number(x)];
        if (l.length) this.mandar(d, l.slice(0, t.cuantos).map((q) => q.p));
        else this.av.avisar('Ahora no puede ir nadie. Espera a que acaben o a que descansen.');
        return;
      }
      if (que === 'otros') { t.otros = !t.otros; t.elige = Number(x); }
      else if (que === 'cuantos') t.cuantos = Number(x);
      else if (que === 'va') { const q = j.tribu.personas.find((o) => o.def.id === x); if (q) this.mandar(j.tocada.opciones[t.elige], [q, ...this.van[t.elige].map((o) => o.p).filter((o) => o !== q)].slice(0, t.cuantos)); return; }
    } else if (t?.que === 'no') {
      if (que === 'insiste') { this.abierta = null; if (j.tribu.encargar(t.persona, t.destino, 0, 1, 'insiste')) { this.av.suena('va'); this.av.avisar(`${t.persona.def.nombre} va, pero le ha sentado mal.`, 3200); } j.aprende.pasa('insiste'); }
      else if (que === 'otra') { this.abierta = null; const q = quienVa(j.tribu, t.destino).find((o) => o.p !== t.persona); if (q) this.mandar(t.destino, [q.p]); else this.av.avisar('Ahora no puede ir nadie más.'); }
      if (!this.abierta) this.cerrar();
    } else if (p) {
      if (que === 'seguir') { if (j.siguiendo === p) j.siguiendo = null; else j.verA(p, 20); }
      else if (que === 'ficha') { this.cerrar(); this.av.ficha(p); return; }
      else if (que === 'vuelve') { const s = j.sociedad.g.salidas.find((q) => q.quienes.includes(p.def.id)); if (s) { j.sociedad.volver(s); this.av.avisar('Dan la vuelta y vuelven a casa.'); } }
      else if (que === 'suelta') j.tribu.liberar(p);
    }
    this.pintarTarjeta();
  }

  private contar(s: SucesoTribu): void {
    const j = this.juego;
    if (s.que === 'no' && s.insistir) {
      this.av.suena('no');
      // Con una sola persona se puede insistir; si iban varias, las demás van igual.
      if (!this.abierta || this.abierta.que === 'cosa' && this.abierta.cuantos === 1 || this.abierta.que === 'no') {
        j.tocada = null;
        j.elegidas = [s.persona];
        this.abierta = { que: 'no', persona: s.persona, texto: s.texto, destino: s.insistir };
        this.pintarTarjeta();
      }
      return;
    }
    if (s.que === 'nuevo') { this.av.suena('nuevo'); this.av.avisar(s.texto, 4600); return; }
    if (s.que === 'obra' || s.que === 'pedido') { this.av.avisar(s.texto, 4200); this.av.suena('hecho'); return; }
    if (s.que === 'hecho') { if (!j.elegidas.includes(s.persona)) this.av.avisar(s.texto); this.av.suena('hecho'); return; }
    this.av.suena(s.que === 'peligro' || s.que === 'herida' ? 'peligro' : 'no');
    // Si se le tiene delante ya se lee en su bocadillo.
    if (s.que === 'herida' || s.que === 'peligro' || s.que === 'rompe' || s.que === 'sinPedido' || !this.iconos.some((i) => i.quienes.length === 1 && i.quienes[0] === s.persona)) this.av.avisar(s.texto, 4200);
  }

  // ── Pintar ──
  private rotulo(id: string, clase: string, html: string, x: number, y: number): void {
    let r = this.rotulos.get(id);
    if (!r) {
      r = { caja: document.createElement('div'), firma: '' };
      $('rotulos').append(r.caja);
      this.rotulos.set(id, r);
    }
    this.usados.add(id);
    const firma = clase + html;
    if (firma !== r.firma) {
      r.firma = firma;
      r.caja.className = clase;
      r.caja.innerHTML = html;
    }
    r.caja.hidden = false;
    r.caja.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }

  /** Cada fotograma: los rótulos van pegados a su sitio. */
  pintar(t: number): void {
    const j = this.juego;
    const fuera = !j.dentro;
    $('mandos').classList.toggle('alta', fuera);
    $('mandos').classList.toggle('metido', !fuera && this.enAlta);
    this.usados.clear();
    this.iconos = [];
    if (fuera && j.mirandoDesdeFuera) { this.pintarSitios(); this.pintarPersonas(t); this.pintarFlecha(t); }
    for (const [k, r] of this.rotulos) if (!this.usados.has(k) && !r.caja.hidden) r.caja.hidden = true;
    if (t - this.pintada < 120) return;
    this.pintada = t;
    if (!fuera) return;
    this.repasar(t);
    this.pintarTarjeta();
    this.pintarPista(t);
    const c = j.tribu.campamento;
    $('a-casa').hidden = Math.hypot(j.alta.fx - c.x, j.alta.fz - c.z) < 38 && j.alta.dist < 75;
    for (const b of $('tiempo').querySelectorAll<HTMLElement>('button[data-v]')) b.classList.toggle('activo', Number(b.dataset.v) === j.marcha);
    $('mandos').classList.toggle('parado', j.marcha === 0);
  }
  /** Lo tocado puede moverse, gastarse o desaparecer mientras se decide. */
  private repasar(t: number): void {
    const j = this.juego, c = j.tocada;
    if (!c || this.abierta?.que !== 'cosa') return;
    if (c.tipo === 'animal') {
      const a = j.vida.fauna.vivos.find((q) => q.id === c.opciones[0]?.animal);
      if (!a) { this.cerrar(); return; }
      c.x = a.x; c.z = a.z;
      for (const o of c.opciones) { o.x = a.x; o.z = a.z; }
    }
    if (t - this.repasada < 900) return;
    this.repasada = t;
    const n = cosaEn(j.tribu, c.x, c.z, 0.6);
    // Se quedan los mismos botones en el mismo sitio: que no cambien bajo el dedo.
    if (n.nombre === c.nombre && n.opciones.length === c.opciones.length) j.tocada = n;
    if (!this.abierta.otros) this.calcular();
  }

  /** La guía señala en el mundo lo que hay que tocar. */
  private pintarFlecha(t: number): void {
    this.flecha.px = -1e4;
    const j = this.juego, s = j.aprende.paso?.senala;
    if (this.abierta || (s !== 'cosa' && s !== 'gente')) return;
    if (t - this.flecha.t > 2500) {
      const c = j.tribu.campamento, f = s === 'cosa' ? j.tribu.fuente(c.x, c.z, 45, j.tribu.queSirve('rama'), c) : j.tribu.personas.filter((p) => !p.viaje && !p.dormida).sort((a, b) => Math.hypot(a.e.x - j.alta.fx, a.e.z - j.alta.fz) - Math.hypot(b.e.x - j.alta.fx, b.e.z - j.alta.fz))[0]?.e;
      this.flecha = { t, x: f?.x ?? 0, z: f?.z ?? 0, hay: !!f, px: -1e4, py: -1e4 };
    }
    if (!this.flecha.hay) return;
    const { x, z } = this.flecha, p = j.alta.proyectar(x, j.solido.apoyo(x, z, 1e4) + 1, z);
    if (!p) return;
    // Si queda fuera de la pantalla, se pega al borde y dice hacia dónde está.
    const qx = Math.max(60, Math.min(innerWidth - 60, p.x)), qy = Math.max(120, Math.min(innerHeight - 125, p.y));
    const fuera = Math.abs(qx - p.x) > 30 || Math.abs(qy - p.y) > 50;
    if (!fuera) { this.flecha.px = qx; this.flecha.py = qy; }
    this.rotulo('flecha', 'flecha', `<i style="transform:rotate(${fuera ? Math.round((Math.atan2(p.y - qy, p.x - qx) * 180) / Math.PI - 90) : 0}deg)">${trazo('M12 3v15M5 12l7 7 7-7')}</i>`, qx, qy);
  }

  private dentroDePantalla = (p: { x: number; y: number } | null): p is { x: number; y: number; hondo: number } =>
    !!p && p.x > -40 && p.y > -40 && p.x < innerWidth + 40 && p.y < innerHeight + 40;

  private pintarPersonas(t: number): void {
    const j = this.juego, cam = j.alta;
    const vistas = j.tribu.personas.flatMap((p) => {
      const s = Gente.sitio(p, j.entreGente);
      const talla = 1.45 * p.talla * (p.dormida ? 0.3 : p.e.modo === 'descansar' ? 0.8 : 1);
      const pies = cam.proyectar(s.x, s.y, s.z), arriba = cam.proyectar(s.x, s.y + talla, s.z);
      return arriba && this.dentroDePantalla(pies) ? [{ p, pies, arriba, alto: pies.y - arriba.y, elegida: j.elegidas.includes(p) }] : [];
    });
    // De lejos, cada cual es su cara; si se pisan, una sola con cuántos son.
    const grupos: (typeof vistas)[] = [];
    for (const v of vistas) {
      const lejos = 1.45 / cam.metros(v.pies.hondo) < 17;
      if (!lejos) {
        const y = (v.pies.y + v.arriba.y) / 2;
        this.iconos.push({ x: v.pies.x, y, r: Math.max(27, v.alto * 0.62), quienes: [v.p] });
        if (v.elegida || v.p.queda > 0) this.rotulo(v.p.def.id, `quien ${v.elegida ? 'si' : ''}`, this.bocadillo(v.p) + `<b>${v.p.def.nombre}</b>`, v.arriba.x, v.arriba.y - 5);
        continue;
      }
      const g = grupos.find((q) => Math.hypot(q[0].arriba.x - v.arriba.x, q[0].arriba.y - v.arriba.y) < 31);
      if (g) g.push(v); else grupos.push([v]);
    }
    for (const g of grupos) {
      const v = g.find((q) => q.elegida) ?? g[0];
      const habla = g.find((q) => q.p.queda > 0);
      const nota = g.length > 1 ? `<em>${g.length}</em>` : v.p.tarea ? `<em>${trazo(ICONO[v.p.tarea.que])}</em>` : '';
      const { x, y } = g[0].arriba;
      this.rotulo(v.p.def.id, `quien icono ${g.some((q) => q.elegida) ? 'si' : ''}`, (habla ? this.bocadillo(habla.p) : '') + `<i>${cara(v.p)}${nota}</i>${v.elegida && g.length === 1 ? `<b>${v.p.def.nombre}</b>` : ''}`, x, y - 3);
      this.iconos.push({ x, y: y - 20, r: 27, quienes: g.map((q) => q.p) });
    }
    if (this.seña && this.seña.texto) {
      if (t > this.seña.fin) this.seña = null;
      else {
        const s = cam.proyectar(this.seña.x, this.seña.y, this.seña.z);
        if (this.dentroDePantalla(s)) this.rotulo('seña', 'sena', `<b>${this.seña.texto}</b>`, s.x, s.y - 16);
      }
    }
  }
  private bocadillo(p: Persona): string {
    return p.queda > 0 ? `<span>${p.dice}</span>` : '';
  }

  /** El campamento, las marcas y los lugares descubiertos, solo cuando ya no se distinguen. */
  private pintarSitios(): void {
    const j = this.juego, cam = j.alta;
    if (cam.dist < 75) return;
    const alto = (x: number, z: number) => j.solido.apoyo(x, z, 1e4);
    const poner = (id: string, clase: string, html: string, x: number, z: number) => {
      const s = cam.proyectar(x, alto(x, z), z);
      if (this.dentroDePantalla(s)) this.rotulo(id, clase, html, s.x, s.y);
    };
    const c = j.tribu.campamento;
    poner('campamento', 'sitio casa', `<i>${trazo(MARCAS.campamento.trazo)}</i><b>Campamento</b>`, c.x, c.z);
    j.mapa.marcas.forEach((m, i) => poner(`m${i}`, 'sitio', `<i style="color:${MARCAS[m.tipo].color}">${trazo(MARCAS[m.tipo].trazo)}</i>`, m.x, m.z));
    for (const p of j.epoca.vecinos.pueblos) if (j.sociedad.conoce(p.id)) {
      const s = j.sociedad.sitio(p.id);
      poner(`p${p.id}`, 'sitio', `<i style="color:${p.color}">${trazo(MARCAS.campamento.trazo)}</i><b>${p.nombre}</b>`, s.x, s.z);
    }
    if (cam.dist > 120) for (const h of j.epoca.mundo.hitos) {
      if (!j.taller.saber.vistos.includes(`hito:${h.id}`)) continue;
      const q = j.gen.colocados.find((g) => g.hito === h.id) ?? h;
      poner(`h${h.id}`, 'sitio', `<b>${h.nombre}</b>`, q.x, q.z);
    }
  }

  private pintarTarjeta(): void {
    const j = this.juego, t = this.abierta, caja = $('tarjeta');
    const c = j.tocada, p = j.elegidas[0];
    let html = '', clase = '';
    if (t?.que === 'cosa' && c) { clase = 'cosa'; html = t.otros ? this.htmlOtros(t) : this.htmlCosa(t); }
    else if (t?.que === 'no') {
      clase = 'cosa';
      const des = t.persona.fe < 45 ? 'No se fía mucho de ti.' : `${t.persona.caracter.nombre}. ${t.persona.caracter.texto}`;
      html = `<header><i>${cara(t.persona)}</i><div><b>${t.persona.def.nombre} dice que no</b><small>${des}</small></div><button data-a="cerrar" class="cerrar" aria-label="Dejarlo">${X}</button></header>
        <p class="dicho">«${t.texto.replace(`${t.persona.def.nombre}: `, '')}»</p><div class="dos"><button data-a="otra">Que vaya otra persona</button><button data-a="insiste" class="principal"><span><b>Insistir</b><small>Irá, pero se fiará menos</small></span></button></div>`;
    } else if (t && p) {
      clase = 'cosa';
      const como = p.cuerpo.salud < 45 ? 'Con heridas' : p.cuerpo.comida < 15 ? 'Con hambre' : p.achaque ? (p.achaque.de === 'edad' ? 'Le faltan fuerzas' : 'Con fiebre') : p.cansancio > 72 ? 'Con mucho cansancio' : p.cansancio > 45 ? 'Algo de cansancio' : 'En forma';
      const viaje = j.sociedad.g.salidas.find((s) => s.fase === 'va' && s.que !== 'mudarse' && s.quienes.includes(p.def.id));
      html = `<header><i>${cara(p)}</i><div><b>${p.def.nombre}</b><small>${p.anios} años · ${p.caracter.nombre} · ${como}</small></div><button data-a="cerrar" class="cerrar" aria-label="Soltar">${X}</button></header>
        <p><b>${haciendo(p)}.</b></p>${this.cabeza(p)}<p>${fe(p)}</p>
        <div class="dos"><button data-a="seguir" class="${j.siguiendo === p ? 'activo' : ''}">${trazo(TRAZOS.otear)}Seguir</button>${viaje ? `<button data-a="vuelve">${trazo(VUELVE)}Que vuelva</button>` : p.tarea?.pedida ? `<button data-a="suelta">${trazo(VUELVE)}A lo suyo</button>` : ''}<button data-a="ficha">Cómo es</button></div>
        <small class="nota">${j.tribu.disponible(p) ? `Toca cualquier cosa y se lo pides a ${p.def.nombre}.` : 'Ahora no puede atender recados.'}</small>`;
    }
    if (html === this.tarjeta) return;
    this.tarjeta = html;
    caja.hidden = !html;
    caja.className = clase;
    caja.innerHTML = html;
    $('mandos').classList.toggle('contarjeta', !!html);
  }
  /** Por qué hace lo que hace y qué ha descartado. */
  private cabeza(p: Persona): string {
    if (p.viaje || !p.tarea) return '';
    const q = p.tarea.pedida ? { porque: 'Se lo has pedido tú', dudas: [] } : p.piensa ?? { porque: p.tarea.porque, dudas: [] };
    return `<div class="cabeza"><p>«${q.porque}.»</p>${q.dudas.slice(0, 2).map((d) => `<small>También pensó en ${d.texto}: ${d.pero}.</small>`).join('')}</div>`;
  }
  private htmlCosa(t: Extract<Tarjeta, { que: 'cosa' }>): string {
    const c = this.juego.tocada!;
    const uno = (d: Destino, i: number) => {
      if (d.falta) return `<button data-a="hacer:${i}" class="falta"><span><b>${d.verbo}</b><small>${d.falta}</small></span>${d.pide ? '<em>Pedir</em>' : d.que === 'cazar' ? '<em>Ir</em>' : ''}</button>`;
      const l = this.van[i] ?? [], q = l[0];
      const quien = !q ? 'Ahora no puede ir nadie' : t.cuantos > 1 ? `Van ${Math.min(l.length, t.cuantos)}: ${l.slice(0, Math.min(3, t.cuantos)).map((o) => o.p.def.nombre).join(', ')}${t.cuantos > 3 && l.length > 3 ? '…' : ''}` : `Va ${q.p.def.nombre}: ${q.porque}`;
      const grande = i === t.elige;
      return grande ? `<div class="va"><button data-a="hacer:${i}" class="principal"><i>${q ? cara(q.p) : ''}</i><span><b>${d.verbo}</b><small>${quien}</small></span></button>${q ? `<button data-a="otros:${i}" aria-label="Otra persona o más gente">${trazo(CAMBIA)}<small>Cambiar</small></button>` : ''}</div>`
        : `<button data-a="hacer:${i}"><span><b>${d.verbo}</b><small>${quien}</small></span></button>`;
    };
    // Lo que más se usa, entero; lo demás, a dos por fila para que quepa en pantallas bajas.
    const resto = c.opciones.map((d, i) => ({ d, i })).filter((q) => q.i !== t.elige).slice(0, 4);
    return `<header><div><b>${c.nombre}</b><small>${c.da}</small></div><button data-a="cerrar" class="cerrar" aria-label="Cerrar">${X}</button></header>${c.opciones[t.elige] ? uno(c.opciones[t.elige], t.elige) : ''}${resto.length ? `<div class="dos">${resto.map((q) => uno(q.d, q.i)).join('')}</div>` : ''}`;
  }
  private htmlOtros(t: Extract<Tarjeta, { que: 'cosa' }>): string {
    const d = this.juego.tocada!.opciones[t.elige], l = this.van[t.elige];
    return `<header><button data-a="otros:${t.elige}" class="cerrar" aria-label="Atrás">${trazo('M14 5l-7 7 7 7')}</button><div><b>${d.verbo}</b><small>${t.cuantos > 1 ? 'Toca a quien manda el grupo' : 'Toca a quien quieras que vaya'}</small></div><div class="cuantos" role="group" aria-label="Cuánta gente">${([[1, '1'], [3, '3'], [99, 'Todos']] as const).map(([n, x]) => `<button data-a="cuantos:${n}" class="${t.cuantos === n ? 'activo' : ''}">${x}</button>`).join('')}</div></header>
      <div class="otros">${l.map((q) => `<button data-a="va:${q.p.def.id}"><i>${cara(q.p)}</i><span><b>${q.p.def.nombre}</b><small>${q.porque.charAt(0).toUpperCase()}${q.porque.slice(1)}</small></span></button>`).join('')}</div>`;
  }

  /** El paso de la guía que toca, unos segundos cada vez que cambia. Luego se queda arriba, recogido. */
  private pintarPista(t: number): void {
    const j = this.juego, p = j.aprende.paso;
    if (p && p.id !== this.pista.id) this.pista = { id: p.id, desde: t };
    const primera = p?.que === 'mueve' || p?.que === 'zoom' || p?.que === 'cosa';
    const html = j.marcha === 0 ? '<b>En pausa</b><span>Puedes mirar y mandar igual</span>' : p && (primera || t - this.pista.desde < 11000) ? `<b>${p.haz}</b><span>${p.texto}</span>` : '';
    const ver = !!html && !this.abierta;
    if (ver && $('pista').innerHTML !== html) $('pista').innerHTML = html;
    $('pista').hidden = !ver;
    $('mandos').dataset.toca = !this.abierta && p?.senala && /^[ab]-/.test(p.senala) ? p.senala : '';
  }
}
