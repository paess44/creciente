import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Group, IcosahedronGeometry, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, Quaternion, TorusGeometry, Vector3,
} from 'three';
import type { ElementoMundo, Objeto } from '../sim/datos/tipos';
import type { Suelto } from '../sim/faena';
import type { Blanco } from '../sim/mundo/recursos';
import { claveDe, type Catalogo } from '../sim/objetos/mochila';
import { Taller, crearModelo } from './modelos';

const M = (x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], rx = 0, ry = 0, rz = 0) =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(...s));

/** Modelo de un objeto según su forma y sus materiales. El mango corre a lo largo de +Y y se empuña por el origen. */
export function crearObjeto(o: Objeto, cat: Catalogo): BufferGeometry {
  const t = new Taller();
  const col = (rol: string) => {
    const p = o.piezas.find((x) => x.rol === rol) ?? o.piezas[0];
    return new Color(cat.materiales.get(p.material)!.color);
  };
  const de = (c: Color, k = 1) => { const d = c.clone().multiplyScalar(k); return () => d; };
  const bola = () => new IcosahedronGeometry(1, 0);
  const cab = col('cabeza'), mango = col('mango'), ata = col('atadura'), cuerpo = col('cuerpo');
  switch (cat.objetos.get(o.def)!.forma) {
    case 'piedra':
      t.pieza(bola(), M(0, 0.02, 0, [0.115, 0.09, 0.1], 0.3, 0.5), de(cuerpo));
      break;
    case 'rama':
      t.pieza(new CylinderGeometry(0.02, 0.032, 0.85, 5), M(0, 0.25, 0, [1, 1, 1], 0, 0, 0.06), de(cuerpo));
      t.pieza(new CylinderGeometry(0.01, 0.016, 0.24, 4), M(0.06, 0.42, 0, [1, 1, 1], 0, 0, -0.8), de(cuerpo));
      break;
    case 'tronco':
      t.pieza(new CylinderGeometry(0.1, 0.11, 0.55, 7), M(0, 0.1, 0), de(cuerpo));
      for (const y of [0.378, -0.178]) t.pieza(new CylinderGeometry(0.085, 0.085, 0.01, 7), M(0, y, 0), de(cuerpo.clone().lerp(new Color('#e8cf9c'), 0.6)));
      break;
    case 'haz':
      for (let i = 0; i < 5; i++) t.pieza(new CylinderGeometry(0.006, 0.014, 0.5, 3), M((i - 2) * 0.018, 0.1, ((i * 7) % 3) * 0.014 - 0.014, [1, 1, 1], 0, 0, (2 - i) * 0.11), de(cuerpo, 0.85 + i * 0.07));
      t.pieza(new TorusGeometry(0.036, 0.012, 3, 6), M(0, 0.03, 0, [1, 1, 1], Math.PI / 2), de(cuerpo, 0.7));
      break;
    case 'fruto':
      for (const [x, y, z] of [[0, 0, 0], [0.05, 0.005, 0.03], [0.02, 0.045, 0.045], [-0.01, 0.02, 0.06]]) t.pieza(bola(), M(x, y, z, [0.034, 0.04, 0.034]), de(cuerpo));
      break;
    case 'concha':
      for (const [x, z, g] of [[0, 0, 0.3], [0.05, 0.03, 1.4], [-0.02, 0.055, 2.6]]) t.pieza(new ConeGeometry(0.03, 0.075, 7), M(x, 0.02, z, [1, 1, 0.55], 1.2, g), de(cuerpo, 0.92 + g * 0.05));
      break;
    case 'lasca':
      t.pieza(bola(), M(0, 0.05, 0, [0.045, 0.1, 0.014], 0, 0, 0.2), de(cuerpo));
      break;
    case 'cordel':
      t.pieza(new TorusGeometry(0.07, 0.018, 4, 9), M(0, 0.02, 0), de(cuerpo));
      t.pieza(new TorusGeometry(0.055, 0.016, 4, 8), M(0, 0.02, 0.02, [1, 1, 1], 0.3), de(cuerpo, 0.85));
      break;
    case 'cuchillo':
      t.pieza(new CylinderGeometry(0.02, 0.026, 0.2, 6), M(0, 0, 0), de(mango));
      t.pieza(new CylinderGeometry(0.029, 0.029, 0.05, 6), M(0, 0.1, 0), de(ata));
      t.pieza(bola(), M(0, 0.2, 0.008, [0.014, 0.125, 0.04]), de(cab));
      break;
    case 'hacha':
      t.pieza(new CylinderGeometry(0.023, 0.03, 0.66, 6), M(0, 0.17, 0), de(mango));
      t.pieza(new BoxGeometry(0.085, 0.1, 0.075), M(0, 0.42, 0), de(ata));
      t.pieza(bola(), M(0, 0.43, 0.09, [0.05, 0.1, 0.16], 0.12), de(cab));
      break;
    case 'lanza':
      t.pieza(new CylinderGeometry(0.018, 0.022, 1.7, 6), M(0, 0.15, 0), de(mango));
      t.pieza(new CylinderGeometry(0.028, 0.028, 0.1, 6), M(0, 0.98, 0), de(ata));
      t.pieza(bola(), M(0, 1.1, 0, [0.045, 0.14, 0.014]), de(cab));
      break;
    case 'carne':
    case 'asado':
      t.pieza(new IcosahedronGeometry(1, 1), M(0, 0.05, 0, [0.085, 0.1, 0.06]), de(cuerpo));
      t.pieza(new CylinderGeometry(0.014, 0.014, 0.17, 5), M(0, -0.07, 0), de(new Color('#f1e6cf')));
      t.pieza(bola(), M(0, -0.155, 0, [0.028, 0.022, 0.022]), de(new Color('#f1e6cf')));
      break;
    case 'piel':
      t.pieza(new CylinderGeometry(0.075, 0.075, 0.42, 8), M(0, 0.02, 0, [1, 1, 1], 0, 0, Math.PI / 2), de(cuerpo));
      for (const x of [-0.1, 0.1]) t.pieza(new CylinderGeometry(0.081, 0.081, 0.025, 8), M(x, 0.02, 0, [1, 1, 1], 0, 0, Math.PI / 2), de(cuerpo, 0.55));
      break;
    case 'hueso':
      t.pieza(new CylinderGeometry(0.018, 0.018, 0.26, 6), M(0, 0.05, 0), de(cuerpo));
      for (const y of [-0.08, 0.18]) for (const x of [-0.02, 0.02]) t.pieza(bola(), M(x, y, 0, [0.028, 0.028, 0.026]), de(cuerpo));
      break;
    case 'cuerno':
      t.pieza(new CylinderGeometry(0.028, 0.04, 0.16, 6), M(0, 0, 0), de(cuerpo));
      t.pieza(new ConeGeometry(0.028, 0.2, 6), M(0, 0.17, 0.025, [1, 1, 1], 0.28), de(cuerpo, 0.8));
      break;
    case 'punzon':
      t.pieza(new ConeGeometry(0.02, 0.26, 6), M(0, 0.1, 0), de(cuerpo));
      break;
    case 'taladro':
      t.pieza(new BoxGeometry(0.07, 0.03, 0.34), M(0, 0, 0), de(cuerpo));
      t.pieza(new CylinderGeometry(0.014, 0.014, 0.46, 6), M(0, 0.23, 0), de(cuerpo, 1.25));
      break;
    case 'monton':
      t.pieza(new ConeGeometry(0.11, 0.09, 8), M(0, 0.04, 0), de(cuerpo));
      break;
    case 'torta':
      t.pieza(new CylinderGeometry(0.1, 0.11, 0.035, 9), M(0, 0.01, 0), de(cuerpo));
      t.pieza(new CylinderGeometry(0.05, 0.05, 0.004, 7), M(0.02, 0.03, 0), de(cuerpo, 0.6));
      break;
    case 'zurron':
    case 'odre':
      t.pieza(new IcosahedronGeometry(1, 1), M(0, -0.08, 0.03, [0.13, 0.15, 0.08]), de(cuerpo));
      t.pieza(new CylinderGeometry(0.03, 0.045, 0.07, 6), M(0, 0.07, 0.03), de(ata));
      break;
    case 'capa':
      t.pieza(new CylinderGeometry(0.1, 0.24, 0.42, 8), M(0, -0.12, 0.05, [1, 1, 0.5]), de(cuerpo));
      break;
    case 'pez': {
      const c = cuerpo;
      t.pieza(new IcosahedronGeometry(1, 1), M(0, 0.06, 0, [0.03, 0.17, 0.06]), (y) => (y > 0.16 ? c.clone().multiplyScalar(0.8) : c));
      t.pieza(new ConeGeometry(0.06, 0.09, 4), M(0, -0.13, 0, [0.3, 1, 1]), de(cuerpo, 0.65));
      t.pieza(bola(), M(0.024, 0.16, 0.02, [0.009, 0.011, 0.011]), de(new Color('#201812')));
      t.pieza(bola(), M(-0.024, 0.16, 0.02, [0.009, 0.011, 0.011]), de(new Color('#201812')));
      break;
    }
    case 'anzuelo':
      t.pieza(new TorusGeometry(0.03, 0.008, 4, 8, Math.PI), M(0, 0, 0, [1, 1, 1], 0, 0, Math.PI), de(cuerpo));
      t.pieza(new CylinderGeometry(0.008, 0.008, 0.06, 4), M(-0.03, 0.03, 0), de(cuerpo));
      break;
    case 'sedal':
      t.pieza(new TorusGeometry(0.075, 0.016, 4, 9), M(0, 0.02, 0), de(ata));
      t.pieza(new TorusGeometry(0.06, 0.014, 4, 8), M(0, 0.02, 0.02, [1, 1, 1], 0.3), de(ata, 0.85));
      t.pieza(bola(), M(0.02, -0.1, 0.03, [0.035, 0.045, 0.03]), de(cuerpo));
      t.pieza(new TorusGeometry(0.022, 0.006, 4, 7, Math.PI), M(0.03, -0.17, 0.03, [1, 1, 1], 0, 0, Math.PI), de(cab));
      break;
    case 'cesta':
      t.pieza(new CylinderGeometry(0.2, 0.14, 0.2, 9, 1), M(0, -0.12, 0.05), de(cuerpo));
      t.pieza(new CylinderGeometry(0.175, 0.175, 0.01, 9), M(0, -0.018, 0.05), de(cuerpo, 0.4));
      t.pieza(new TorusGeometry(0.2, 0.018, 4, 10), M(0, -0.02, 0.05, [1, 1, 1], Math.PI / 2), de(cuerpo, 0.8));
      t.pieza(new TorusGeometry(0.17, 0.014, 4, 8, Math.PI), M(0, -0.02, 0.05), de(cuerpo, 0.75));
      break;
  }
  return t.terminar();
}

/** Guarda una geometría por tipo de objeto. */
export class Vitrina {
  private hechos = new Map<string, BufferGeometry>();
  constructor(private cat: Catalogo) {}
  de(o: Objeto): BufferGeometry {
    const k = claveDe(o);
    let g = this.hechos.get(k);
    if (!g) this.hechos.set(k, (g = crearObjeto(o, this.cat)));
    return g;
  }
  liberar(): void {
    for (const g of this.hechos.values()) g.dispose();
  }
}

/** Todo lo que hay soltado por el suelo, fundido en una sola malla. */
export class SueltosRender {
  readonly malla = new Mesh(new BufferGeometry(), new MeshLambertMaterial({ vertexColors: true }));
  private n = -1;
  private ultimo: Suelto | undefined;
  constructor(private vitrina: Vitrina) {
    this.malla.frustumCulled = false;
    this.malla.castShadow = true;
  }

  actualizar(s: Suelto[]): void {
    if (s.length === this.n && s.at(-1) === this.ultimo) return;
    this.n = s.length;
    this.ultimo = s.at(-1);
    const partes = s.map((q) => {
      const g = this.vitrina.de(q.o);
      const largo = new Vector3();
      g.computeBoundingBox();
      g.boundingBox!.getSize(largo);
      // Lo alargado se tumba; el resto se apoya.
      const tumba = largo.y > 0.3;
      const alza = tumba ? Math.min(largo.x, largo.z) / 2 : -g.boundingBox!.min.y;
      return { g, m: M(q.x, q.y + alza, q.z, [1.15, 1.15, 1.15], tumba ? Math.PI / 2 : 0, q.giro) };
    });
    const total = partes.reduce((k, p) => k + p.g.getAttribute('position').count, 0);
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    let o = 0;
    for (const { g, m } of partes) {
      const c = g.clone().applyMatrix4(m);
      pos.set(c.getAttribute('position').array, o);
      nor.set(c.getAttribute('normal').array, o);
      col.set(c.getAttribute('color').array, o);
      o += c.getAttribute('position').array.length;
      c.dispose();
    }
    this.malla.geometry.dispose();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('color', new BufferAttribute(col, 3));
    this.malla.geometry = g;
    this.malla.visible = total > 0;
  }
}

const ASTILLAS = 48;
/** Astillas al golpear, árboles que caen y la señal de lo que se tiene a mano. */
export class Efectos {
  readonly grupo = new Group();
  private senal = new Mesh(new ConeGeometry(0.13, 0.2, 4), new MeshBasicMaterial({ color: '#ffe2a0' }));
  private astillas: { m: Mesh; v: Vector3; t: number }[] = [];
  private caidas: { m: Mesh; eje: Vector3; q0: Quaternion; t: number; escala: number }[] = [];
  private sig = 0;
  /** Sacudida de la cámara, de 0 a 1. */
  sacude = 0;

  constructor() {
    const g = new IcosahedronGeometry(1, 0);
    for (let i = 0; i < ASTILLAS; i++) {
      const m = new Mesh(g, new MeshLambertMaterial());
      m.visible = false;
      this.astillas.push({ m, v: new Vector3(), t: 0 });
      this.grupo.add(m);
    }
    this.senal.rotation.x = Math.PI;
    this.senal.visible = false;
    this.grupo.add(this.senal);
  }

  golpe(x: number, y: number, z: number, color: string, n = 7, sacude = 0.35): void {
    this.sacude = Math.max(this.sacude, sacude);
    for (let i = 0; i < n; i++) {
      const a = this.astillas[this.sig++ % ASTILLAS];
      a.t = 0.7;
      a.m.visible = true;
      a.m.position.set(x, y, z);
      a.m.scale.setScalar(0.022 + Math.random() * 0.035);
      a.m.scale.x *= 1.8;
      (a.m.material as MeshLambertMaterial).color.set(color).multiplyScalar(0.8 + Math.random() * 0.5);
      a.v.set((Math.random() - 0.5) * 3.2, 1.4 + Math.random() * 2.4, (Math.random() - 0.5) * 3.2);
    }
  }

  caer(b: Blanco, def: ElementoMundo, rumbo: number): void {
    const m = new Mesh(crearModelo(def, 0), new MeshLambertMaterial({ vertexColors: true }));
    m.position.set(b.x, b.y, b.z);
    m.scale.setScalar(b.escala);
    m.castShadow = true;
    const q0 = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), b.giro);
    m.quaternion.copy(q0);
    this.grupo.add(m);
    this.caidas.push({ m, eje: new Vector3(Math.cos(rumbo), 0, -Math.sin(rumbo)), q0, t: 0, escala: b.escala });
  }

  senalar(p: { x: number; y: number; z: number } | null, reloj: number): void {
    this.senal.visible = !!p;
    if (!p) return;
    this.senal.position.set(p.x, p.y + Math.sin(reloj * 4) * 0.06, p.z);
    this.senal.rotation.y = reloj * 1.8;
  }

  actualizar(dt: number): void {
    this.sacude = Math.max(0, this.sacude - dt * 3.5);
    for (const a of this.astillas) {
      if (a.t <= 0) continue;
      a.t -= dt;
      a.v.y -= 11 * dt;
      a.m.position.addScaledVector(a.v, dt);
      a.m.rotation.x += dt * 9;
      a.m.rotation.z += dt * 7;
      if (a.t <= 0) a.m.visible = false;
    }
    for (const c of [...this.caidas]) {
      c.t += dt;
      const k = Math.min(1, c.t / 1.15);
      // Arranca despacio, golpea y rebota un poco.
      let ang = k * k * k * 1.5;
      if (k === 1) ang -= Math.abs(Math.sin((c.t - 1.15) * 9)) * 0.09 * Math.max(0, 1 - (c.t - 1.15) * 2);
      if (k === 1 && c.t - dt < 1.15) this.sacude = 0.8;
      c.m.quaternion.setFromAxisAngle(c.eje, ang).multiply(c.q0);
      const fin = c.t - 1.9;
      if (fin > 0) c.m.scale.setScalar(c.escala * Math.max(0.001, 1 - fin * 2.2));
      if (fin > 0.45) {
        this.grupo.remove(c.m);
        c.m.geometry.dispose();
        (c.m.material as MeshLambertMaterial).dispose();
        this.caidas.splice(this.caidas.indexOf(c), 1);
      }
    }
  }

  liberar(): void {
    for (const a of this.astillas) (a.m.material as MeshLambertMaterial).dispose();
    this.astillas[0].m.geometry.dispose();
    this.senal.geometry.dispose();
  }
}
