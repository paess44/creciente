import type { CamaraAlta } from '../camara/alta';

type Dedo = { x: number; y: number; t: number };
const TOQUE = { pixeles: 9, ms: 500 };

/** Dedos en la vista desde fuera: uno desplaza, dos amplían y giran, un toque elige y, con «Varios», uno rodea. */
export class EntradaAlta {
  /** Con esto puesto, un dedo rodea gente en vez de mover el mundo. */
  rodeando = false;
  lazo: { x: number; y: number }[] = [];
  private dedos = new Map<number, Dedo>();
  private inicio = { x: 0, y: 0, t: 0 };
  private movido = false;
  private giro = 0;
  private gira = false;
  private teclas = new Set<string>();

  constructor(private zona: HTMLElement, private cam: () => CamaraAlta, private avisa: { tocar(x: number, y: number): void; mover(): void; lazo(fin: boolean): void }) {
    zona.addEventListener('pointerdown', this.abajo);
    zona.addEventListener('pointermove', this.mueve);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zona.addEventListener(t, this.arriba);
    zona.addEventListener('contextmenu', (e) => e.preventDefault());
    zona.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    zona.addEventListener('wheel', (e) => {
      e.preventDefault();
      cam().pinzar(e.clientX, e.clientY, e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0014), 0);
      avisa.mover();
    }, { passive: false });
    addEventListener('keydown', (e) => { if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) this.teclas.add(e.code); });
    addEventListener('keyup', (e) => { this.teclas.delete(e.code); });
    addEventListener('blur', () => this.soltarTodo());
  }

  soltarTodo(): void {
    this.dedos.clear();
    this.teclas.clear();
    this.lazo = [];
    this.avisa.lazo(true);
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
      this.movido = false;
      if (this.rodeando) this.lazo = [{ x: e.clientX, y: e.clientY }];
      // Tocar para la inercia, como en cualquier mapa.
      this.cam().soltar();
    } else {
      // El segundo dedo siempre es la cámara, también mientras se rodea.
      this.movido = true;
      this.giro = 0;
      this.gira = false;
      this.lazo = [];
      this.avisa.lazo(false);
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
      if (this.rodeando) {
        const u = this.lazo[this.lazo.length - 1];
        if (u && Math.hypot(e.clientX - u.x, e.clientY - u.y) > 4) { this.lazo.push({ x: e.clientX, y: e.clientY }); this.avisa.lazo(false); }
      } else {
        this.cam().arrastrar(d.x, d.y, e.clientX, e.clientY, ms);
        this.avisa.mover();
      }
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
  };

  private arriba = (e: PointerEvent) => {
    if (!this.dedos.delete(e.pointerId) || this.dedos.size) return;
    if (this.rodeando && this.lazo.length > 5) this.avisa.lazo(true);
    else if (!this.movido && e.type === 'pointerup' && e.timeStamp - this.inicio.t < TOQUE.ms) this.avisa.tocar(e.clientX, e.clientY);
    else if (this.movido && !this.rodeando) this.cam().soltar();
    this.lazo = [];
    if (this.rodeando) this.avisa.lazo(false);
  };
}
