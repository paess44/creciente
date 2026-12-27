import type { ElementoMundo, TiempoDef } from '../datos/tipos';
import { CAPAS, escalaDe, giroDe, type CeldaPlantas } from './plantas';
import { normalizarAngulo } from '../nucleo/mates';
import type { MundoGenerado, Agua } from './generador';
import type { SueloVisible } from './malla';

/** Perfil de las rocas: [distancia al centro, altura] con escala 1. Lo usan la física y el dibujo. */
export const PERFIL_PENASCO: [number, number][] = [[0, 1.15], [0.5, 1.0], [0.85, 0.62], [1.12, -0.35]];
export const PERFIL_AGUJA: [number, number][] = [[0, 4.6], [0.35, 4.35], [0.62, 2.9], [0.8, 1.2], [1.05, -0.4]];

/** Abrigo rocoso: herradura de roca con techo y la boca abierta. Medidas en metros. */
export const ABRIGO = { interior: 4.6, exterior: 7.8, techo: 3.3, cima: 5.7, boca: 0.95 };
export const cimaAbrigo = (r: number) => ABRIGO.cima - 1.6 * (r / ABRIGO.exterior) ** 3;

export function alturaPerfil(perfil: [number, number][], r: number): number {
  for (let i = 1; i < perfil.length; i++) {
    if (r <= perfil[i][0]) {
      const [r0, h0] = perfil[i - 1];
      const [r1, h1] = perfil[i];
      return h0 + ((h1 - h0) * (r - r0)) / (r1 - r0);
    }
  }
  return -Infinity;
}

interface Tronco { x: number; z: number; r: number }
interface Roca { x: number; y: number; z: number; e: number; giro: number; tipo: 'penasco' | 'aguja' | 'abrigo'; radio: number }

/** Lo que el personaje y la cámara necesitan saber del mundo sólido. */
export interface Entorno {
  /** Altura donde se apoya algo que está a la altura `y`. */
  apoyo(x: number, z: number, y: number): number;
  /** Altura del techo sobre ese punto (Infinity al aire libre). */
  techo(x: number, z: number, y: number): number;
  agua(x: number, z: number, salida: Agua): Agua;
  /** Saca un círculo de los troncos con los que choca. */
  separar(p: { x: number; z: number }, radio: number): void;
}

export class MundoSolido implements Entorno {
  private celdas = new Map<number, { troncos: Tronco[]; rocas: Roca[] }>();
  constructor(readonly gen: MundoGenerado, readonly suelo: SueloVisible, private elementos: ElementoMundo[]) {}

  private clave = (cx: number, cz: number) => (cx + 4096) * 16384 + cz + 4096;

  tiene(cx: number, cz: number): boolean {
    return this.celdas.has(this.clave(cx, cz));
  }

  poner(c: CeldaPlantas): void {
    const troncos: Tronco[] = [];
    const rocas: Roca[] = [];
    for (const t of c.tipos) {
      const el = this.elementos[t.elemento];
      for (let i = t.desde; i < t.desde + t.cuantos; i++) {
        const [x, y, z, w] = c.datos.subarray(i * 4, i * 4 + 4);
        const e = escalaDe(w);
        if (e <= 0) continue; // talado o recogido
        if (el.modelo === 'penasco' || el.modelo === 'aguja' || el.modelo === 'abrigo') {
          const radio = el.modelo === 'penasco' ? 1.12 * e : el.modelo === 'aguja' ? 1.05 * e : ABRIGO.exterior;
          rocas.push({ x, y, z, e, giro: giroDe(w), tipo: el.modelo, radio });
        } else if (el.tronco) troncos.push({ x, z, r: el.tronco * e });
      }
    }
    this.celdas.set(this.clave(c.cx, c.cz), { troncos, rocas });
  }

  quitar(cx: number, cz: number): void {
    this.celdas.delete(this.clave(cx, cz));
  }

  private alrededor(x: number, z: number, margen: number, f: (c: { troncos: Tronco[]; rocas: Roca[] }) => void): void {
    const L = CAPAS.alta.lado;
    for (let cx = Math.floor((x - margen) / L); cx <= Math.floor((x + margen) / L); cx++) {
      for (let cz = Math.floor((z - margen) / L); cz <= Math.floor((z + margen) / L); cz++) {
        const c = this.celdas.get(this.clave(cx, cz));
        if (c) f(c);
      }
    }
  }

  apoyo(x: number, z: number, y: number): number {
    let h = this.suelo.en(x, z);
    this.alrededor(x, z, 8, (c) => {
      for (const r of c.rocas) {
        const d = Math.hypot(x - r.x, z - r.z);
        if (d > r.radio) continue;
        if (r.tipo === 'abrigo') {
          const cima = r.y + cimaAbrigo(d);
          if (cima > h && (y > cima - 0.8 || this.esPared(r, x, z, d))) h = cima;
        } else {
          const t = r.y + alturaPerfil(r.tipo === 'aguja' ? PERFIL_AGUJA : PERFIL_PENASCO, d / r.e) * r.e;
          if (t > h) h = t;
        }
      }
    });
    return h;
  }

  /** Dentro del grosor de la herradura (y no en la boca). */
  private esPared(r: Roca, x: number, z: number, d: number): boolean {
    if (d < ABRIGO.interior) return false;
    return Math.abs(normalizarAngulo(Math.atan2(x - r.x, z - r.z) - r.giro)) > ABRIGO.boca;
  }

  techo(x: number, z: number, y: number): number {
    let t = Infinity;
    this.alrededor(x, z, 8, (c) => {
      for (const r of c.rocas) {
        if (r.tipo !== 'abrigo') continue;
        const d = Math.hypot(x - r.x, z - r.z);
        if (d < r.radio && y < r.y + cimaAbrigo(d) - 0.8 && !this.esPared(r, x, z, d)) t = Math.min(t, r.y + ABRIGO.techo);
      }
    });
    return t;
  }

  agua(x: number, z: number, salida: Agua): Agua {
    return this.gen.agua(x, z, salida);
  }

  clima(x: number, z: number, t: TiempoDef['climas'], salida: { tarde: number; noche: number }): { tarde: number; noche: number } {
    return this.gen.clima(x, z, t, salida);
  }

  separar(p: { x: number; z: number }, radio: number): void {
    this.alrededor(p.x, p.z, 3, (c) => {
      for (const t of c.troncos) {
        const dx = p.x - t.x;
        const dz = p.z - t.z;
        const min = t.r + radio;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 1e-4;
        p.x = t.x + (dx / d) * min;
        p.z = t.z + (dz / d) * min;
      }
    });
  }
}
