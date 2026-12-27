import type { Juego } from '../juego';
import type { Cuanto, Salto } from '../sim/salto';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const ESTACION = ['Primavera', 'Verano', 'Otoño', 'Invierno'];
const SALTOS: [Cuanto, string, string][] = [['manana', 'Hasta mañana', 'Se levanta el sol y seguís'], ['estacion', 'Una estación', 'Tres días de juego'], ['anio', 'Un año', 'Doce días de juego']];

/** Dejar pasar el tiempo: se elige cuánto, se ven correr los días y se para si pasa algo gordo. */
export class SaltoUI {
  private juego!: Juego;
  private pintadas = 0;
  private antes = '';
  private hecho: Salto | null = null;
  private que: Cuanto = 'manana';

  constructor(private en: { suena(que: 'toca' | 'gran' | 'hecho'): void; avisar(t: string, ms?: number): void; alAbrir(): void; alCerrar(): void }) {
    $('b-salto').onclick = () => { $('elige-salto').hidden = !$('elige-salto').hidden; en.suena('toca'); };
    $('elige-salto').innerHTML = `${SALTOS.map(([k, n, d]) => `<button data-s="${k}"><b>${n}</b><small>${d}</small></button>`).join('')}<p>Se para solo si pasa algo importante.</p>`;
    $('elige-salto').onclick = (e) => {
      const s = (e.target as HTMLElement).closest('button')?.dataset.s;
      if (s) this.empezar(s as Cuanto);
    };
    $('salto').onclick = (e) => {
      const a = (e.target as HTMLElement).closest('button')?.dataset.a;
      if (!a) return;
      en.suena('toca');
      const s = this.hecho!;
      this.hecho = null;
      if (a === 'sigue') { this.vaciar(); this.juego.seguirSalto(s); } else if (a === 'otra') this.empezar(this.que); else this.cerrar();
    };
  }
  poner(j: Juego): void {
    this.juego = j;
    this.hecho = null;
    $('salto').hidden = $('elige-salto').hidden = true;
    j.alSaltar = (s) => this.parar(s);
  }
  get abierto(): boolean { return !$('salto').hidden; }
  recoger(): void { $('elige-salto').hidden = true; }

  private vaciar(): void {
    this.pintadas = 0;
    this.antes = '';
    $('salto').querySelector('.hoja')!.setAttribute('hidden', '');
    $('salto').querySelector('.corre')!.removeAttribute('hidden');
    $('salto').querySelector('ul')!.replaceChildren();
  }
  private empezar(c: Cuanto): void {
    this.que = c;
    this.recoger();
    this.en.alAbrir();
    this.vaciar();
    $('salto').hidden = false;
    this.juego.saltar(c);
  }
  private cerrar(): void {
    $('salto').hidden = true;
    this.en.alCerrar();
  }
  private fecha(): [string, string] {
    const r = this.juego.reloj, n = r.def.diasPorAnio, d = r.dias % n;
    return [ESTACION[Math.floor((d / n) * 4)], `Año ${r.anio + 1}, día ${Math.floor(d) + 1}`];
  }
  /** Cada fotograma mientras corre. */
  pintar(): void {
    const s = this.juego?.salto;
    if (!s) return;
    const [a, b] = this.fecha(), c = $('salto').querySelector('.corre')!;
    if (a + b !== this.antes) { this.antes = a + b; c.querySelector('h2')!.textContent = a; c.querySelector('p')!.textContent = b; $('salto').dataset.e = a; }
    (c.querySelector('i') as HTMLElement).style.transform = `scaleX(${Math.min(1, s.avance)})`;
    for (; this.pintadas < s.notas.length; this.pintadas++) {
      const l = document.createElement('li');
      l.textContent = s.notas[this.pintadas].texto;
      const u = c.querySelector('ul')!;
      u.append(l);
      while (u.children.length > 3) u.firstElementChild!.remove();
    }
  }
  private parar(s: Salto): void {
    this.hecho = s;
    const q = s.parado, dias = Math.max(1, Math.round(this.juego.reloj.dias - s.desde)), j = this.juego;
    // Una noche sin novedad no necesita contarse.
    if (!q && this.que === 'manana' && !s.notas.length) { this.hecho = null; this.cerrar(); this.en.avisar('Ha pasado la noche sin novedad.'); return; }
    const notas = s.notas.map((n) => n.texto).filter((t) => !q || !t.includes(q.texto)).slice(-5);
    const quedan = s.quedan;
    $('salto').querySelector('.corre')!.setAttribute('hidden', '');
    const h = $('salto').querySelector('.hoja')!;
    h.removeAttribute('hidden');
    h.innerHTML = `<header><small>${this.fecha().join(' · ')}</small><h2>${q ? q.titulo ?? 'Algo ha pasado' : this.que === 'anio' ? 'Ha pasado un año' : this.que === 'estacion' ? 'Ha pasado una estación' : 'Buenos días'}</h2></header>
      <div class="cuenta">${q ? `<p class="gran">${q.texto}</p>` : ''}${notas.length ? `${q ? '<h4>Antes de eso</h4>' : ''}<ul>${notas.map((t) => `<li>${t}</li>`).join('')}</ul>` : q ? '' : '<p>Días tranquilos, sin nada que contar.</p>'}
      <p class="como"><b>${j.sociedad.bocas}</b> personas · comida para <b>${(Math.floor(Math.min(99, j.sociedad.diasComida) * 10) / 10).toString().replace('.', ',')}</b> días · ${dias === 1 ? 'ha pasado un día' : `han pasado ${dias} días`}</p></div>
      <div class="pie">${q && quedan > 0 ? `<button data-a="sigue">Seguir <small>${quedan === 1 ? 'queda 1 día' : `quedan ${quedan} días`}</small></button>` : `<button data-a="otra">Saltar otra vez</button>`}<button data-a="aqui" class="principal">Quedarme aquí</button></div>`;
    this.en.suena(q ? 'gran' : 'hecho');
  }
}
