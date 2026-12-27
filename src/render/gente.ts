import { Frustum, Group, Matrix4, Mesh, MeshBasicMaterial, RingGeometry, Sphere, Vector3, type PerspectiveCamera } from 'three';
import { limitar, mezclar, normalizarAngulo } from '../sim/nucleo/mates';
import type { Persona } from '../sim/tribu/persona';
import { Figura } from './figura';
import type { Vitrina } from './objetos';

/** A partir de aquí una persona mide un par de píxeles y basta con su icono. */
const LEJOS = 170;

/** Dibuja a toda la tribu y señala en el suelo a quien está elegido y adónde va. */
export class Gente {
  readonly grupo = new Group();
  private figuras = new Map<Persona, { f: Figura; lleva: string }>();
  private aros: Mesh[] = [];
  private metas: Mesh[] = [];
  private cosas: Mesh[] = [];
  private frustum = new Frustum();
  private m = new Matrix4();
  private bola = new Sphere(new Vector3(), 1.6);
  private aro = new RingGeometry(0.44, 0.54, 28).rotateX(-Math.PI / 2);
  // Se ven a través de la hierba y del terreno: son información, no parte del mundo.
  private blanco = new MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, fog: false });
  private rojo = new MeshBasicMaterial({ color: '#ff9a4a', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, fog: false });

  private oro = new MeshBasicMaterial({ color: '#ffc65a', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, fog: false });

  constructor(private personas: Persona[], private vitrina: Vitrina) {
    this.repasar();
  }
  revestir(): void { this.repasar(true); }
  /** Quien llega tiene su figura y a quien se va se le quita. */
  private repasar(todas = false): void {
    for (const [p, { f }] of this.figuras) if (todas || !this.personas.includes(p)) {
      this.grupo.remove(f.raiz);
      f.malla.geometry.dispose();
      f.malla.skeleton.dispose();
      this.figuras.delete(p);
    }
    for (const p of this.personas) if (!this.figuras.has(p)) {
      const f = new Figura(p.def.aspecto);
      f.desfase = this.figuras.size * 1.37;
      this.figuras.set(p, { f, lleva: '-' });
      this.grupo.add(f.raiz);
    }
  }

  de(p: Persona): Figura {
    if (!this.figuras.has(p)) this.repasar();
    return this.figuras.get(p)!.f;
  }

  /** De cerca, su tamaño; a la distancia normal de juego, un tercio más. */
  static aumento(d: number): number { return 1 + 0.36 * limitar((d - 9) / 11, 0, 1); }

  /** Dónde está ahora mismo, entre un paso de la simulación y el siguiente. */
  static sitio(p: Persona, t: number): { x: number; y: number; z: number; rumbo: number } {
    const a = p.previa, b = p.e;
    return { x: mezclar(a.x, b.x, t), y: mezclar(a.y, b.y, t), z: mezclar(a.z, b.z, t), rumbo: a.rumbo + normalizarAngulo(b.rumbo - a.rumbo) * t };
  }

  actualizar(dentro: Persona | null, t: number, lente: PerspectiveCamera, dt: number): void {
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(lente.projectionMatrix, lente.matrixWorldInverse));
    if (this.figuras.size !== this.personas.length || !this.figuras.has(this.personas[this.personas.length - 1])) this.repasar();
    for (const [p, q] of this.figuras) {
      if (p === dentro) { q.lleva = '-'; q.f.tumbada = false; q.f.aumento = 1; continue; }
      const s = Gente.sitio(p, t);
      const { f } = q;
      this.bola.center.set(s.x, s.y + 0.8, s.z);
      f.raiz.visible = this.bola.center.distanceTo(lente.position) < LEJOS && this.frustum.intersectsSphere(this.bola);
      if (!f.raiz.visible) continue;
      // Lo que lleva a cuestas se ve; si va de vacío, lo que tuviera en la mano.
      const o = p.brazos[0];
      const lleva = o ? `${o.def}${o.piezas[0].material}` : p.mano ? `mano ${p.mano.def}${p.mano.piezas[0].material}` : '';
      if (lleva !== q.lleva) {
        q.lleva = lleva;
        f.sostener(o ? this.vitrina.de(o) : null);
        const m = o ? null : p.mano;
        f.empunar(m && this.vitrina.de(m), m?.def === 'lanza' || m?.def === 'sedal');
      }
      const lejos = this.bola.center.distanceTo(lente.position);
      // Quien es pequeño va creciendo con los años.
      f.aumento = (Gente.aumento(lejos) * p.talla) / p.def.aspecto.talla;
      if (f.contorno) f.contorno.visible = lejos < 30;
      f.vestir(!!p.inv.puesto);
      f.tumbada = p.dormida;
      f.actualizar(p.mov, s.x, s.y, s.z, s.rumbo, dt, p.gesto);
    }
  }

  private poner(lista: Mesh[], i: number, mat: MeshBasicMaterial, x: number, y: number, z: number, s: number): void {
    let m = lista[i];
    if (!m) {
      lista[i] = m = new Mesh(this.aro, mat);
      m.renderOrder = 6;
      this.grupo.add(m);
    }
    m.visible = true;
    m.position.set(x, y + 0.06, z);
    m.scale.setScalar(s);
  }
  marcar(elegidas: Persona[], t: number, reloj: number, dist: number, suelo: (x: number, z: number) => number, cosa: { x: number; z: number; r: number } | null = null): void {
    for (const m of [...this.aros, ...this.metas, ...this.cosas]) m.visible = false;
    // De lejos los aros crecen para que se sigan viendo.
    const k = Math.max(1, dist / 32);
    let n = 0;
    // Lo que se ha tocado, con un aro de su tamaño que late.
    if (cosa) this.poner(this.cosas, 0, this.oro, cosa.x, suelo(cosa.x, cosa.z), cosa.z, Math.max(cosa.r * 2, k * 1.1) * (1 + Math.sin(reloj * 4) * 0.04));
    elegidas.forEach((p, i) => {
      const s = Gente.sitio(p, t);
      this.poner(this.aros, i, this.blanco, s.x, s.y, s.z, k * p.talla);
      const q = p.tarea;
      if (q?.pedida && q.fase !== 'hace') this.poner(this.metas, n++, this.rojo, q.x, suelo(q.x, q.z), q.z, k * (0.75 + Math.sin(reloj * 5) * 0.12));
    });
  }

  liberar(): void {
    this.aro.dispose();
    this.blanco.dispose();
    this.rojo.dispose();
    this.oro.dispose();
    for (const { f } of this.figuras.values()) {
      f.malla.geometry.dispose();
      f.malla.skeleton.dispose();
    }
  }
}
