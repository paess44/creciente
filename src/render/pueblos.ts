import { Gente } from './gente';
import { Group, type PerspectiveCamera } from 'three';
import type { Epoca, PersonaDef } from '../sim/datos/tipos';
import { cuerpoSano } from '../sim/cuerpo';
import { inventarioVacio } from '../sim/datos/inventario';
import type { Lugar } from '../sim/lugares';
import type { MundoSolido } from '../sim/mundo/obstaculos';
import { CAPAS } from '../sim/mundo/plantas';
import { acercarAngulo } from '../sim/nucleo/mates';
import { estadoInicial, Personaje } from '../sim/personaje/personaje';
import { Persona } from '../sim/tribu/persona';
import { azarDe, inventarPersona, type Sociedad } from '../sim/tribu/sociedad';
import { Figura } from './figura';

/** Desde aquí se monta el campamento de otra tribu; más lejos se quita. */
const CERCA = 620;
const SE_VE = 170;
/** Figuras a la vez: las demás «están por el monte». */
const FIGURAS = 9;

interface Vecino { p: Persona; f: Figura; g: number; r: number; t: number; baila?: number }

/** Mezcla dos colores #rrggbb. */
const mezcla = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
/** La gente de cada tribu lleva algo de su color en la ropa: así se la reconoce. */
export function gentesDe(epoca: Epoca, id: string, n: number): PersonaDef[] {
  const p = epoca.vecinos.pueblos.find((q) => q.id === id)!, azar = azarDe(`gente de ${id}`);
  return Array.from({ length: n }, (_, i) => {
    const d = inventarPersona(epoca, `${id}-${i}`, '', i === 0 ? 50 : i % 4 === 3 ? 9 : 20 + Math.floor(azar() * 25), azar);
    d.aspecto = { ...d.aspecto, ropa: mezcla(d.aspecto.ropa, p.color, 0.42), ribete: p.color };
    return d;
  });
}

/** Los campamentos de las otras tribus y sus visitas a las fiestas. Solo existe el que se tiene cerca. */
export class Pueblos {
  readonly grupo = new Group();
  lugares: Lugar[] = [];
  private actual = '';
  private vecinos: Vecino[] = [];
  private visitas: Vecino[] = [];
  private firma = '';

  constructor(private epoca: Epoca, private sociedad: Sociedad, private solido: MundoSolido, private suelo: (x: number, z: number) => number, private limite: number) {}

  private crear(def: PersonaDef, x: number, z: number): Vecino {
    const p = new Persona(def, new Personaje(estadoInicial(x, this.suelo(x, z), z, 0), this.solido, this.limite), inventarioVacio(), cuerpoSano(), 0, []);
    const f = new Figura(def.aspecto);
    f.desfase = this.grupo.children.length * 1.7;
    this.grupo.add(f.raiz);
    return { p, f, g: 0, r: 0, t: 0 };
  }
  revestir(): void {
    for (const v of [...this.vecinos, ...this.visitas]) {
      const f = new Figura(v.p.def.aspecto);
      f.desfase = v.f.desfase;
      this.grupo.remove(v.f.raiz);
      v.f.malla.geometry.dispose();
      v.f.malla.skeleton.dispose();
      this.grupo.add(f.raiz);
      v.f = f;
    }
  }
  private quitar(l: Vecino[]): void {
    for (const { f } of l) {
      this.grupo.remove(f.raiz);
      f.malla.geometry.dispose();
      f.malla.skeleton.dispose();
    }
    l.length = 0;
  }

  private montar(id: string, c: { x: number; z: number }): void {
    const def = this.epoca.vecinos.pueblos.find((q) => q.id === id)!, azar = azarDe(id);
    const lugar = (tipo: Lugar['tipo'], x: number, z: number): Lugar => ({ tipo, x, y: this.suelo(x, z), z, giro: Math.atan2(c.x - x, c.z - z), hasta: 1e9 });
    this.lugares = [lugar('hoguera', c.x, c.z)];
    const chozas = Math.ceil(def.cuantos / 3.2);
    for (let k = 0, n = 0; k < 30 && n < chozas; k++) {
      const g = k * 1.1 + azar() * 0.3, r = 8.4 + Math.floor(k / 6) * 3 + azar();
      const p = { x: c.x + Math.sin(g) * r, z: c.z + Math.cos(g) * r }, q = { ...p };
      this.solido.separar(q, 1.7);
      if (Math.hypot(p.x - q.x, p.z - q.z) > 0.05 || Math.abs(this.suelo(p.x, p.z) - this.suelo(c.x, c.z)) > 3.5 || this.lugares.some((l) => Math.hypot(l.x - p.x, l.z - p.z) < 4)) continue;
      this.lugares.push(lugar('choza', p.x, p.z));
      n++;
    }
    for (const [i, g] of [0.4, 2.7].entries()) this.lugares.push(lugar(i ? 'hoyo' : 'cesto', c.x + Math.sin(g) * 5.2, c.z + Math.cos(g) * 5.2));
    this.vecinos = gentesDe(this.epoca, id, Math.min(FIGURAS, def.cuantos)).map((d, i, l) => {
      const g = (i / l.length) * 6.28, r = i % 3 === 1 ? 6 : 2.6;
      return { ...this.crear(d, c.x + Math.sin(g) * r, c.z + Math.cos(g) * r), g, r, t: azar() * 30 };
    });
  }

  actualizar(x: number, z: number, dt: number, reloj: number, lente: PerspectiveCamera): void {
    const cerca = this.epoca.vecinos.pueblos.map((p) => { const c = this.sociedad.sitio(p.id); return { id: p.id, c, d: Math.hypot(c.x - x, c.z - z) }; }).sort((a, b) => a.d - b.d)[0];
    if (this.actual && (cerca.id !== this.actual || cerca.d > CERCA * 1.25)) {
      this.quitar(this.vecinos);
      this.lugares = [];
      this.actual = '';
    }
    const L = CAPAS.alta.lado;
    if (!this.actual && cerca.d < CERCA && this.solido.tiene(Math.floor(cerca.c.x / L), Math.floor(cerca.c.z / L))) {
      this.actual = cerca.id;
      this.montar(cerca.id, cerca.c);
    }
    const c = this.actual ? cerca.c : null;
    for (const v of this.vecinos) {
      if ((v.t -= dt) < 0 && c) {
        // De vez en cuando alguien se levanta y cambia de sitio.
        v.t = 12 + ((v.g * 97) % 26);
        v.g += 1.1 + ((v.r * 13) % 1.4);
        v.r = v.r > 4 ? 2.6 : v.g % 2 > 1 ? 6.4 : 3;
      }
      if (c) this.mover(v, c.x + Math.sin(v.g) * v.r, c.z + Math.cos(v.g) * v.r, c, dt, lente, 1.25);
    }
    const firma = this.sociedad.visitas.join();
    const casa = this.sociedad.casa;
    if (firma !== this.firma) {
      this.firma = firma;
      this.quitar(this.visitas);
      const n = this.sociedad.visitas.length > 2 ? 3 : 4;
      this.visitas = this.sociedad.visitas.flatMap((id) => gentesDe(this.epoca, id, n)).map((d, i, l) => ({ ...this.crear(d, casa.x + Math.sin(i) * 26, casa.z + Math.cos(i) * 26), baila: (i / l.length) * 6.28 }));
    }
    for (const v of this.visitas) {
      const g = v.baila! + reloj * 480 * 0.8;
      this.mover(v, casa.x + Math.sin(g) * 5.7, casa.z + Math.cos(g) * 5.7, casa, dt, lente, 4);
      v.p.e.y += Math.max(0, Math.sin(reloj * 9000 + v.baila! * 9)) ** 2 * 0.2;
      this.pintar(v, dt, lente);
    }
  }

  private mover(v: Vecino, x: number, z: number, c: { x: number; z: number }, dt: number, lente: PerspectiveCamera, vel: number): void {
    const { e } = v.p, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz), va = dt > 0 ? Math.min(d / dt, vel) : 0;
    const anda = d > 0.08;
    e.vx = anda ? (dx / d) * va : 0;
    e.vz = anda ? (dz / d) * va : 0;
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    e.y = this.suelo(e.x, e.z);
    e.modo = !anda && v.r < 4 && v.baila === undefined ? 'descansar' : 'suelo';
    if (dt > 0) e.rumbo = acercarAngulo(e.rumbo, anda ? Math.atan2(dx, dz) : Math.atan2(c.x - e.x, c.z - e.z), 5, dt);
    if (!anda && v.r > 4) v.p.gesto ??= { tipo: 'fabricar', t: 0, dura: 3, labor: 'atar' };
    else v.p.gesto = null;
    if (v.p.gesto) v.p.gesto.t = (v.p.gesto.t + dt / v.p.gesto.dura) % 1;
    if (v.baila === undefined) this.pintar(v, dt, lente);
  }
  private pintar(v: Vecino, dt: number, lente: PerspectiveCamera): void {
    const { e } = v.p;
    v.f.raiz.visible = lente.position.distanceTo(v.f.raiz.position.set(e.x, e.y, e.z)) < SE_VE;
    const lejos = lente.position.distanceTo(v.f.raiz.position);
    v.f.aumento = Gente.aumento(lejos);
    if (v.f.contorno) v.f.contorno.visible = lejos < 30;
    if (v.f.raiz.visible) v.f.actualizar(v.p.mov, e.x, e.y, e.z, e.rumbo, dt, v.p.gesto);
  }

  liberar(): void {
    this.quitar(this.vecinos);
    this.quitar(this.visitas);
  }
}
