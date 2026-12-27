import {
  AdditiveBlending, BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Group, IcosahedronGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PointLight, Quaternion, Vector3,
} from 'three';
import type { TipoLugar } from '../sim/datos/tipos';
import type { Lugar, Lugares } from '../sim/lugares';
import { crearAzar } from '../sim/nucleo/azar';
import type { Vitrina } from './objetos';
import type { Proyectil } from '../sim/vida';
import { Taller } from './modelos';

const M = (x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], rx = 0, ry = 0, rz = 0) =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), new Vector3(...s));
const de = (h: string, k = 1) => { const c = new Color(h).multiplyScalar(k); return () => c; };

function crearLugar(tipo: TipoLugar): BufferGeometry {
  const t = new Taller();
  const r = crearAzar(7);
  const bola = () => new IcosahedronGeometry(1, 0);
  if (tipo === 'hoguera') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      t.pieza(bola(), M(Math.sin(a) * 0.52, 0.05, Math.cos(a) * 0.52, [0.13 + r() * 0.05, 0.1 + r() * 0.04, 0.12], r(), a), de('#8d8478', 0.8 + r() * 0.35));
    }
    t.pieza(new CylinderGeometry(0.44, 0.5, 0.04, 10), M(0, 0.02, 0), de('#2b2320'));
    for (let i = 0; i < 5; i++) t.pieza(new CylinderGeometry(0.035, 0.05, 0.62, 6), M(Math.sin(i * 1.257) * 0.15, 0.2, Math.cos(i * 1.257) * 0.15, [1, 1, 1], -0.7, i * 1.257), de('#5e4330', 0.7 + r() * 0.5));
  } else if (tipo === 'cama') {
    t.pieza(new BoxGeometry(1.05, 0.12, 1.95, 3, 1, 5), M(0, 0.05, 0), de('#a8a052', 0.85));
    for (let i = 0; i < 90; i++) {
      const x = (r() - 0.5) * 1.1, z = (r() - 0.5) * 2, g = r() * 6.28;
      t.hoja(new Vector3(x, 0.08, z), new Vector3(x + Math.sin(g) * 0.3, 0.12 + r() * 0.13, z + Math.cos(g) * 0.3), 0.07, de(r() > 0.5 ? '#c2b565' : '#9aa24c', 0.8 + r() * 0.35));
    }
    t.pieza(bola(), M(0, 0.16, -0.75, [0.4, 0.12, 0.2]), de('#c9bd72'));
  } else if (tipo === 'cesto') {
    // Panza de fibra trenzada en anillos, con las ramas del armazón asomando y una tapa.
    const anillo = [0.34, 0.41, 0.46, 0.47, 0.44, 0.38];
    for (let i = 0; i < 5; i++) t.pieza(new CylinderGeometry(anillo[i + 1], anillo[i], 0.135, 14), M(0, 0.07 + i * 0.13, 0), de(i % 2 ? '#a8894a' : '#c2a55c', 0.95 + r() * 0.1));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      t.pieza(new CylinderGeometry(0.018, 0.024, 0.66, 5), M(Math.sin(a) * 0.45, 0.35, Math.cos(a) * 0.45), de('#6a4c33', 0.8 + r() * 0.4));
    }
    t.pieza(new CylinderGeometry(0.1, 0.41, 0.09, 14), M(0, 0.72, 0), de('#b5964f'));
    t.pieza(bola(), M(0, 0.79, 0, [0.07, 0.05, 0.07]), de('#6a4c33'));
  } else if (tipo === 'hoyo') {
    // Tierra removida alrededor, forro de hierba que asoma y una tapa de piedras.
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 6.283;
      t.pieza(bola(), M(Math.sin(a) * 0.68, 0.02, Math.cos(a) * 0.68, [0.2 + r() * 0.06, 0.09 + r() * 0.05, 0.17], 0, a), de('#7a5a3c', 0.8 + r() * 0.35));
    }
    t.pieza(new CylinderGeometry(0.6, 0.62, 0.03, 14), M(0, 0.03, 0), de('#33251a'));
    for (let i = 0; i < 34; i++) {
      const a = r() * 6.283;
      t.hoja(new Vector3(Math.sin(a) * 0.46, 0.04, Math.cos(a) * 0.46), new Vector3(Math.sin(a + 0.2) * 0.68, 0.13 + r() * 0.07, Math.cos(a + 0.2) * 0.68), 0.06, de('#b8ab5e', 0.8 + r() * 0.35));
    }
    for (const [x, z, s, g] of [[0.2, 0.06, 0.34, 0.3], [-0.2, 0.16, 0.31, 1.4], [-0.04, -0.24, 0.32, 2.3]]) t.pieza(bola(), M(x, 0.1, z, [s, 0.075, s * 0.8], 0.05, g), de('#94897a', 0.85 + r() * 0.25));
  } else {
    // Ramas en círculo que se juntan arriba, con la boca hacia +Z, y manojos de hierba por fuera.
    const R = 1.65, H = 2.3;
    for (let i = 0; i < 22; i++) {
      const a = 0.62 + (i / 21) * (6.283 - 1.24);
      const inclina = Math.atan2(R * 0.82, H);
      t.pieza(new CylinderGeometry(0.025, 0.045, H * 1.08, 5), M(Math.sin(a) * R * 0.6, H * 0.49, Math.cos(a) * R * 0.6, [1, 1, 1], -inclina, a), de('#6a4c33', 0.75 + r() * 0.5));
    }
    for (let fila = 0; fila < 4; fila++) for (let i = 0; i < 26 - fila * 5; i++) {
      const n = 26 - fila * 5;
      const a = 0.68 + ((i + 0.5 * (fila % 2)) / n) * (6.283 - 1.3);
      const y0 = 0.05 + fila * 0.52, y1 = y0 + 0.75;
      const q = (y: number) => R * (1 - (0.82 * y) / H) + 0.07;
      const f = (y: number, s = 0) => new Vector3(Math.sin(a + s) * q(y), y, Math.cos(a + s) * q(y));
      const c = de(['#b5a55a', '#a19449', '#c4b46a'][Math.floor(r() * 3)], 0.8 + r() * 0.3);
      const w = 0.17;
      const v = [f(y0, -w), f(y0, w), f(y1, w * 1.2), f(y1, -w * 1.2)];
      t.tri(v[0], v[1], v[2], c); t.tri(v[0], v[2], v[3], c);
      t.tri(v[2], v[1], v[0], c); t.tri(v[3], v[2], v[0], c);
    }
    t.pieza(bola(), M(0, H * 0.98, 0, [0.26, 0.16, 0.26]), de('#a19449'));
    for (const s of [1, -1]) t.pieza(new CylinderGeometry(0.04, 0.055, 1.75, 5), M(s * 0.86, 0.82, 1.12, [1, 1, 1], -0.38, 0, s * 0.25), de('#5a3f2a'));
  }
  return t.terminar();
}

function estorba(q: Lugar, ojo: Vector3, x: number, z: number): boolean {
  const dx = x - ojo.x, dz = z - ojo.z;
  const k = Math.max(0, Math.min(1, ((q.x - ojo.x) * dx + (q.z - ojo.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ojo.x + dx * k - q.x, ojo.z + dz * k - q.z) < 1.75;
}

/** Hogueras, camas y chozas, con sus llamas, y una sola luz para el fuego más cercano. */
export class LugaresRender {
  readonly grupo = new Group();
  private formas = new Map<TipoLugar, BufferGeometry>();
  private mat = new MeshLambertMaterial({ vertexColors: true });
  private puestos = new Map<Lugar, { m: Mesh; llamas?: Mesh[] }>();
  private llama = new ConeGeometry(0.2, 0.7, 6).translate(0, 0.35, 0);
  private colores = ['#ff6a1f', '#ffa52e', '#ffe07a'].map((c) => new MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, fog: false }));
  // Siempre en escena: encender y apagar luces obligaría a recompilar los materiales.
  private luz = new PointLight('#ff9a4a', 0, 17, 1.5);
  private vuelan: Mesh[] = [];
  private obra: Mesh | null = null;

  constructor(private vitrina: Vitrina) {
    this.grupo.add(this.luz);
  }

  /** `ojo`: dónde está la cámara de quien se maneja; una choza que se ponga en medio no se dibuja. */
  actualizar(l: Lugares, x: number, z: number, t: number, oscuro: number, ojo: Vector3 | null = null): void {
    for (const [q, p] of this.puestos) if (!l.lista.includes(q)) {
      this.grupo.remove(p.m);
      this.puestos.delete(q);
    }
    let cerca: Lugar | null = null;
    let d0 = 70;
    for (const q of l.lista) {
      let p = this.puestos.get(q);
      if (!p) {
        let g = this.formas.get(q.tipo);
        if (!g) this.formas.set(q.tipo, (g = crearLugar(q.tipo)));
        const m = new Mesh(g, this.mat);
        m.position.set(q.x, q.y, q.z);
        m.rotation.y = q.giro;
        m.castShadow = m.receiveShadow = true;
        p = { m };
        if (q.tipo === 'hoguera') {
          p.llamas = this.colores.map((c) => new Mesh(this.llama, c));
          m.add(...p.llamas);
        }
        this.puestos.set(q, p);
        this.grupo.add(m);
      }
      const d = Math.hypot(q.x - x, q.z - z);
      p.m.visible = d < 600 && !(ojo && q.tipo === 'choza' && ojo.y < q.y + 3.4 && estorba(q, ojo, x, z));
      if (!p.llamas) continue;
      const k = l.llama(q);
      p.llamas.forEach((f, i) => {
        f.visible = k > 0;
        const v = t * (7 + i * 2.3) + i * 2 + q.x;
        const s = (1.35 - i * 0.33) * k;
        f.scale.set(s * (1 + Math.sin(v) * 0.13), s * (1.05 + Math.sin(v * 1.7) * 0.22), s * (1 + Math.cos(v * 1.3) * 0.13));
        f.rotation.set(Math.sin(v * 0.8) * 0.13, v * 0.3, Math.cos(v * 0.9) * 0.13);
        f.position.y = 0.06;
      });
      if (k > 0 && d < d0) { cerca = q; d0 = d; }
    }
    if (cerca) {
      this.luz.position.set(cerca.x + Math.sin(t * 9) * 0.05, cerca.y + 0.95, cerca.z);
      this.luz.intensity = l.llama(cerca) * (4 + 20 * oscuro) * (0.92 + Math.sin(t * 13) * 0.05 + Math.sin(t * 7.3) * 0.05);
    } else this.luz.intensity = 0;
  }

  /** Lo que se está montando crece del suelo según avanza el trabajo. */
  levantar(l: Lugar | null, avance: number): void {
    if (!l) { if (this.obra) this.obra.visible = false; return; }
    if (!this.obra) { this.obra = new Mesh(undefined, this.mat); this.obra.castShadow = true; this.grupo.add(this.obra); }
    let g = this.formas.get(l.tipo);
    if (!g) this.formas.set(l.tipo, (g = crearLugar(l.tipo)));
    this.obra.geometry = g;
    this.obra.visible = true;
    this.obra.position.set(l.x, l.y, l.z);
    this.obra.rotation.y = l.giro;
    const k = 0.72 + 0.28 * Math.min(1, avance * 1.6);
    this.obra.scale.set(k, 0.06 + 0.94 * avance, k);
  }

  volar(ps: Proyectil[]): void {
    while (this.vuelan.length < ps.length) {
      const m = new Mesh(undefined, this.mat);
      m.castShadow = true;
      this.vuelan.push(m);
      this.grupo.add(m);
    }
    this.vuelan.forEach((m, i) => {
      const p = ps[i];
      m.visible = !!p;
      if (!p) return;
      m.geometry = this.vitrina.de(p.o);
      m.position.set(p.x, p.y, p.z);
      m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(p.vx, p.vy, p.vz).normalize());
    });
  }

  liberar(): void {
    for (const g of this.formas.values()) g.dispose();
    this.llama.dispose();
    this.mat.dispose();
    for (const c of this.colores) c.dispose();
  }
}
