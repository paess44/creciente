import type { Juego } from '../juego';
import { LADO_MAPA, type TipoMarca } from '../sim/mapa';
import { BALDOSAS, PX } from '../sim/mundo/plano';
import { limitar } from '../sim/nucleo/mates';
import { colorDe, MARCAS } from './iconos';

const N = BALDOSAS * PX;
const lienzoDe = (n: number) => Object.assign(document.createElement('canvas'), { width: n, height: n });
const PERGAMINO = '#d9c49a';

/** Dibuja lo explorado: un minimapa que gira con la cámara y el mapa grande, que se mueve y amplía. */
export class MapaUI {
  marca: TipoMarca = 'campamento';
  /** Si está puesto, el siguiente toque elige un sitio en vez de dejar una marca. */
  elegir: ((d: { x: number; z: number; nombre: string; pueblo?: string }) => void) | null = null;
  private terreno = lienzoDe(N);
  private niebla = lienzoDe(LADO_MAPA);
  private listo = lienzoDe(N);
  private pedidas = new Set<number>();
  private version = -1;
  private hecho = -1e4;
  private sucio = true;
  private vista = { x: 0, z: 0, escala: 0.2 };
  private dedos = new Map<number, { x: number; y: number }>();
  private movido = 0;
  private pinza = 0;

  constructor(private juego: Juego, private mini: HTMLCanvasElement, private grande: HTMLCanvasElement) {
    grande.onpointerdown = (e) => {
      grande.setPointerCapture(e.pointerId);
      if (!this.dedos.size) this.movido = 0;
      this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.pinza = 0;
    };
    grande.onpointermove = (e) => {
      const d = this.dedos.get(e.pointerId);
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX;
      d.y = e.clientY;
      this.movido += Math.hypot(dx, dy);
      if (this.dedos.size === 2) {
        const [a, b] = [...this.dedos.values()];
        const l = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinza && l > 10) this.ampliar(l / this.pinza);
        this.pinza = l;
        this.movido = 99;
      } else {
        this.vista.x -= dx / this.vista.escala;
        this.vista.z -= dy / this.vista.escala;
      }
      this.pintar();
    };
    const fin = (e: PointerEvent) => {
      if (this.dedos.delete(e.pointerId) && !this.dedos.size && this.movido < 9 && e.type === 'pointerup') this.tocar(e);
    };
    grande.onpointerup = grande.onpointercancel = fin;
    grande.onwheel = (e) => { this.ampliar(Math.exp(-e.deltaY * 0.0015)); this.pintar(); };
  }

  private ampliar(k: number): void {
    this.vista.escala = limitar(this.vista.escala * k, 0.028, 1.2);
  }

  /** Quien se maneja o, desde fuera, el sitio al que se mira. */
  private get punto(): { x: number; z: number; rumbo: number } {
    const j = this.juego;
    return j.dentro ? j.personaje.e : { x: j.alta.fx, z: j.alta.fz, rumbo: j.alta.yaw };
  }
  private get rumbo(): number {
    return this.juego.dentro ? this.juego.camara.yaw : this.juego.alta.yaw;
  }
  /** La gente, como puntos; quien está elegido, más claro. */
  private gente(c: CanvasRenderingContext2D, X: (x: number, z: number) => [number, number], r: number): void {
    for (const p of this.juego.tribu.personas) {
      if (p === this.juego.dentro) continue;
      const [x, y] = X(p.e.x, p.e.z);
      const si = this.juego.elegidas.includes(p);
      c.beginPath();
      c.arc(x, y, si ? r * 1.5 : r, 0, 7);
      c.fillStyle = si ? '#fff6e2' : '#e8792f';
      c.strokeStyle = '#2b1f18';
      c.lineWidth = 1.6;
      c.fill();
      c.stroke();
    }
  }

  /** `lejos`: abarca media jornada de camino, para elegir adónde ir. */
  abrir(lejos = false): void {
    const e = lejos ? this.juego.tribu.campamento : this.punto;
    this.vista = { x: e.x, z: e.z, escala: lejos ? this.grande.clientHeight / 4200 : Math.max(0.24, this.grande.clientHeight / 950) };
    this.pintar();
  }

  private tocar(e: PointerEvent): void {
    const r = this.grande.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const ms = this.juego.mapa.marcas;
    if (this.elegir) {
      const x = this.vista.x + (px - r.width / 2) / this.vista.escala, z = this.vista.z + (py - r.height / 2) / this.vista.escala;
      const m = this.juego.epoca.mundo.lado / 2 - 60;
      const q = this.conocidos().map((k) => ({ ...k, d: Math.hypot(k.x - x, k.z - z) * this.vista.escala })).filter((k) => k.d < 26).sort((a, b) => a.d - b.d)[0];
      const elige = this.elegir;
      if (Math.max(Math.abs(x), Math.abs(z)) > m && !q) return;
      elige(q ? { x: q.x, z: q.z, nombre: q.nombre, pueblo: q.pueblo } : { x, z, nombre: this.juego.mapa.visto(x, z) ? this.juego.epoca.biomas.find((b) => b.id === this.juego.gen.biomaDominante(x, z))!.nombre : 'Tierra desconocida' });
      return;
    }
    const cerca = ms.findIndex((m) => Math.hypot((m.x - this.vista.x) * this.vista.escala + r.width / 2 - px, (m.z - this.vista.z) * this.vista.escala + r.height / 2 - py) < 24);
    if (cerca >= 0) ms.splice(cerca, 1);
    else if (ms.length < 60) ms.push({ x: Math.round(this.vista.x + (px - r.width / 2) / this.vista.escala), z: Math.round(this.vista.z + (py - r.height / 2) / this.vista.escala), tipo: this.marca });
    this.pintar();
  }

  /** Lugares y tribus que ya tienen nombre, y rumores que no. */
  private conocidos(): { x: number; z: number; nombre: string; pueblo?: string; color?: string; rumor?: boolean }[] {
    const j = this.juego, { sociedad } = j;
    if (!j.sociedad) return [];
    return [
      ...j.epoca.mundo.hitos.filter((h) => j.taller.saber.vistos.includes(`hito:${h.id}`)).map((h) => ({ nombre: h.nombre, x: (j.gen.colocados.find((g) => g.hito === h.id) ?? h).x, z: (j.gen.colocados.find((g) => g.hito === h.id) ?? h).z })),
      ...j.epoca.vecinos.pueblos.filter((p) => sociedad.conoce(p.id)).map((p) => ({ ...sociedad.sitio(p.id), nombre: p.nombre, pueblo: p.id, color: p.color })),
      ...sociedad.rumores().slice(0, 7).map((q) => ({ x: q.x, z: q.z, nombre: q.pueblo ? 'Unos desconocidos' : 'Un sitio del que se habla', pueblo: q.pueblo, rumor: true })),
    ];
  }

  /** Pide las baldosas exploradas y vuelve a componer si hay novedades. */
  private componer(): void {
    const mapa = this.juego.mapa;
    const lado = this.juego.epoca.mundo.lado;
    // Con gente explorando hay novedades sin parar: con repintar cada segundo basta.
    if (mapa.version !== this.version && performance.now() - this.hecho > 1000) {
      this.hecho = performance.now();
      this.version = mapa.version;
      this.sucio = true;
      const c = this.niebla.getContext('2d')!;
      const im = c.createImageData(LADO_MAPA, LADO_MAPA);
      for (let k = 0; k < LADO_MAPA * LADO_MAPA; k++) if (mapa.bits[k >> 3] & (1 << (k & 7))) {
        im.data[k * 4 + 3] = 255;
        const q = LADO_MAPA / BALDOSAS;
        const a = k % LADO_MAPA, b = Math.floor(k / LADO_MAPA);
        // Un cuadro de margen: el borde difuminado también necesita terreno debajo.
        for (const [u, v] of [[a - 1, b - 1], [a + 1, b - 1], [a - 1, b + 1], [a + 1, b + 1]]) {
          this.pedir(limitar(Math.floor(u / q), 0, BALDOSAS - 1), limitar(Math.floor(v / q), 0, BALDOSAS - 1));
        }
      }
      c.putImageData(im, 0, 0);
    }
    if (!this.sucio || !lado) return;
    this.sucio = false;
    const c = this.listo.getContext('2d')!;
    c.globalCompositeOperation = 'copy';
    c.drawImage(this.niebla, 0, 0, N, N);
    c.globalCompositeOperation = 'source-in';
    c.drawImage(this.terreno, 0, 0);
  }

  private pedir(i: number, j: number): void {
    const k = j * BALDOSAS + i;
    if (this.pedidas.has(k)) return;
    this.pedidas.add(k);
    this.juego.cuadrilla.encargar({ tipo: 'mapa', i, j }, (e) => {
      if (e.tipo !== 'mapa') return;
      this.terreno.getContext('2d')!.putImageData(new ImageData(e.pixeles, PX, PX), i * PX, j * PX);
      this.sucio = true;
      if (this.grande.clientWidth) this.pintar();
    });
  }

  private preparar(c: HTMLCanvasElement): [CanvasRenderingContext2D, number, number] {
    const r = Math.min(2, devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) {
      c.width = Math.round(w * r);
      c.height = Math.round(h * r);
    }
    const x = c.getContext('2d')!;
    x.setTransform(r, 0, 0, r, 0, 0);
    x.fillStyle = PERGAMINO;
    x.fillRect(0, 0, w, h);
    return [x, w, h];
  }

  private simbolo(c: CanvasRenderingContext2D, tipo: TipoMarca, x: number, y: number, r: number): void {
    const m = MARCAS[tipo];
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.fillStyle = '#2b1f18';
    c.fill();
    c.strokeStyle = m.color;
    c.lineWidth = r * 0.17;
    c.stroke();
    c.scale(r / 17, r / 17);
    c.translate(-12, -12);
    c.lineWidth = 2;
    c.lineJoin = c.lineCap = 'round';
    c.stroke(new Path2D(m.trazo));
    c.restore();
  }

  private flecha(c: CanvasRenderingContext2D, r: number): void {
    c.beginPath();
    c.moveTo(0, -r);
    c.lineTo(r * 0.72, r * 0.8);
    c.lineTo(0, r * 0.4);
    c.lineTo(-r * 0.72, r * 0.8);
    c.closePath();
    c.fillStyle = '#fff6e2';
    c.strokeStyle = '#2b1f18';
    c.lineWidth = 2;
    c.fill();
    c.stroke();
  }

  /** Adónde manda la guía: un punto si está a la vista del minimapa, una punta de flecha en el borde si no. */
  private meta(c: CanvasRenderingContext2D, color: string, flecha: boolean): void {
    c.beginPath();
    if (flecha) {
      c.moveTo(0, -8);
      c.lineTo(9, 7);
      c.lineTo(-9, 7);
      c.closePath();
    } else c.arc(0, 0, 6.5, 0, 7);
    c.fillStyle = color;
    c.strokeStyle = '#2b1f18';
    c.lineWidth = 2.5;
    c.fill();
    c.stroke();
  }

  pintarMini(): void {
    this.componer();
    const [c, w, h] = this.preparar(this.mini);
    const e = this.punto;
    const lado = this.juego.epoca.mundo.lado;
    // Píxeles por metro: al alejarse, el minimapa abarca más.
    const k = w / (this.juego.dentro ? 420 : limitar(this.juego.alta.dist * 3, 420, 1100));
    const gira = this.rumbo - Math.PI;
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(gira);
    c.save();
    c.scale(k, k);
    c.translate(-e.x, -e.z);
    c.drawImage(this.listo, -lado / 2, -lado / 2, lado, lado);
    c.restore();
    this.gente(c, (x, z) => [(x - e.x) * k, (z - e.z) * k], 2.8);
    for (const m of [{ ...this.juego.tribu.campamento, tipo: 'campamento' as TipoMarca }, ...this.juego.mapa.marcas]) {
      const dx = (m.x - e.x) * k, dz = (m.z - e.z) * k;
      const d = Math.hypot(dx, dz);
      // Lejos se quedan en el borde, como una brújula.
      const f = Math.min(1, (w / 2 - 10) / (d || 1));
      c.save();
      c.translate(dx * f, dz * f);
      c.rotate(-gira);
      this.simbolo(c, m.tipo, 0, 0, 8);
      c.restore();
    }
    const meta = this.juego.consejero.consejo;
    if (meta?.destino) {
      const dx = (meta.destino.x - e.x) * k, dz = (meta.destino.z - e.z) * k;
      const d = Math.hypot(dx, dz);
      const tope = w / 2 - 9;
      c.save();
      if (d > tope) {
        c.rotate(Math.atan2(dx, -dz));
        c.translate(0, -tope);
      } else {
        c.translate(dx, dz);
        c.rotate(-gira);
      }
      this.meta(c, colorDe(meta.icono), d > tope);
      c.restore();
    }
    c.save();
    c.translate(0, -(w / 2 - 9));
    c.rotate(-gira);
    c.fillStyle = '#8c2f1f';
    c.font = '700 13px system-ui';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.strokeStyle = PERGAMINO;
    c.lineWidth = 3;
    c.strokeText('N', 0, 0);
    c.fillText('N', 0, 0);
    c.restore();
    c.rotate(Math.PI - e.rumbo);
    this.flecha(c, 8);
    c.restore();
  }

  pintar(): void {
    this.componer();
    const [c, w, h] = this.preparar(this.grande);
    const { x, z, escala } = this.vista;
    const lado = this.juego.epoca.mundo.lado;
    const X = (a: number) => (a - x) * escala + w / 2;
    const Z = (a: number) => (a - z) * escala + h / 2;
    c.drawImage(this.listo, X(-lado / 2), Z(-lado / 2), lado * escala, lado * escala);
    c.strokeStyle = '#7a5b3a88';
    c.lineWidth = 2;
    c.strokeRect(X(-lado / 2), Z(-lado / 2), lado * escala, lado * escala);
    c.font = '600 14px Georgia, serif';
    c.textAlign = 'center';
    c.lineWidth = 3.5;
    c.lineJoin = 'round';
    for (const q of this.juego.epoca.mundo.hitos) {
      if (!this.juego.taller.saber.vistos.includes(`hito:${q.id}`)) continue;
      const s = this.juego.gen.colocados.find((g) => g.hito === q.id) ?? q;
      c.strokeStyle = '#f1e2c0';
      c.fillStyle = '#3a2417';
      c.strokeText(q.nombre, X(s.x), Z(s.z));
      c.fillText(q.nombre, X(s.x), Z(s.z));
    }
    if (document.body.classList.contains('sin-guia')) for (const q of this.conocidos()) {
      if (!q.rumor && !q.color) continue;
      const px = X(q.x), pz = Z(q.z);
      c.beginPath();
      c.arc(px, pz, q.rumor ? 11 : 13, 0, 7);
      c.fillStyle = q.color ?? '#7a5b3ab0';
      c.strokeStyle = '#2b1f18';
      c.lineWidth = 2;
      c.fill();
      c.stroke();
      c.fillStyle = q.rumor ? '#f1e2c0' : '#2b1f18';
      c.font = '700 15px system-ui';
      c.fillText(q.rumor ? '?' : '▲', px, pz + 5);
      if (q.rumor) continue;
      c.font = '600 14px Georgia, serif';
      c.strokeStyle = '#f1e2c0';
      c.lineWidth = 3.5;
      c.fillStyle = '#3a2417';
      c.strokeText(q.nombre, px, pz + 29);
      c.fillText(q.nombre, px, pz + 29);
    }
    for (const s of this.juego.sociedad.g.salidas) {
      const d = this.juego.sociedad.donde(s);
      c.beginPath();
      c.moveTo(X(d.x), Z(d.z));
      for (const [a, b] of s.ruta.slice(s.tramo + 1)) c.lineTo(X(a), Z(b));
      c.setLineDash([6, 6]);
      c.strokeStyle = '#8c2f1f';
      c.lineWidth = 2.5;
      c.stroke();
      c.setLineDash([]);
    }
    for (const m of [{ ...this.juego.tribu.campamento, tipo: 'campamento' as TipoMarca }, ...this.juego.mapa.marcas]) this.simbolo(c, m.tipo, X(m.x), Z(m.z), 14);
    this.gente(c, (a, b) => [X(a), Z(b)], 5);
    const e = this.punto;
    const meta = this.juego.consejero.consejo;
    if (meta?.destino) {
      c.save();
      c.setLineDash([3, 7]);
      c.strokeStyle = '#2b1f18a0';
      c.beginPath();
      c.moveTo(X(e.x), Z(e.z));
      c.lineTo(X(meta.destino.x), Z(meta.destino.z));
      c.stroke();
      c.setLineDash([]);
      c.translate(X(meta.destino.x), Z(meta.destino.z));
      this.meta(c, colorDe(meta.icono), false);
      c.restore();
    }
    c.save();
    c.translate(X(e.x), Z(e.z));
    c.rotate(Math.PI - e.rumbo);
    this.flecha(c, 13);
    c.restore();
    // Escala: 200 m.
    c.fillStyle = '#3a2417';
    // A la derecha: a la izquierda están las marcas.
    c.fillRect(w - 18 - 200 * escala, h - 16, 200 * escala, 3);
    c.textAlign = 'right';
    c.font = '600 12px system-ui';
    c.fillText('200 m', w - 18, h - 22);
  }
}
