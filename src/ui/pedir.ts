import type { Juego } from '../juego';
import type { Objeto } from '../sim/datos/tipos';
import { destreza } from '../sim/tribu/caracter';
import { MAX_PEDIDOS } from '../sim/tribu/pedidos';
import type { Persona } from '../sim/tribu/persona';
import { cara } from './alta';
import { iconoObjeto, siluetaForma, trazo } from './iconos';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const X = trazo('M6 6l12 12M18 6L6 18');

/** Pedir una herramienta: cuál, con qué piedra y a quién. Lo que aún no conocen se ve como un hueco por descubrir. */
export class PedirUI {
  private juego!: Juego;
  private objeto = '';
  private material: string | undefined;
  private quien = '';
  private pintado = '';
  private ultima = 0;

  constructor(private en: { avisar(t: string, ms?: number): void; suena(que: 'toca' | 'no' | 'va'): void; alAbrir(): void; alCerrar(): void }) {
    $('pedir').onclick = (e) => {
      const a = (e.target as HTMLElement).closest('button')?.dataset.a;
      if (a) this.pulsar(a);
    };
  }
  poner(j: Juego): void {
    this.juego = j;
    this.objeto = this.quien = '';
    this.material = undefined;
    $('pedir').hidden = true;
  }
  get abierto(): boolean { return !$('pedir').hidden; }
  abrir(objeto?: string): void {
    this.en.alAbrir();
    const l = this.juego.tribu.pedidos.descubiertas();
    this.escoger(objeto ?? (this.objeto || l[0]?.objeto || 'hacha'));
    this.juego.aprende.pasa('abrePedir');
    $('pedir').hidden = false;
    this.pintar(true);
    for (const c of $('pedir').querySelectorAll('.lista, .ficha')) c.scrollTop = 0;
  }
  cerrar(): void {
    if (!this.abierto) return;
    $('pedir').hidden = true;
    this.en.alCerrar();
  }
  private escoger(objeto: string): void {
    const p = this.juego.tribu.pedidos;
    this.objeto = objeto;
    const m = p.materiales(objeto);
    this.material = (m.find((q) => !q.lejos && !p.pega(objeto, q.id)) ?? m[0])?.id;
    this.quien = p.maestro(objeto)?.def.id ?? '';
  }

  private pulsar(a: string): void {
    const [que, x] = a.split(':'), t = this.juego.tribu;
    this.en.suena('toca');
    if (que === 'cerrar') { this.cerrar(); return; }
    if (que === 'ver') { this.escoger(x); this.pintar(true); $('pedir').querySelector('.ficha')!.scrollTop = 0; return; }
    if (que === 'con') this.material = x;
    else if (que === 'quien') this.quien = x;
    else if (que === 'deja') t.pedidos.cancelar(Number(x));
    else if (que === 'pide') {
      const p = t.pedidos.pedir(this.objeto, this.material, t.personas.find((q) => q.def.id === this.quien));
      if (typeof p === 'string') { this.en.avisar(p, 3600); this.en.suena('no'); }
      else {
        const maestro = t.personas.find((q) => q.def.id === p.quien)!;
        this.juego.aprende.pasa('pide');
        this.juego.aprende.pasa(`pide:${this.objeto}`);
        this.cerrar();
        this.en.suena('va');
        this.en.avisar(`${maestro.def.nombre} hará ${t.pedidos.nombre(p)}. Ya se ponen a ello.`, 3800);
        this.juego.alCampamento();
        return;
      }
    }
    this.pintar(true);
  }

  cada(t: number): void {
    if (!this.abierto || t - this.ultima < 500) return;
    this.ultima = t;
    this.pintar();
  }
  /** Cómo sería hecha con lo elegido, para dibujarla. */
  private modelo(id: string, material?: string): Objeto {
    const o = this.juego.catalogo.objetos.get(id)!;
    return { def: id, desgaste: 0, piezas: o.piezas.filter((p) => !p.opcional).map((p) => ({ rol: p.rol, material: material && p.materiales.includes(material) ? material : p.materiales[0], masaKg: 1 })) };
  }
  private pintar(ya = false): void {
    const { tribu: t, epoca, catalogo: cat } = this.juego, P = t.pedidos;
    const lista = epoca.trato.pedir.map((q) => {
      const no = P.ignora(q.objeto).length > 0, o = cat.objetos.get(q.objeto)!;
      const hay = t.almacenes.reduce((n, l) => n + l.guarda!.filter((x) => x.def === q.objeto).length, 0);
      return `<button data-a="ver:${q.objeto}" class="${q.objeto === this.objeto ? 'activo' : ''} ${no ? 'no' : ''}">${no ? siluetaForma(o.forma) : iconoObjeto(this.modelo(q.objeto), cat)}<b>${no ? '?' : o.nombre.replace(/ de piedra$/, '')}</b>${hay ? `<em>${hay}</em>` : ''}</button>`;
    }).join('');
    const enMarcha = P.lista.map((p) => { const m = t.personas.find((q) => q.def.id === p.quien); return `<div class="marcha"><i>${m ? cara(m) : ''}</i><span><b>${P.nombre(p).replace(/^./, (c) => c.toUpperCase())}</b><small>${P.estado(p)}</small></span><button data-a="deja:${p.id}" aria-label="Dejar de hacerlo">${X}</button></div>`; }).join('');
    const html = [`${lista}`, enMarcha && `<h4>En marcha (${P.lista.length} de ${MAX_PEDIDOS})</h4>${enMarcha}`, this.ficha()].join('§');
    if (!ya && html === this.pintado) return;
    this.pintado = html;
    const caja = $('pedir');
    caja.querySelector('.rejilla')!.innerHTML = lista;
    caja.querySelector('.encargos')!.innerHTML = enMarcha ? `<h4>En marcha (${P.lista.length} de ${MAX_PEDIDOS})</h4>${enMarcha}` : '';
    caja.querySelector('.ficha')!.innerHTML = this.ficha();
    caja.querySelector('.pie')!.innerHTML = this.pie();
  }
  private ficha(): string {
    const { tribu: t, catalogo: cat, epoca } = this.juego, P = t.pedidos, q = P.pedible(this.objeto)!;
    const o = cat.objetos.get(q.objeto)!, no = P.ignora(q.objeto);
    if (no.length) {
      const cosas = no.map((id) => cat.objetos.get(id)!.nombre.toLowerCase());
      const caza = no.some((id) => epoca.animales.some((a) => a.da.some((d) => d.objeto === id)));
      return `<h3>Por descubrir</h3><p>${q.para}. Para saber cómo se hace, antes tienen que traer a casa: <b>${cosas.join(', ')}</b>.</p><p><small>${caza ? 'Sale de la caza: manda a alguien con una lanza, o prepara una cacería en Tribu.' : 'Está por el campo: toca las plantas y las piedras para ver qué dan.'}</small></p>`;
    }
    const la = this.ella(q);
    const m = P.materiales(q.objeto), pega = P.pega(q.objeto, this.material);
    const mejor = P.maestro(q.objeto);
    const otros = [...t.personas].filter((p) => !p.menor && !p.viaje && p !== mejor).sort((a, b) => this.sabe(b) - this.sabe(a)).slice(0, 3);
    const quien = [mejor, ...otros].filter((p): p is Persona => !!p);
    return `<h3>${o.nombre}</h3><p>${q.para}.</p>
      ${m.length ? `<h4>¿Con qué piedra?</h4><div class="piedras">${m.map((x) => `<button data-a="con:${x.id}" class="${x.id === this.material ? 'activo' : ''}"><u style="background:${cat.materiales.get(x.id)!.color}"></u><span><b>${x.nombre}</b><small>${x.nota}. ${x.hay ? 'Hay en casa' : x.lejos ? 'No se ve cerca' : 'Hay cerca'}</small></span></button>`).join('')}</div>` : ''}
      <h4>¿Quién ${la ? 'la' : 'lo'} hace?</h4><div class="quien">${quien.map((p, i) => `<button data-a="quien:${p.def.id}" class="${p.def.id === this.quien ? 'activo' : ''}"><i>${cara(p)}</i><span><b>${p.def.nombre}</b><small>${i === 0 ? 'Es quien mejor sabe' : this.sabe(p) > 0.55 ? 'Se le da bien' : this.sabe(p) > 0.4 ? 'Se apaña' : 'Le saldrá peor'}</small></span></button>`).join('')}</div>
      <p class="${pega ? 'mal' : ''}">${pega ?? P.resumen(q.objeto, this.material)}</p>`;
  }
  private sabe(p: Persona): number {
    return destreza(p, this.juego.tribu.pedidos.materiales(this.objeto).length ? 'piedra' : 'manos');
  }
  /** «Una cesta» o «un hacha»: se la pide; «un cuchillo»: se lo pide. */
  private ella(q: { objeto: string; un: string }): boolean { return q.un.startsWith('una ') || q.objeto === 'hacha'; }
  private pie(): string {
    const { tribu: t } = this.juego, P = t.pedidos, q = P.pedible(this.objeto)!;
    if (P.ignora(q.objeto).length) return '<small>Se destapará en cuanto lo tengan en las manos.</small>';
    const p = t.personas.find((x) => x.def.id === this.quien);
    return p ? `<button data-a="pide" class="principal" ${P.pega(q.objeto, this.material) ? 'disabled' : ''}><i>${cara(p)}</i><span><b>Pedir ${q.un}</b><small>${p.def.nombre} ${this.ella(q) ? 'la' : 'lo'} termina junto al fuego</small></span></button>` : '';
  }
}
