import { limitar } from '../sim/nucleo/mates';

export interface OpcionesEntrada { zurdo: boolean; radio: number }

/**
 * Traduce dedos, teclado y ratón a intenciones: hacia dónde ir, cuánto girar
 * la cámara, saltar… No sabe nada del personaje.
 */
export class Entrada {
  /** Joystick: x derecha, y adelante; fuerza 0-1. */
  x = 0;
  y = 0;
  fuerza = 0;
  /** Empujar el joystick más allá del aro esprinta. */
  aTope = false;
  giroX = 0;
  giroY = 0;
  zoom = 1;
  private saltos = 0;
  private stick: { id: number; ox: number; oy: number } | null = null;
  private vista = new Map<number, { x: number; y: number }>();
  private pinza = 0;
  private teclas = new Set<string>();
  private aro: HTMLElement;
  private pomo: HTMLElement;

  constructor(private zona: HTMLElement, private op: OpcionesEntrada, private alAgachar: () => void, private alAccion: () => void) {
    this.aro = zona.querySelector('.aro')!;
    this.pomo = zona.querySelector('.pomo')!;
    zona.addEventListener('pointerdown', this.abajo);
    zona.addEventListener('pointermove', this.mueve);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zona.addEventListener(t, this.arriba);
    zona.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom *= Math.exp(-e.deltaY * 0.0012); }, { passive: false });
    zona.addEventListener('contextmenu', (e) => e.preventDefault());
    // Safari y algunos Chrome amplían la página con dos dedos si no se impide aquí.
    zona.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    window.addEventListener('keydown', this.tecla);
    window.addEventListener('keyup', (e) => { this.teclas.delete(e.code); });
    window.addEventListener('blur', () => this.soltarTodo());
    this.reposo();
  }

  cambiar(op: OpcionesEntrada): void {
    this.op = op;
    this.reposo();
  }

  saltar(): void {
    this.saltos++;
  }
  tomarSalto(): boolean {
    const s = this.saltos > 0;
    this.saltos = 0;
    return s;
  }

  /** Olvida todos los dedos: al abrir un menú o cambiar de aplicación. */
  soltarTodo(): void {
    this.stick = null;
    this.vista.clear();
    this.teclas.clear();
    this.x = this.y = this.fuerza = this.giroX = this.giroY = 0;
    this.aTope = false;
    this.reposo();
  }

  /** Llamar una vez por fotograma: el teclado, si se usa, manda sobre el joystick. */
  leerTeclado(): void {
    if (this.stick) return;
    const k = (a: string, b: string) => (this.teclas.has(a) || this.teclas.has(b) ? 1 : 0);
    const x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    const y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    const l = Math.hypot(x, y);
    this.x = l ? x / l : 0;
    this.y = l ? y / l : 0;
    this.fuerza = l ? (this.teclas.has('AltLeft') ? 0.5 : 1) : 0;
    this.aTope = this.teclas.has('ShiftLeft');
  }

  private tecla = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (!e.repeat) {
      if (e.code === 'Space') this.saltar();
      if (e.code === 'KeyC') this.alAgachar();
      if (e.code === 'KeyE') this.alAccion();
    }
    this.teclas.add(e.code);
  };

  private esLadoStick(x: number): boolean {
    const mitad = this.zona.clientWidth * 0.46;
    return this.op.zurdo ? x > this.zona.clientWidth - mitad : x < mitad;
  }

  private abajo = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.zona.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'mouse' && !this.stick && this.esLadoStick(e.clientX)) {
      // El joystick nace donde se apoya el pulgar.
      this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
      this.pintar(0, 0);
      this.aro.classList.add('activo');
      return;
    }
    if (this.vista.size < 2) this.vista.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.pinza = 0;
  };

  private mueve = (e: PointerEvent) => {
    if (this.stick?.id === e.pointerId) {
      const R = this.op.radio;
      let dx = e.clientX - this.stick.ox;
      let dy = e.clientY - this.stick.oy;
      const l = Math.hypot(dx, dy);
      if (l > R * 1.7) {
        // El centro sigue al pulgar si se aleja mucho: nunca hay que recolocarlo.
        const t = (l - R * 1.7) / l;
        this.stick.ox += dx * t;
        this.stick.oy += dy * t;
        dx *= 1 - t;
        dy *= 1 - t;
      }
      const d = Math.hypot(dx, dy);
      const muerta = R * 0.12;
      this.fuerza = limitar((d - muerta) / (R * 0.92 - muerta), 0, 1);
      this.aTope = d > R * 1.3;
      if (d > 0.01) {
        this.x = dx / d;
        this.y = -dy / d;
      }
      const v = Math.min(d, R * 1.3) / (d || 1);
      this.pintar(dx * v, dy * v);
      return;
    }
    const p = this.vista.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.vista.size === 2) {
      const [a, b] = [...this.vista.values()];
      const l = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinza > 0 && l > 10) this.zoom *= l / this.pinza;
      this.pinza = l;
    } else {
      this.giroX += dx;
      this.giroY += dy;
    }
  };

  private arriba = (e: PointerEvent) => {
    if (this.stick?.id === e.pointerId) {
      this.stick = null;
      this.x = this.y = this.fuerza = 0;
      this.aTope = false;
      this.reposo();
    }
    if (this.vista.delete(e.pointerId)) this.pinza = 0;
  };

  private pintar(dx: number, dy: number): void {
    const s = this.stick!;
    this.aro.style.transform = `translate(${s.ox}px, ${s.oy}px)`;
    this.pomo.style.transform = `translate(${s.ox + dx}px, ${s.oy + dy}px)`;
    this.aro.classList.toggle('tope', this.aTope);
  }

  private reposo(): void {
    this.aro.classList.remove('activo', 'tope');
    this.aro.style.transform = this.pomo.style.transform = '';
  }
}
