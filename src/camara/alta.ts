import { acercar, acercarAngulo, limitar, mezclar, normalizarAngulo } from '../sim/nucleo/mates';

type Punto = { x: number; z: number };
export const ZOOM = { min: 5.5, max: 520 };

/**
 * Cámara desde fuera. Mira a un punto del suelo y se acerca o se aleja de él.
 * Al arrastrar, el sitio que hay bajo el dedo se queda bajo el dedo.
 */
export class CamaraAlta {
  /** Punto del suelo al que se mira. */
  fx = 0; fy = 0; fz = 0;
  yaw = 0;
  /** Metros hasta ese punto. */
  dist = 30;
  // Posición de la lente, lista para el render.
  ox = 0; oy = 0; oz = 0;
  ancho = 1; alto = 1; fov = 50;
  private vx = 0; private vz = 0;
  private vuelo: (Punto & { dist: number }) | null = null;
  private quieto = 9;

  constructor(private limite: number, private suelo: (x: number, z: number) => number) {}

  /** De cerca se mira casi de frente, para ver caras; de lejos, casi desde arriba. */
  get pitch(): number {
    const k = limitar(Math.log(this.dist / 7) / Math.log(170 / 7), 0, 1);
    return mezclar(0.36, 1.08, k ** 0.8);
  }

  colocar(x: number, z: number, dist = this.dist, yaw = this.yaw): void {
    Object.assign(this, { fx: x, fz: z, dist, yaw, vx: 0, vz: 0, vuelo: null });
    this.fy = this.suelo(x, z);
    this.situar();
  }
  /** Va hasta un sitio sin saltos. */
  volar(x: number, z: number, dist = this.dist): void {
    this.vuelo = { x, z, dist };
    this.vx = this.vz = 0;
  }
  parar(): void {
    this.vuelo = null;
    this.vx = this.vz = 0;
  }

  // ── Dedos ──
  private direccion(px: number, py: number): [number, number, number] {
    const p = this.pitch, s = Math.sin(this.yaw), c = Math.cos(this.yaw), sp = Math.sin(p), cp = Math.cos(p);
    const t = Math.tan((this.fov * Math.PI) / 360);
    const nx = ((2 * px) / this.ancho - 1) * t * (this.ancho / this.alto), ny = (1 - (2 * py) / this.alto) * t;
    return [s * cp - c * nx + s * sp * ny, -sp + cp * ny, c * cp + s * nx + c * sp * ny];
  }
  /** Punto bajo el dedo, en el plano que pasa por donde se mira. */
  private plano(px: number, py: number): Punto {
    const [dx, dy, dz] = this.direccion(px, py);
    const h = this.oy - this.fy;
    // Hacia el horizonte el plano se va al infinito: se corta antes.
    const t = Math.min(h / Math.max(0.05, -dy), (this.dist * 4) / Math.hypot(dx, dz));
    return { x: this.ox + dx * t, z: this.oz + dz * t };
  }
  private mover(dx: number, dz: number): void {
    this.fx = limitar(this.fx + dx, -this.limite, this.limite);
    this.fz = limitar(this.fz + dz, -this.limite, this.limite);
    this.situar();
  }
  arrastrar(ax: number, ay: number, bx: number, by: number, ms: number): void {
    this.vuelo = null;
    const a = this.plano(ax, ay), b = this.plano(bx, by);
    const dx = a.x - b.x, dz = a.z - b.z;
    this.mover(dx, dz);
    const k = 1000 / Math.max(8, ms);
    this.vx = mezclar(this.vx, dx * k, 0.4);
    this.vz = mezclar(this.vz, dz * k, 0.4);
    this.quieto = 0;
  }
  /** Al levantar el dedo sigue un poco, salvo que ya estuviera parado. */
  soltar(): void {
    if (this.quieto > 0.09) this.vx = this.vz = 0;
    const v = Math.hypot(this.vx, this.vz), max = this.dist * 3.5;
    if (v > max) { this.vx *= max / v; this.vz *= max / v; }
    this.quieto = 9;
  }
  /** Dos dedos: ampliar y girar alrededor del punto que queda entre ellos. */
  pinzar(px: number, py: number, qx: number, qy: number, amplia: number, gira: number): void {
    this.parar();
    const a = this.plano(px, py);
    this.dist = limitar(this.dist / amplia, ZOOM.min, ZOOM.max);
    this.yaw = normalizarAngulo(this.yaw + gira);
    this.situar();
    const b = this.plano(qx, qy);
    this.mover(a.x - b.x, a.z - b.z);
  }

  // ── Cada fotograma ──
  actualizar(dt: number, sigue: Punto | null): void {
    this.quieto += dt;
    if (this.vuelo) {
      // Si se va hacia alguien que anda, se le alcanza donde esté.
      if (sigue) { this.vuelo.x = sigue.x; this.vuelo.z = sigue.z; }
      const q = this.vuelo;
      const k = 4.2;
      this.fx = acercar(this.fx, q.x, k, dt);
      this.fz = acercar(this.fz, q.z, k, dt);
      this.dist = Math.exp(acercar(Math.log(this.dist), Math.log(q.dist), k, dt));
      if (Math.hypot(this.fx - q.x, this.fz - q.z) < this.dist * 0.01 && Math.abs(this.dist / q.dist - 1) < 0.01) this.vuelo = null;
    } else if (sigue) {
      this.fx = acercar(this.fx, sigue.x, 5, dt);
      this.fz = acercar(this.fz, sigue.z, 5, dt);
    } else if (this.quieto > 5 && (this.vx || this.vz)) {
      this.mover(this.vx * dt, this.vz * dt);
      this.vx = acercar(this.vx, 0, 5, dt);
      this.vz = acercar(this.vz, 0, 5, dt);
      if (Math.hypot(this.vx, this.vz) < this.dist * 0.01) this.vx = this.vz = 0;
    }
    this.fy = acercar(this.fy, this.suelo(this.fx, this.fz), 5, dt);
    this.situar();
  }
  /** Gira hasta mirar en un rumbo, para quien usa teclado o ratón. */
  girar(a: number, dt: number): void {
    this.yaw = acercarAngulo(this.yaw, this.yaw + a, 1, dt);
  }

  private situar(): void {
    const p = this.pitch, cp = Math.cos(p);
    // Lo que se mira está un poco por encima del suelo cuando se está cerca: la cara, no los pies.
    const ojos = limitar(1.3 - this.dist / 40, 0, 1.1);
    this.ox = this.fx - Math.sin(this.yaw) * cp * this.dist;
    this.oz = this.fz - Math.cos(this.yaw) * cp * this.dist;
    this.oy = Math.max(this.fy + ojos + Math.sin(p) * this.dist, this.suelo(this.ox, this.oz) + 1.6);
  }

  /** Dónde se ve en pantalla un punto del mundo; null si queda detrás. */
  proyectar(x: number, y: number, z: number): { x: number; y: number; hondo: number } | null {
    const p = this.pitch, s = Math.sin(this.yaw), c = Math.cos(this.yaw), sp = Math.sin(p), cp = Math.cos(p);
    const dx = x - this.ox, dy = y - this.oy, dz = z - this.oz;
    const hondo = dx * s * cp - dy * sp + dz * c * cp;
    if (hondo < 0.3) return null;
    const t = Math.tan((this.fov * Math.PI) / 360) * hondo;
    const nx = (-dx * c + dz * s) / (t * (this.ancho / this.alto));
    const ny = (dx * s * sp + dy * cp + dz * c * sp) / t;
    return { x: ((nx + 1) * this.ancho) / 2, y: ((1 - ny) * this.alto) / 2, hondo };
  }
  /** Metros que ocupa un píxel a esa distancia. */
  metros(hondo: number): number {
    return (2 * Math.tan((this.fov * Math.PI) / 360) * hondo) / this.alto;
  }
  /** Punto del terreno bajo el dedo, con sus cuestas; null si es cielo. */
  tocar(px: number, py: number): (Punto & { y: number; hondo: number }) | null {
    const [dx, dy, dz] = this.direccion(px, py);
    let a = 0;
    const lejos = this.dist * 6 + 200;
    for (let t = 1; t < lejos; t += Math.max(0.4, t * 0.02)) {
      if (this.oy + dy * t > this.suelo(this.ox + dx * t, this.oz + dz * t)) { a = t; continue; }
      let b = t;
      for (let i = 0; i < 12; i++) {
        const m = (a + b) / 2;
        if (this.oy + dy * m > this.suelo(this.ox + dx * m, this.oz + dz * m)) a = m; else b = m;
      }
      const x = this.ox + dx * b, z = this.oz + dz * b;
      return Math.max(Math.abs(x), Math.abs(z)) > this.limite ? null : { x, y: this.suelo(x, z), z, hondo: b };
    }
    return null;
  }
}
