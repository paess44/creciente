/** Lo que sale de medir un rato de juego. */
export interface Medida { fps: number; p95: number; memoria: number | null }

/** Cuenta fotogramas durante unos segundos de juego de verdad. */
export class Medidor {
  private tiempos: number[] | null = null;
  private quedan = 0;
  constructor(private alAcabar: (m: Medida) => void, private alContar: (segundos: number) => void) {}

  empezar(segundos: number): void {
    this.tiempos = [];
    this.quedan = segundos * 1000;
  }
  fotograma(ms: number, parado: boolean): void {
    // En pausa no se cuenta: mediría el menú.
    if (!this.tiempos || parado || ms > 2000) return;
    this.tiempos.push(ms);
    this.quedan -= ms;
    this.alContar(Math.ceil(Math.max(0, this.quedan) / 1000));
    if (this.quedan > 0) return;
    const l = this.tiempos.sort((a, b) => a - b);
    this.tiempos = null;
    const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    this.alAcabar({
      fps: Math.round(1000 / (l.reduce((a, b) => a + b, 0) / l.length)),
      p95: Math.round(l[Math.floor(l.length * 0.95)]),
      memoria: m ? Math.round(m.usedJSHeapSize / 1048576) : null,
    });
  }
}
