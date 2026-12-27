import type { CamaraAlta } from '../camara/alta';

type Dedo = { x: number; y: number; t: number };
const TOQUE = { pixeles: 9, ms: 500, doble: 300, cerca: 34 };

interface Avisa {
  tocar(x: number, y: number): void;
  /** Dos toques seguidos en el mismo sitio. */
  doble(x: number, y: number): void;
  mover(): void;
  /** Se ha acabado un gesto de cámara. */
  fin(que: 'mueve' | 'zoom'): void;
}

/** Dedos en la vista desde fuera: uno desplaza, dos amplían y giran, un toque elige y dos seguidos acercan. */
export class EntradaAlta {
  private dedos = new Map<number, Dedo>();
  private inicio = { x: 0, y: 0, t: 0 };
  private ultimo = { x: 0, y: 0, t: -1e9 };
  private movido = false;
  private pellizca = false;
  private giro = 0;
  private gira = false;
  private teclas = new Set<string>();

  constructor(private zona: HTMLElement, private cam: () => CamaraAlta, private avisa: Avisa) {
    zona.addEventListener('pointerdown', this.abajo);
    zona.addEventListener('pointermove', this.mueve);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zona.addEventListener(t, this.arriba);
    zona.addEventListener('contextmenu', (e) => e.preventDefault());
    zona.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    zona.addEventListener('wheel', (e) => {
      e.preventDefault();
      cam().pinzar(e.clientX, e.clientY, e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0014), 0);
      avisa.mover();
      avisa.fin('zoom');
    }, { passive: false });
    addEventListener('keydown', (e) => { if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) this.teclas.add(e.code); });
    addEventListener('keyup', (e) => { this.teclas.delete(e.code); });
    addEventListener('blur', () => this.soltarTodo());
  }

  soltarTodo(): void {
    this.dedos.clear();
    this.teclas.clear();
  }

  /** Con teclado: flechas para moverse, Q y E para girar. */
  leerTeclado(dt: number): void {
    if (!this.teclas.size) return;
    const k = (a: string, b: string) => (this.teclas.has(a) || this.teclas.has(b) ? 1 : 0);
    const x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    const c = this.cam(), g = k('KeyE', 'KeyE') - k('KeyQ', 'KeyQ');
    if (g) c.girar(g * 2.2, dt);
    if (!x && !y) return;
    const cx = c.ancho / 2, cy = c.alto / 2, v = 620 * dt;
    c.arrastrar(cx, cy, cx - x * v, cy - y * v, dt * 1000);
    this.avisa.mover();
  }

  private abajo = (e: PointerEvent) => {
    if (this.dedos.size >= 2) return;
    this.zona.setPointerCapture(e.pointerId);
    this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (this.dedos.size === 1) {
      this.inicio = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      this.movido = this.pellizca = false;
      // Tocar para la inercia, como en cualquier mapa.
      this.cam().soltar();
    } else {
      this.movido = this.pellizca = true;
      this.giro = 0;
      this.gira = false;
    }
  };

  private mueve = (e: PointerEvent) => {
    const d = this.dedos.get(e.pointerId);
    if (!d) return;
    const antes = [...this.dedos.values()].map((q) => ({ ...q }));
    const ms = e.timeStamp - d.t;
    if (this.dedos.size === 1) {
      if (!this.movido) {
        if (Math.hypot(e.clientX - this.inicio.x, e.clientY - this.inicio.y) < TOQUE.pixeles) return;
        this.movido = true;
      }
      this.cam().arrastrar(d.x, d.y, e.clientX, e.clientY, ms);
      this.avisa.mover();
      Object.assign(d, { x: e.clientX, y: e.clientY, t: e.timeStamp });
      return;
    }
    Object.assign(d, { x: e.clientX, y: e.clientY, t: e.timeStamp });
    const [a0, b0] = antes, [a1, b1] = [...this.dedos.values()];
    const l0 = Math.hypot(b0.x - a0.x, b0.y - a0.y), l1 = Math.hypot(b1.x - a1.x, b1.y - a1.y);
    if (l0 < 12 || l1 < 12) return;
    let g = Math.atan2(b1.y - a1.y, b1.x - a1.x) - Math.atan2(b0.y - a0.y, b0.x - a0.x);
    g = Math.atan2(Math.sin(g), Math.cos(g));
    // Pellizcar nunca sale perfecto: el mundo solo gira si de verdad se giran los dedos.
    this.giro += g;
    if (!this.gira && Math.abs(this.giro) > 0.14) this.gira = true;
    this.cam().pinzar((a0.x + b0.x) / 2, (a0.y + b0.y) / 2, (a1.x + b1.x) / 2, (a1.y + b1.y) / 2, l1 / l0, this.gira ? g : 0);
    this.avisa.mover();
  };

  private arriba = (e: PointerEvent) => {
    if (!this.dedos.delete(e.pointerId) || this.dedos.size) return;
    if (!this.movido && e.type === 'pointerup' && e.timeStamp - this.inicio.t < TOQUE.ms) {
      const u = this.ultimo;
      const dos = e.timeStamp - u.t < TOQUE.doble && Math.hypot(e.clientX - u.x, e.clientY - u.y) < TOQUE.cerca;
      this.ultimo = { x: e.clientX, y: e.clientY, t: dos ? -1e9 : e.timeStamp };
      if (dos) this.avisa.doble(e.clientX, e.clientY); else this.avisa.tocar(e.clientX, e.clientY);
    } else if (this.movido) {
      this.cam().soltar();
      this.avisa.fin(this.pellizca ? 'zoom' : 'mueve');
    }
  };
}
