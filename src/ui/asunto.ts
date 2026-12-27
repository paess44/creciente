import type { Juego } from '../juego';
import type { Asunto } from '../sim/tribu/asuntos';
import { cara, fe } from './alta';
import { iconoLugar } from './iconos';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** La pregunta abierta: quién habla, qué dice y las dos o tres cosas que se le pueden contestar. El juego espera. */
export class AsuntoUI {
  private juego!: Juego;
  private asunto: Asunto | null = null;
  private dicho = '';

  constructor(private en: { suena(que: 'pregunta' | 'urge' | 'toca'): void; alAbrir(): void; alCerrar(): void }) {
    $('asunto').onclick = (e) => {
      const a = (e.target as HTMLElement).closest('button')?.dataset.a;
      if (!a) return;
      en.suena('toca');
      if (a === 'seguir') this.cerrar();
      else this.contesta(a === 'nada' ? null : a);
    };
  }
  poner(j: Juego): void {
    this.juego = j;
    this.asunto = null;
    $('asunto').hidden = true;
    j.alPreguntar = (a) => this.abrir(a);
  }
  get abierta(): boolean { return !!this.asunto; }

  private abrir(a: Asunto): void {
    this.asunto = a;
    this.dicho = '';
    this.en.alAbrir();
    this.juego.elegidas = [a.quien];
    this.juego.enfocar(a.quien);
    this.juego.pausado = true;
    this.en.suena(a.def.urge ? 'urge' : 'pregunta');
    this.pintar();
    $('asunto').hidden = false;
  }
  private contesta(id: string | null): void {
    this.dicho = this.juego.asuntos.responder(id);
    if (id) this.juego.aprende.pasa('responde');
    this.pintar();
  }
  private cerrar(): void {
    this.asunto = null;
    $('asunto').hidden = true;
    this.juego.preguntando = false;
    this.juego.elegidas = [];
    this.en.alCerrar();
  }
  /** En las ideas, cada respuesta lleva el dibujo de lo que propone. */
  private dibujo(a: Asunto, id: string): string {
    const i = id === 'si' ? a.inventos?.[0] : id === 'otra' ? a.inventos?.[1] : undefined;
    return i ? iconoLugar(i.lugar) : '';
  }
  private pintar(): void {
    const a = this.asunto!, p = a.quien, caja = $('asunto');
    caja.classList.toggle('urge', a.def.urge);
    const otra = a.otro ?? a.uno;
    caja.querySelector('.hoja')!.innerHTML = `<header><i>${cara(p)}</i>${otra ? `<i class="otra">${cara(otra)}</i>` : ''}<div><b>${p.def.nombre}</b><small>${p.anios} años · ${p.caracter.nombre} ${fe(p)}</small></div><em>${a.def.titulo}</em>${this.dicho ? '' : '<button data-a="nada">No contestar</button>'}</header>
      <p class="dicho">${this.dicho || `«${a.dice}»`}</p>
      ${this.dicho ? '<div class="respuestas"><button data-a="seguir" class="principal"><b>Seguir</b></button></div>' : `<div class="respuestas">${a.respuestas.map((r) => `<button data-a="${r.id}">${this.dibujo(a, r.id)}<b>${r.nombre}</b><small>${r.detalle}</small></button>`).join('')}</div>`}`;
  }
}
