import type { Labor } from '../sim/faena';

/** Efectos hechos con osciladores y ruido: no hay archivos que descargar. */
export class Sonido {
  activo = true;
  private c: AudioContext | null = null;
  private ruido: AudioBuffer | null = null;

  /** Los navegadores solo dejan sonar después de un toque. */
  despertar(): void {
    try {
      this.c ??= new AudioContext();
      if (this.c.state === 'suspended') void this.c.resume();
      if (!this.ruido) {
        this.ruido = this.c.createBuffer(1, this.c.sampleRate * 0.4, this.c.sampleRate);
        const d = this.ruido.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
    } catch { this.c = null; }
  }

  private sopla(frec: number, dura: number, vol: number, q = 1, cuando = 0): void {
    const c = this.c;
    if (!this.activo || !c || !this.ruido) return;
    const t = c.currentTime + cuando;
    const s = c.createBufferSource();
    s.buffer = this.ruido;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = frec * (0.92 + Math.random() * 0.16);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dura);
    s.connect(f).connect(g).connect(c.destination);
    s.start(t, Math.random() * 0.1, dura);
  }
  private nota(frec: number, dura: number, vol: number, cuando = 0, a = frec): void {
    const c = this.c;
    if (!this.activo || !c) return;
    const t = c.currentTime + cuando;
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(frec, t);
    o.frequency.exponentialRampToValueAtTime(a, t + dura);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dura);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dura);
  }

  madera(): void { this.sopla(420, 0.12, 0.7, 2); this.nota(170, 0.1, 0.35, 0, 90); }
  piedra(): void { this.sopla(2600, 0.07, 0.5, 5); this.nota(900, 0.05, 0.12, 0, 600); }
  coge(): void { this.sopla(1300, 0.09, 0.22, 1); this.nota(420, 0.09, 0.12, 0.03, 640); }
  come(): void { for (let i = 0; i < 3; i++) this.sopla(1500, 0.06, 0.3, 2, i * 0.13); }
  cae(): void { this.sopla(300, 0.4, 0.8, 0.7, 1.05); this.nota(80, 0.35, 0.6, 1.1, 38); }
  rompe(): void { this.sopla(800, 0.2, 0.6, 1); this.nota(300, 0.2, 0.2, 0, 90); }
  descubre(): void { [523, 659, 784, 1047].forEach((f, i) => this.nota(f, 0.35, 0.16, i * 0.09)); }
  lanza(): void { this.sopla(900, 0.18, 0.35, 0.8); }
  hiere(): void { this.sopla(260, 0.12, 0.8, 1.2); this.nota(120, 0.12, 0.4, 0, 60); }
  duele(): void { this.sopla(200, 0.2, 0.9, 0.8); this.nota(210, 0.22, 0.35, 0.02, 110); }
  bebe(): void { for (let i = 0; i < 3; i++) this.nota(300 + i * 60, 0.1, 0.18, i * 0.14, 520 + i * 60); }
  prende(): void { for (let i = 0; i < 6; i++) this.sopla(1800 + Math.random() * 1500, 0.05, 0.3, 3, i * 0.06 + Math.random() * 0.03); this.sopla(300, 0.4, 0.35, 0.6, 0.1); }
  crepita(vol: number): void { this.sopla(1500 + Math.random() * 2500, 0.03, 0.16 * vol, 4); }
  grune(): void { for (let i = 0; i < 3; i++) this.nota(95 + Math.random() * 20, 0.14, 0.4, i * 0.15, 65); }
  aulla(): void { this.nota(330, 0.5, 0.1, 0, 520); this.nota(520, 1.3, 0.1, 0.45, 380); }
  /** Un compás de trabajo. */
  labor(l: Labor): void {
    if (l === 'picar') { this.sopla(3000, 0.06, 0.45, 6); this.nota(1100 + Math.random() * 200, 0.04, 0.1, 0, 700); }
    else if (l === 'raspar') this.sopla(2100, 0.3, 0.16, 1.5);
    else if (l === 'frotar') for (let i = 0; i < 4; i++) this.sopla(900 + (i % 2) * 300, 0.12, 0.16, 1.5, i * 0.13);
    else if (l === 'montar') { this.sopla(480, 0.12, 0.45, 1.5); this.nota(140, 0.08, 0.2, 0.02, 90); }
    else if (l === 'asar') for (let i = 0; i < 4; i++) this.sopla(3500 + Math.random() * 2500, 0.05, 0.1, 2, i * 0.12);
    else this.sopla(1200, 0.16, 0.13, 2);
  }
  quema(): void { this.sopla(5200, 0.45, 0.5, 0.8); this.duele(); }
  chapotea(vol: number): void { this.sopla(700, 0.28, 0.6 * vol, 0.7); this.sopla(1700, 0.2, 0.3 * vol, 1, 0.06); }
  pica(): void { this.nota(880, 0.09, 0.2); this.nota(1175, 0.14, 0.2, 0.1); this.chapotea(0.5); }
  apunta(): void { this.nota(660, 0.12, 0.1); this.nota(880, 0.2, 0.1, 0.1); }
  falla(): void { this.nota(240, 0.2, 0.18, 0, 170); }
}
