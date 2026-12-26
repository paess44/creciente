import type { PezDef } from './datos/tipos';
import type { Cazados } from './fauna';
import type { Agua } from './mundo/generador';
import { hashEnteros } from './nucleo/azar';
import { acercarAngulo, limitar } from './nucleo/mates';

export interface Pez {
  id: number; def: PezDef; zona: string;
  x: number; y: number; z: number; rumbo: number;
  /** Dónde estaba en el paso anterior, para dibujarlo con suavidad. */
  ax: number; ay: number; az: number; ar: number;
  largo: number; vel: number; meta: number; t: number;
  /** Altura del agua sobre él. */
  nivel: number;
  /** Segundos que le quedan de huida. */
  huye: number;
}
interface AguaDe { agua(x: number, z: number, s: Agua): Agua; fondo(x: number, z: number, nivel: number): number }
interface Pescador { x: number; z: number; velocidad: number; agachado: boolean }

const ZONA = 40;
const LEJOS = 42;
const MAXIMO = 12;
/** Días que tarda un tramo de río en recuperar un pez. */
const VUELVE = 2;

/** Los peces que hay alrededor. Aparecen lejos, se asustan de quien corre y se acercan a quien espera quieto. */
export class Peces {
  readonly vivos: Pez[] = [];
  private espera = 0;
  private sig = 1;
  private ag: Agua = { nivel: 0, corrienteX: 0, corrienteZ: 0 };

  constructor(private defs: PezDef[], private semilla: number, private mundo: AguaDe, private sacados: Cazados, private dias: () => number, private azar: () => number) {}

  /** Metros de agua en un punto; negativo en seco. */
  hondo(x: number, z: number): number {
    const { nivel } = this.mundo.agua(x, z, this.ag);
    return nivel - this.mundo.fondo(x, z, nivel);
  }
  private zonaDe(x: number, z: number): string {
    return `pez:${Math.floor(x / ZONA)},${Math.floor(z / ZONA)}`;
  }
  /** Cuántos peces le quedan a este tramo. */
  quedan(x: number, z: number): number {
    const zona = this.zonaDe(x, z);
    const c = this.sacados[zona];
    return 4 + (hashEnteros(this.semilla, Math.floor(x / ZONA), Math.floor(z / ZONA), 77) % 4) - (c && c[1] > this.dias() ? c[0] : 0);
  }

  nacer(def: PezDef, x: number, z: number, largo = def.largo[0] + (def.largo[1] - def.largo[0]) * this.azar()): Pez {
    const r = this.azar() * 6.28;
    const y = this.alto(x, z);
    const p: Pez = { id: this.sig++, def, zona: this.zonaDe(x, z), x, y, z, rumbo: r, nivel: this.ag.nivel, ax: x, ay: y, az: z, ar: r, largo, vel: 0.2, meta: r, t: this.azar() * 3, huye: 0 };
    this.vivos.push(p);
    return p;
  }
  private alto(x: number, z: number): number {
    const h = this.hondo(x, z);
    return this.ag.nivel - limitar(h * 0.42, 0.07, 0.34);
  }
  private cabe(def: PezDef, x: number, z: number): boolean {
    const h = this.hondo(x, z);
    return h > def.hondo[0] && h < def.hondo[1];
  }

  private poblar(q: Pescador): void {
    if (this.vivos.length >= MAXIMO) return;
    for (let i = 0; i < 7; i++) {
      const g = this.azar() * 6.28, d = 8 + this.azar() * 20;
      const x = q.x + Math.sin(g) * d, z = q.z + Math.cos(g) * d;
      const def = this.defs[Math.floor(this.azar() * this.defs.length)];
      if (!def || !this.cabe(def, x, z)) continue;
      const zona = this.zonaDe(x, z);
      const hay = this.vivos.filter((p) => p.zona === zona).length;
      const n = Math.min(this.quedan(x, z) - hay, Math.round(def.grupo[0] + (def.grupo[1] - def.grupo[0]) * this.azar()));
      for (let k = 0; k < n; k++) {
        const ax = x + (this.azar() - 0.5) * 2, az = z + (this.azar() - 0.5) * 2;
        if (this.cabe(def, ax, az)) this.nacer(def, ax, az);
      }
      return;
    }
  }

  paso(dt: number, q: Pescador, cebo: { x: number; z: number; pez: Pez | null } | null): void {
    this.espera -= dt;
    if (this.espera <= 0) {
      this.espera = 0.8;
      for (let i = this.vivos.length - 1; i >= 0; i--) if (Math.hypot(this.vivos[i].x - q.x, this.vivos[i].z - q.z) > LEJOS) this.vivos.splice(i, 1);
      this.poblar(q);
    }
    const susto = (1 + q.velocidad * 1.15) * (q.agachado ? 0.6 : 1);
    for (const p of this.vivos) {
      p.ax = p.x; p.ay = p.y; p.az = p.z; p.ar = p.rumbo;
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      if (d < susto && p.huye <= 0) this.asustar(p, q);
      p.huye -= dt;
      p.t -= dt;
      const va = cebo?.pez === p && p.huye <= 0;
      if (va) p.meta = Math.atan2(cebo!.x - p.x, cebo!.z - p.z);
      else if (p.t <= 0) {
        p.t = 1.5 + this.azar() * 3;
        // Pasado un rato, el que no se mueve deja de dar miedo.
        p.meta = q.velocidad < 0.3 && d < 10 && d > 1.8 && this.azar() < 0.55 ? Math.atan2(q.x - p.x, q.z - p.z) + (this.azar() - 0.5) : p.rumbo + (this.azar() - 0.5) * 2.6;
      }
      const quiere = p.huye > 0 ? 3.4 : va ? 0.85 : 0.3 + 0.25 * Math.sin(p.t * 2);
      p.vel += (quiere - p.vel) * Math.min(1, dt * (p.huye > 0 ? 9 : 2.5));
      const lejos = 0.45 + p.vel * 0.35;
      for (const o of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.6, 3.1]) {
        if (!this.nada(p, p.x + Math.sin(p.meta + o) * lejos, p.z + Math.cos(p.meta + o) * lejos)) continue;
        p.meta += o;
        break;
      }
      p.rumbo = acercarAngulo(p.rumbo, p.meta, p.huye > 0 ? 12 : 4, dt);
      const x = p.x + Math.sin(p.rumbo) * p.vel * dt, z = p.z + Math.cos(p.rumbo) * p.vel * dt;
      if (this.nada(p, x, z) || !this.nada(p, p.x, p.z)) { p.x = x; p.z = z; } else p.vel *= 0.5;
      p.y += (this.alto(p.x, p.z) - p.y) * Math.min(1, dt * 4);
      p.nivel = this.ag.nivel;
    }
  }
  private nada(p: Pez, x: number, z: number): boolean {
    const h = this.hondo(x, z);
    return h > p.def.hondo[0] * 0.9 && h < p.def.hondo[1] * 1.6;
  }

  asustar(p: Pez, de: { x: number; z: number }): void {
    p.huye = 1.4 + this.azar();
    p.meta = Math.atan2(p.x - de.x, p.z - de.z) + (this.azar() - 0.5) * 0.8;
  }
  /** Un chapoteo asusta a todos los de alrededor. */
  chapoteo(x: number, z: number, radio = 5): void {
    for (const p of this.vivos) if (Math.hypot(p.x - x, p.z - z) < radio) this.asustar(p, { x, z });
  }

  sacar(p: Pez): void {
    const i = this.vivos.indexOf(p);
    if (i >= 0) this.vivos.splice(i, 1);
    const c = this.sacados[p.zona];
    this.sacados[p.zona] = [(c && c[1] > this.dias() ? c[0] : 0) + 1, Math.round((this.dias() + VUELVE) * 100) / 100];
  }
  vaciar(): void {
    this.vivos.length = 0;
  }
}
