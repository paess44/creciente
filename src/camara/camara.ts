import type { Entorno } from '../sim/mundo/obstaculos';
import { acercar, acercarAngulo, limitar, mezclar, normalizarAngulo } from '../sim/nucleo/mates';

export interface AjustesCamara {
  sensibilidad: number;
  invertirY: boolean;
  /** La cámara se coloca sola detrás del personaje al avanzar. */
  seguir: boolean;
}

const MARGEN = 0.38;
const ALREDEDOR = [[0, 0], [MARGEN, 0], [-MARGEN, 0], [0, MARGEN], [0, -MARGEN]];

/**
 * Cámara en tercera persona. Se mueve con suavidad, se acerca enseguida si algo
 * la tapa y se aleja despacio, y nunca queda bajo tierra ni bajo el agua.
 */
export class Camara {
  yaw = 0;
  pitch = 0.24;
  zoom = 5.2;
  /** 0-1: mirada lejana de «otear». */
  oteo = 0;
  oteando = false;
  /** Rumbo de quien trabaja, para rodearlo y verle las manos. */
  obra: number | null = null;
  /** 0-1: cuánto se ha dado ya esa vuelta. Los mandos siguen contando desde `yaw`. */
  ronda = 0;
  /** Hacia dónde se mira de verdad, con la vuelta incluida. */
  miraYaw = 0;
  miraPitch = 0.24;
  private rondaA = 0;
  private lado = 1;
  // Punto al que mira y posición final, listos para el render.
  px = 0; py = 0; pz = 0;
  ox = 0; oy = 0; oz = 0;
  private dist = 5.2;
  private altura = 1.5;
  private sinTocar = 10;
  /** Metros que la cámara va levantada para no rozar el suelo. */
  private alza = 0;
  private ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };

  /** Arrastre en píxeles CSS. */
  girar(dx: number, dy: number, a: AjustesCamara): void {
    const k = 0.0052 * a.sensibilidad * (this.oteando ? 0.5 : 1);
    this.yaw = normalizarAngulo(this.yaw - dx * k);
    this.pitch = limitar(this.pitch + dy * k * 0.75 * (a.invertirY ? -1 : 1), -0.62, 1.25);
    this.sinTocar = 0;
  }

  acercarse(factor: number): void {
    this.zoom = limitar(this.zoom / factor, 2.4, 13);
  }

  colocar(x: number, y: number, z: number): void {
    this.px = x;
    this.py = y + this.altura;
    this.pz = z;
    this.dist = this.zoom;
    this.alza = 0;
  }

  actualizar(
    dt: number, w: Entorno, x: number, y: number, z: number,
    p: { rumbo: number; velocidad: number; alturaOjos: number; pendiente: number }, a: AjustesCamara,
  ): void {
    this.sinTocar += dt;
    if (a.seguir && this.sinTocar > 1.1 && p.velocidad > 1.2 && !this.oteando) {
      // Gira más cuanto más de lado se camina, y nada si se viene hacia la cámara.
      const dif = normalizarAngulo(p.rumbo - this.yaw);
      const lateral = Math.sin(Math.min(Math.abs(dif), Math.PI));
      this.yaw = acercarAngulo(this.yaw, p.rumbo, 0.95 * lateral * Math.min(1, (this.sinTocar - 1.1) * 0.8), dt);
      this.pitch = acercar(this.pitch, limitar(0.24 + p.pendiente * 0.18, 0.05, 0.5), 0.35, dt);
    }
    this.oteo = acercar(this.oteo, this.oteando ? 1 : 0, 4, dt);
    this.altura = acercar(this.altura, p.alturaOjos + this.oteo * 0.7, 7, dt);

    // El punto de mira va pegado en horizontal y amortiguado en vertical: los baches no marean.
    this.px = x;
    this.pz = z;
    const obj = y + this.altura;
    this.py = acercar(this.py, obj, 11, dt);
    this.py = limitar(this.py, obj - 0.9, obj + 0.9);
    this.py = Math.max(this.py, w.apoyo(x, z, y) + 0.6);
    this.py = Math.min(this.py, w.techo(x, z, y) - 0.25);

    if (this.obra !== null) {
      const hasta = (s: number) => normalizarAngulo(this.obra! + s * 2.15 - this.yaw);
      if (this.ronda < 0.02) this.lado = Math.abs(hasta(1)) < Math.abs(hasta(-1)) ? 1 : -1;
      this.rondaA = hasta(this.lado);
    }
    this.ronda = acercar(this.ronda, this.obra !== null ? 1 : 0, this.obra !== null ? 2.6 : 4.5, dt);
    if (this.obra === null && this.ronda < 0.004) this.ronda = 0;
    const yaw = (this.miraYaw = this.yaw + this.rondaA * this.ronda);
    const pitch = (this.miraPitch = mezclar(this.pitch, 0.36, this.ronda));
    const cp = Math.cos(pitch);
    const dx = -Math.sin(yaw) * cp;
    const dy = Math.sin(pitch);
    const dz = -Math.cos(yaw) * cp;
    const quiere = mezclar(this.zoom, Math.min(this.zoom, 3.5), this.ronda) * (1 - 0.45 * this.oteo);
    let libre = quiere;
    const pasos = Math.ceil(quiere / 0.3);
    const cubierto = w.techo(x, z, y) < Infinity;
    for (let i = 1; i <= pasos; i++) {
      const t = (quiere * i) / pasos;
      // Bajo techo la pared cuenta con su margen: si no, el ajuste final la subiría encima de la roca.
      const roza = cubierto && this.sueloEn(w, dx, dy, dz, t) > this.py + dy * t + 0.8;
      if (roza || this.tapado(w, this.px + dx * t, this.py + dy * t, this.pz + dz * t, y)) {
        libre = (quiere * (i - 1)) / pasos;
        break;
      }
    }
    libre = Math.max(0.5, libre);
    if (libre < this.dist) {
      // Se acerca con velocidad limitada; solo salta si de otro modo quedaría metida en la roca.
      this.dist = cubierto ? libre : Math.max(libre, this.dist - 8.5 * dt);
      while (this.dist > libre && this.sueloEn(w, dx, dy, dz) - (this.py + dy * this.dist) > 2.2) {
        this.dist = Math.max(libre, this.dist - 0.25);
      }
    } else this.dist = acercar(this.dist, libre, 2.6, dt);
    this.ox = this.px + dx * this.dist;
    this.oy = this.py + dy * this.dist;
    this.oz = this.pz + dz * this.dist;
    // Última garantía: ni un solo fotograma por debajo del suelo o del agua.
    let min = this.sueloEn(w, dx, dy, dz);
    w.agua(this.ox, this.oz, this.ag);
    if (this.ag.nivel > min - MARGEN) min = Math.max(min, this.ag.nivel + 0.3);
    // Sube al momento para no hundirse, pero baja poco a poco: pasar junto a una roca alta no da un tirón.
    this.alza = Math.max(0, min - this.oy, this.alza - 4 * dt);
    this.oy += this.alza;
    // El techo solo aprieta si se está debajo; desde fuera ya lo ha esquivado el recorrido.
    const techo = cubierto ? w.techo(this.ox, this.oz, this.oy) - 0.2 : Infinity;
    if (this.oy > techo) this.oy = Math.max(min, techo);
  }

  /** Altura mínima admisible de la cámara a esa distancia (por defecto, la actual). */
  private sueloEn(w: Entorno, dx: number, dy: number, dz: number, dist = this.dist): number {
    const x = this.px + dx * dist;
    const z = this.pz + dz * dist;
    const y = this.py + dy * dist;
    let min = -Infinity;
    for (const [qx, qz] of ALREDEDOR) min = Math.max(min, w.apoyo(x + qx, z + qz, y) + MARGEN * 0.8);
    return min;
  }

  private tapado(w: Entorno, x: number, y: number, z: number, yPies: number): boolean {
    return y < w.apoyo(x, z, Math.min(y, yPies + 1)) + MARGEN || y > w.techo(x, z, Math.min(y, yPies + 1)) - 0.2;
  }
}
