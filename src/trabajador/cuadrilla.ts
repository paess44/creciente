import { Obrero } from './obrero';
import type { Atlas } from '../sim/mundo/real/atlas';
import type { Encargo, Entrega } from './protocolo';

type SinId<T> = T extends { id: number } ? Omit<T, 'id'> : never;
type Resolver = (e: Entrega) => void;

/**
 * Reparte encargos entre uno o dos Workers. Cada uno lleva pocos encargos a la
 * vez para que, si el jugador cambia de rumbo, lo urgente no espere en la cola.
 * Si el navegador no deja crear Workers, trabaja a ratos en el hilo principal.
 */
export class Cuadrilla {
  private obreros: { w: Worker; ocupados: number }[] = [];
  private pendientes = new Map<number, { resolver: Resolver; obrero: { ocupados: number } }>();
  private sig = 1;
  private local: Obrero | null = null;
  private colaLocal: { e: Encargo; r: Resolver }[] = [];

  constructor(epoca: string, semilla: number, atlas?: Atlas) {
    const iniciar: Encargo = { tipo: 'iniciar', epoca, semilla, atlas };
    const cuantos = (navigator.hardwareConcurrency || 4) >= 6 ? 2 : 1;
    try {
      for (let i = 0; i < cuantos; i++) {
        const w = new Worker(new URL('./trabajador.ts', import.meta.url), { type: 'module' });
        const o = { w, ocupados: 0 };
        w.onmessage = (m: MessageEvent<Entrega>) => {
          const p = this.pendientes.get(m.data.id);
          if (!p) return;
          this.pendientes.delete(m.data.id);
          p.obrero.ocupados--;
          p.resolver(m.data);
        };
        w.onerror = () => this.pasarALocal(iniciar);
        w.postMessage(iniciar);
        this.obreros.push(o);
      }
    } catch {
      this.pasarALocal(iniciar);
    }
  }

  private reintentos = new Map<number, Encargo>();
  private pasarALocal(iniciar: Encargo): void {
    if (this.local) return;
    this.local = new Obrero();
    this.local.atender(iniciar);
    for (const o of this.obreros) o.w.terminate();
    this.obreros = [];
    for (const [id, p] of this.pendientes) {
      const e = this.reintentos.get(id);
      if (e) this.colaLocal.push({ e, r: p.resolver });
    }
    this.pendientes.clear();
  }

  /** Cuántos encargos más conviene mandar ahora. */
  get huecos(): number {
    if (this.local) return Math.max(0, 2 - this.colaLocal.length);
    return this.obreros.reduce((s, o) => s + Math.max(0, 3 - o.ocupados), 0);
  }

  encargar(e: SinId<Encargo>, resolver: Resolver): void {
    const id = this.sig++;
    const completo = { ...e, id } as Encargo;
    if (this.local) {
      this.colaLocal.push({ e: completo, r: resolver });
      return;
    }
    const o = this.obreros.reduce((a, b) => (b.ocupados < a.ocupados ? b : a));
    o.ocupados++;
    this.reintentos.set(id, completo);
    this.pendientes.set(id, { obrero: o, resolver: (x) => { this.reintentos.delete(id); resolver(x); } });
    o.w.postMessage(completo);
  }

  /** Solo hace algo sin Workers: gasta como mucho `ms` por fotograma. */
  trabajar(ms: number): void {
    const fin = performance.now() + ms;
    while (this.local && this.colaLocal.length && performance.now() < fin) {
      const { e, r } = this.colaLocal.shift()!;
      r(this.local.atender(e)!.entrega);
    }
  }

  cerrar(): void {
    for (const o of this.obreros) o.w.terminate();
    this.obreros = [];
    this.pendientes.clear();
    this.colaLocal = [];
  }
}
