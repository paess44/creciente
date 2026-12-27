import { completar } from '../render/vestuario';
import { EntradaAlta } from '../entrada/alta';
import type { Juego } from '../juego';
import { Gente } from '../render/gente';
import type { PersonaDef } from '../sim/datos/tipos';
import { haciendo, type Persona, type Que } from '../sim/tribu/persona';
import type { SucesoTribu } from '../sim/tribu/tribu';
import { MARCAS, TRAZOS, trazo } from './iconos';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const OIDO = 'M4 5h16v11H11l-4 4v-4H4zM8 9h8M8 12h5';
const PASOS = 'M9 4c2 0 2.500 3 2 5s-3.500 2-4 0 0-5 2-5zM7.500 12l3-.5M15 11c2 0 2.500 3 2 5s-3.500 2-4 0 0-5 2-5zM13.500 19l3-.5';
const MANOS = 'M14 4l6 6-3 3-6-6zM12.500 8.500L4 17l3 3 8.500-8.500';
const ICONO: Record<Que, string> = {
  ir: PASOS, coger: TRAZOS.coger, guardar: TRAZOS.guardar, agua: TRAZOS.agua, fuego: TRAZOS.fuego, oficio: MANOS, comer: TRAZOS.comer,
  descansar: TRAZOS.descansar, dormir: TRAZOS.dormir, charlar: OIDO, mirar: TRAZOS.otear, corretear: PASOS, lazos: TRAZOS.coger, obra: MANOS, fiesta: 'M9 18a2.500 2.500 0 1 1-2.500-2.500H9zM9 15.500V5l10-2v11M19 14a2.500 2.500 0 1 1-2.500-2.500H19', huir: 'M12 3v11M12 18v2',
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

interface Avisos { avisar(t: string, ms?: number): void; suena(que: 'toca' | 'va' | 'no' | 'hecho' | 'peligro'): void; encargo(): number; encargos(): number }
interface Rotulo { caja: HTMLElement; firma: string }

/** Todo lo que se ve y se toca desde fuera: iconos sobre la gente, tarjeta, lista y tiempo. */
export class AltaUI {
  readonly entrada: EntradaAlta;
  private juego!: Juego;
  private rotulos = new Map<string, Rotulo>();
  private usados = new Set<string>();
  /** Lo que hay dibujado en pantalla, para acertar con el dedo. */
  private iconos: { x: number; y: number; r: number; quienes: Persona[] }[] = [];
  private seña: { x: number; z: number; y: number; texto: string; fin: number } | null = null;
  private tarjeta = '';
  private filas = '';
  private pintada = 0;

  constructor(private av: Avisos) {
    this.entrada = new EntradaAlta($('zona-alta'), () => this.juego.alta, {
      tocar: (x, y) => this.tocar(x, y),
      mover: () => { this.juego.siguiendo = null; this.cerrarGente(); },
      lazo: (fin) => this.lazo(fin),
    });
    $('a-campamento').onclick = () => { this.juego.alCampamento(); this.cerrarGente(); av.suena('toca'); };
    $('a-gente').onclick = () => { const g = $('gente'); g.hidden = !g.hidden; this.filas = ''; this.pintarGente(); av.suena('toca'); };
    $('a-varios').onclick = () => { this.rodear(!this.entrada.rodeando); av.suena('toca'); };
    $('b-salir').onclick = () => { this.alSalir(); this.juego.salir(); };
    $('tiempo').onclick = (e) => {
      const v = (e.target as HTMLElement).closest('button')?.dataset.v;
      if (v) this.juego.marcha = Number(v);
    };
    $('gente').onclick = (e) => {
      const id = (e.target as HTMLElement).closest('button')?.dataset.id;
      const p = this.juego.tribu.personas.find((q) => q.def.id === id);
      if (!p) return;
      this.juego.elegidas = [p];
      this.juego.verA(p);
      this.cerrarGente();
      av.suena('toca');
    };
    $('tarjeta').onclick = (e) => this.pulsar((e.target as HTMLElement).closest('button')?.dataset.a);
  }
  /** Lo que haya que cerrar antes de salir de alguien. */
  alSalir: () => void = () => {};
  alEntrar: () => void = () => {};

  poner(j: Juego): void {
    this.juego = j;
    this.rotulos.clear();
    $('rotulos').replaceChildren();
    this.tarjeta = this.filas = '';
    this.rodear(false);
    this.cerrarGente();
    j.alTribu = (s) => this.contar(s);
  }

  private cerrarGente(): void {
    $('gente').hidden = true;
  }
  private rodear(si: boolean): void {
    this.entrada.rodeando = si;
    $('a-varios').classList.toggle('activo', si);
    $('trazo').setAttribute('d', '');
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

  private tocar(x: number, y: number): void {
    const j = this.juego;
    if (!j.mirandoDesdeFuera) return;
    if (!$('gente').hidden) { this.cerrarGente(); return; }
    const q = this.bajo(x, y);
    if (q) {
      const [p] = q.quienes;
      if (q.quienes.length > 1 && !this.entrada.rodeando) {
        // Un montón de gente: acercarse hasta poder distinguirla.
        const cx = q.quienes.reduce((s, o) => s + o.e.x, 0) / q.quienes.length, cz = q.quienes.reduce((s, o) => s + o.e.z, 0) / q.quienes.length;
        j.siguiendo = null;
        j.alta.volar(cx, cz, Math.max(12, Math.min(22, j.alta.dist / 2)));
      } else if (this.entrada.rodeando) {
        for (const o of q.quienes) j.elegidas = j.elegidas.includes(o) ? j.elegidas.filter((r) => r !== o) : [...j.elegidas, o];
      } else if (j.elegidas.length === 1 && j.elegidas[0] === p) j.verA(p, 8);
      else j.elegidas = [p];
      this.av.suena('toca');
      return;
    }
    const s = j.alta.tocar(x, y);
    if (!s) return;
    if (!j.elegidas.length) {
      if (this.av.encargos() < 3) this.av.avisar('Primero toca a alguien. Después, el sitio adonde quieres que vaya.', 3200);
      return;
    }
    const d = j.tribu.interpretar(s.x, s.z, Math.min(8, j.alta.metros(s.hondo) * 15));
    const van = j.elegidas.filter((p, i) => j.tribu.encargar(p, d, i, j.elegidas.length));
    this.seña = { x: d.x, z: d.z, y: s.y, texto: van.length ? d.verbo : '', fin: performance.now() + 1700 };
    if (van.length) { this.av.encargo(); this.av.suena('va'); }
    this.rodear(false);
  }

  private lazo(fin: boolean): void {
    if (!this.juego) return;
    const l = this.entrada.lazo;
    $('trazo').setAttribute('d', l.length > 2 ? `M${l.map((p) => `${p.x.toFixed(0)} ${p.y.toFixed(0)}`).join('L')}Z` : '');
    if (!fin || l.length < 6 || !this.juego.mirandoDesdeFuera) return;
    const dentro = (x: number, y: number) => {
      let si = false;
      for (let i = 0, k = l.length - 1; i < l.length; k = i++) if (l[i].y > y !== l[k].y > y && x < ((l[k].x - l[i].x) * (y - l[i].y)) / (l[k].y - l[i].y) + l[i].x) si = !si;
      return si;
    };
    const van = this.iconos.filter((i) => dentro(i.x, i.y)).flatMap((i) => i.quienes);
    $('trazo').setAttribute('d', '');
    if (!van.length) { this.av.avisar('Ahí no había nadie. Rodea a la gente con el dedo.'); return; }
    this.juego.elegidas = van;
    this.av.suena('toca');
    this.rodear(false);
  }

  private pulsar(a: string | undefined): void {
    const j = this.juego;
    const p = j.elegidas[0];
    if (!a || !p) return;
    if (a === 'cerrar') { j.elegidas = []; j.siguiendo = null; }
    else if (a === 'seguir') { if (j.siguiendo === p) j.siguiendo = null; else j.verA(p, 20); }
    else if (a === 'entrar') { this.rodear(false); this.cerrarGente(); this.alEntrar(); j.entrar(p); }
    else if (a === 'vuelve') { const s = j.sociedad.g.salidas.find((q) => q.quienes.includes(p.def.id)); if (s) { j.sociedad.volver(s); this.av.avisar('Dan la vuelta y vuelven a casa.'); } }
    else if (a === 'suelta') for (const q of j.elegidas) j.tribu.liberar(q);
    this.av.suena('toca');
    this.pintarTarjeta();
  }

  private contar(s: SucesoTribu): void {
    const j = this.juego;
    if (s.que === 'obra') { this.av.avisar(s.texto); this.av.suena('hecho'); return; }
    if (s.que === 'hecho') { if (!j.elegidas.includes(s.persona)) this.av.avisar(s.texto); this.av.suena('hecho'); return; }
    this.av.suena(s.que === 'peligro' || s.que === 'herida' ? 'peligro' : 'no');
    // Si se le tiene delante ya se lee en su bocadillo.
    if (s.que === 'herida' || s.que === 'peligro' || !this.iconos.some((i) => i.quienes.length === 1 && i.quienes[0] === s.persona)) this.av.avisar(s.texto, 4200);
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
    if (fuera && j.mirandoDesdeFuera) { this.pintarSitios(); this.pintarPersonas(t); }
    for (const [k, r] of this.rotulos) if (!this.usados.has(k) && !r.caja.hidden) r.caja.hidden = true;
    if (t - this.pintada < 120) return;
    this.pintada = t;
    if (!fuera) return;
    this.pintarTarjeta();
    this.pintarGente();
    this.pintarPista();
    for (const b of $('tiempo').querySelectorAll('button')) b.classList.toggle('activo', Number(b.dataset.v) === j.marcha);
    $('mandos').classList.toggle('parado', j.marcha === 0);
  }
  enAlta = true;

  private dentroDePantalla = (p: { x: number; y: number } | null): p is { x: number; y: number; hondo: number } =>
    !!p && p.x > -40 && p.y > -40 && p.x < innerWidth + 40 && p.y < innerHeight + 40;

  private pintarPersonas(t: number): void {
    const j = this.juego, cam = j.alta;
    const vistas = j.tribu.personas.flatMap((p) => {
      const s = Gente.sitio(p, j.entreGente);
      const talla = 1.45 * p.def.aspecto.talla * (p.dormida ? 0.3 : p.e.modo === 'descansar' ? 0.8 : 1);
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
    const j = this.juego;
    const caja = $('tarjeta');
    const e = j.elegidas;
    let html = '';
    if (e.length === 1) {
      const p = e[0];
      const como = p.cuerpo.salud < 45 ? 'Con heridas' : p.cuerpo.comida < 15 ? 'Con hambre' : p.cansancio > 72 ? 'Con cansancio' : p.cansancio > 45 ? 'Algo de cansancio' : 'En forma';
      html = `<i>${cara(p)}</i><div><b>${p.def.nombre}</b> <small>${p.def.anios} años · ${como}</small><p>${haciendo(p)}</p><small>${p.tarea ? `${p.tarea.porque}.` : ''}</small></div>
        <button data-a="seguir" class="${j.siguiendo === p ? 'activo' : ''}">${trazo(TRAZOS.otear)}Seguir</button><button data-a="entrar" class="principal">${trazo('M12 6a3 3 0 1 0 .01 0M6 20c0-5 3-7 6-7s6 2 6 7')}Ser ${p.def.nombre}</button>`;
    } else if (e.length) {
      html = `<div><b>${e.length} personas</b><p>${e.map((p) => p.def.nombre).join(', ')}</p><small>Toca adónde van.</small></div>`;
    }
    const viaje = e.length ? j.sociedad.g.salidas.find((s) => s.fase === 'va' && s.que !== 'mudarse' && s.quienes.includes(e[0].def.id)) : undefined;
    if (html) html += `${viaje ? `<button data-a="vuelve">${trazo('M4 12a8 8 0 1 1 3 6M4 19v-5h5')}Volver</button>` : ''}${e.some((p) => p.tarea?.pedida) ? `<button data-a="suelta">${trazo('M4 12a8 8 0 1 1 3 6M4 19v-5h5')}A lo suyo</button>` : ''}<button data-a="cerrar" class="cerrar" aria-label="Soltar">${trazo('M6 6l12 12M18 6L6 18')}</button>`;
    if (html === this.tarjeta) return;
    this.tarjeta = html;
    caja.hidden = !html;
    caja.innerHTML = html;
  }

  private pintarGente(): void {
    const caja = $('gente');
    if (caja.hidden) return;
    const j = this.juego;
    const firma = j.tribu.personas.map((p) => p.def.id + haciendo(p) + j.elegidas.includes(p)).join();
    if (firma === this.filas) return;
    // Solo cambian los textos: así un toque a medias no se pierde.
    const nueva = !this.filas || caja.children.length !== j.tribu.personas.length || j.tribu.personas.some((p, i) => (caja.children[i] as HTMLElement).dataset.id !== p.def.id);
    this.filas = firma;
    if (nueva) caja.innerHTML = j.tribu.personas.map((p) => `<button data-id="${p.def.id}"><i>${cara(p)}</i><span><b>${p.def.nombre}</b><small></small></span></button>`).join('');
    j.tribu.personas.forEach((p, i) => {
      const b = caja.children[i];
      b.querySelector('small')!.textContent = haciendo(p);
      b.classList.toggle('activo', j.elegidas.includes(p));
    });
  }

  /** Las primeras veces, una frase con lo siguiente que se puede hacer. */
  private pintarPista(): void {
    const j = this.juego;
    const n = this.av.encargos();
    const texto = this.entrada.rodeando ? 'Rodea con el dedo a quien quieras' : j.marcha === 0 ? 'En pausa. Puedes mirar y encargar igual'
      : n >= 3 ? '' : j.elegidas.length ? 'Ahora toca un sitio, una planta o el fuego' : 'Toca a alguien de tu tribu';
    if ($('pista').textContent !== texto) $('pista').textContent = texto;
    $('pista').hidden = !texto;
    $('pista').classList.toggle('arriba', !$('tarjeta').hidden);
  }
}
