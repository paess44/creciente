import {
  BackSide, Bone, BufferGeometry, DoubleSide, LatheGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Skeleton, SkinnedMesh, Vector2, Vector3,
} from 'three';
import type { Aspecto } from '../sim/datos/tipos';
import { COMPAS, type Gesto } from '../sim/faena';
import type { Personaje } from '../sim/personaje/personaje';
import { acercar, limitar, mezclar } from '../sim/nucleo/mates';
import { ESTILOS, NOMBRES, vestir, type Estilo, type Hueso, type NombreEstilo } from './vestuario';

/** Estilo de toda la gente. Con `?estilo=` se puede mirar otro. */
let estilo: Estilo = ESTILOS.redondos;
export function usarEstilo(n: string | null): void { if (n && n in ESTILOS) estilo = ESTILOS[n as NombreEstilo]; }
/** Todas las personas comparten material de contorno. */
const CONTORNO = new MeshBasicMaterial({ color: '#2a1812', side: BackSide });
CONTORNO.onBeforeCompile = (s) => {
  // Se hincha según la distancia, para que de lejos no se coma a la figura ni desaparezca.
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position;')
    .replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );
      vec3 fuera = normalize( transformedNormal );
      mvPosition.xy += fuera.xy * clamp( -mvPosition.z * 0.0011, 0.009, 0.03 );
      gl_Position = projectionMatrix * mvPosition;`);
};
/** Luz de borde: despega a la gente del suelo sin ponerle más luces a la escena. */
function conBorde(m: MeshLambertMaterial): MeshLambertMaterial {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float borde = pow( 1.0 - saturate( dot( normalize( vViewPosition ), normal ) ), 2.5 ) * saturate( normal.y * 0.7 + 0.45 );
      outgoingLight += outgoingLight * borde * 1.25;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'persona';
  return m;
}

const PIVOTE = 0.5;
/** Lo que mide el molde de siempre. Los estilos de piernas largas quedan algo más altos, no el doble. */
const ALTO = 1.38;


/** Persona de dibujos animados en una sola malla, movida por código según lo que hace. */
export class Figura {
  readonly raiz = new Object3D();
  readonly malla: SkinnedMesh;
  private h = {} as Record<Hueso, Bone>;
  private fase = 0;
  private agache = 0;
  private aterriza = 0;
  private velocidad = 0;
  private cuerpo = new Object3D();
  private util = new Mesh(new BufferGeometry(), new MeshLambertMaterial({ vertexColors: true }));
  private hueco = new Object3D();
  private otra = new Mesh(new BufferGeometry(), new MeshLambertMaterial({ vertexColors: true }));
  private llevaAlgo = false;
  private capa: Mesh;
  private reposo: number;
  private tamano: number;
  private patas: number;
  contorno: SkinnedMesh | null = null;
  private dolor = 0;
  private bote = 0;
  private boteV = 0;
  private altAntes = 0;
  private tripa = 0;
  private tripaV = 0;
  /** Ángulos actuales, que persiguen a los de la pose. */
  private a: number[] = new Array(NOMBRES.length * 2 + 3).fill(0);
  /** Para que doce personas no respiren ni parpadeen a la vez. */
  desfase = 0;
  /** Desde lejos la gente se dibuja algo mayor, para que se la distinga. */
  aumento = 1;
  /** Tumbada, durmiendo. */
  tumbada = false;

  constructor(readonly aspecto: Aspecto) {
    const { g, huesos: HUESOS, alto } = vestir(aspecto, estilo);
    this.reposo = HUESOS.panza[2] - HUESOS.torso[2];
    this.patas = HUESOS.cadera[2] / 0.44;
    for (const n of NOMBRES) {
      const [padre, x, y, z] = HUESOS[n];
      const b = new Bone();
      const q = padre ? HUESOS[padre] : [null, 0, 0, 0] as const;
      b.position.set(x - q[1], y - q[2], z - q[3]);
      this.h[n] = b;
      if (padre) this.h[padre].add(b);
    }
    this.malla = new SkinnedMesh(g, conBorde(new MeshLambertMaterial({ vertexColors: true })));
    this.malla.add(this.h.cadera);
    const esqueleto = new Skeleton(NOMBRES.map((n) => this.h[n]));
    this.malla.bind(esqueleto);
    if (estilo.contorno) {
      const c = new SkinnedMesh(g, CONTORNO);
      c.bind(esqueleto, this.malla.bindMatrix);
      c.frustumCulled = false;
      this.malla.add(c);
      this.contorno = c;
    }
    this.malla.frustumCulled = false;
    this.malla.castShadow = true;
    this.malla.receiveShadow = true;
    // Lo empuñado cuelga de la mano derecha: el mango va hacia delante y algo arriba.
    this.hueco.position.set(-0.015, -0.155, 0.03);
    this.util.castShadow = true;
    this.hueco.add(this.util);
    this.h.manoD.add(this.hueco);
    this.otra.position.set(0.01, -0.17, 0.07);
    this.otra.rotation.x = 1.3;
    this.otra.visible = false;
    this.h.manoI.add(this.otra);
    // Capa de piel: media campana abierta por delante, colgada de los hombros.
    const falda = new LatheGeometry([[0.36, 0.2], [0.345, 0.32], [0.3, 0.55], [0.245, 0.74], [0.13, 0.86]].map(([q, h]) => new Vector2(q, h)), 12, Math.PI * 0.32, Math.PI * 1.36);
    falda.translate(0, -HUESOS.torso[2], -0.02);
    this.capa = new Mesh(falda, new MeshLambertMaterial({ color: '#8a6238', side: DoubleSide, flatShading: true }));
    this.capa.castShadow = true;
    this.capa.visible = false;
    this.h.torso.add(this.capa);
    this.cuerpo.add(this.malla);
    this.raiz.add(this.cuerpo);
    this.tamano = aspecto.talla * (ALTO / alto) ** 0.62;
    this.raiz.scale.setScalar(this.tamano);
  }

  vestir(si: boolean): void {
    this.capa.visible = si;
  }

  /** Se encoge y se pone colorado un momento. */
  doler(): void {
    this.dolor = 1;
  }

  /** Pone en la mano la geometría de un objeto (o nada). */
  empunar(g: BufferGeometry | null, derecho = false): void {
    this.util.visible = this.llevaAlgo = !!g;
    if (g) this.util.geometry = g;
    this.hueco.rotation.x = derecho ? 0.1 : 1.05;
  }

  /** Lo que se trabaja con la otra mano. */
  sostener(g: BufferGeometry | null): void {
    this.otra.visible = !!g;
    if (g) this.otra.geometry = g;
  }
  posicionMano(v: Vector3): Vector3 {
    return this.hueco.getWorldPosition(v);
  }

  actualizar(p: Personaje, x: number, y: number, z: number, rumbo: number, dt: number, gesto: Gesto | null = null): void {
    const e = p.e;
    const v = Math.hypot(e.vx, e.vz);
    this.velocidad = acercar(this.velocidad, v, 12, dt);
    const vel = this.velocidad;
    this.agache = acercar(this.agache, e.agachado ? 1 : 0, 12, dt);
    if (p.impacto > 4) this.aterriza = Math.min(1, p.impacto / 14);
    p.impacto = 0;
    this.aterriza = acercar(this.aterriza, 0, 7, dt);

    // Pose objetivo: [flexión, apertura] por hueso, más [subida, inclinación, balanceo] del cuerpo.
    const f = new Array<number>(this.a.length).fill(0);
    const pon = (n: Hueso, rx: number, rz = 0) => {
      f[NOMBRES.indexOf(n) * 2] = rx;
      f[NOMBRES.indexOf(n) * 2 + 1] = rz;
    };
    const C = NOMBRES.length * 2;
    let ritmo = 14;
    // Muelle vertical: el cuerpo se aplasta y se estira como en los dibujos.
    let estira = -this.aterriza * 0.3;
    const T = performance.now() / 1000 + this.desfase;

    if (this.tumbada) {
      f[C] = -0.24;
      f[C + 1] = -1.5;
      pon('brazoI', -0.25, 0.25);
      pon('brazoD', -0.25, -0.25);
      pon('manoI', -0.9, -0.5);
      pon('manoD', -0.9, 0.5);
      pon('musloI', -0.25, 0.1);
      pon('pieI', 0.35);
      pon('cabeza', 0.12, 0.15);
      estira += Math.sin(T * 1.1) * 0.02;
      ritmo = 5;
    } else if (e.modo === 'suelo') {
      const corre = limitar((vel - 2.4) / 2.6, 0, 1);
      const anda = limitar(vel / 1.1, 0, 1);
      // Piernas cortas: pasos más seguidos.
      this.fase += (vel * dt * Math.PI * 2) / (0.85 + 0.3 * vel);
      const s = Math.sin(this.fase);
      const c = Math.cos(this.fase);
      const paso = anda * (0.55 + 0.5 * corre + 0.12 * limitar((vel - 5) / 3, 0, 1));
      const flexion = (q: number) => anda * (0.15 + Math.max(0, q) * (0.6 + 0.95 * corre));
      const g = this.agache;
      pon('musloI', -s * paso - 0.12 * corre - g * 1.05);
      pon('musloD', s * paso - 0.12 * corre - g * 1.05);
      pon('pieI', flexion(c) + g * 1.5);
      pon('pieD', flexion(-c) + g * 1.5);
      const brazo = paso * (0.9 + 0.25 * corre);
      pon('brazoI', s * brazo - g * 0.35, 0.1 + 0.28 * corre);
      pon('brazoD', -s * brazo - g * 0.35, -0.1 - 0.28 * corre);
      pon('manoI', -0.25 - 1.0 * corre * anda - g * 0.5);
      pon('manoD', -0.25 - 1.0 * corre * anda - g * 0.5);
      pon('torso', 0.06 * anda + 0.2 * corre + g * 0.5, s * 0.09 * anda);
      pon('cabeza', -0.04 - 0.14 * corre - g * 0.42, -s * 0.07 * anda);
      f[C] = Math.abs(c) * (0.035 + 0.075 * corre) * anda - g * 0.13 - this.aterriza * 0.1;
      f[C + 2] = s * (0.05 + 0.05 * this.aspecto.panza) * anda * (1 - corre * 0.4); // contoneo
      estira += (Math.abs(c) - 0.5) * 0.07 * anda;
      if (anda < 0.05) {
        const r = Math.sin(T * 2.1);
        estira += r * 0.012;
        f[NOMBRES.indexOf('brazoI') * 2 + 1] += r * 0.04;
        f[NOMBRES.indexOf('brazoD') * 2 + 1] -= r * 0.04;
        // Con las manos libres, de vez en cuando se rasca la barriga.
        const q = T % 11;
        if (q > 7 && q < 9.4 && g < 0.1 && this.aspecto.panza > 0.3) {
          pon('brazoI', -0.75, -0.3);
          pon('manoI', -0.75 + Math.sin(T * 17) * 0.16, -0.75);
          pon('cabeza', 0.12);
        }
        f[NOMBRES.indexOf('cabeza') * 2 + 1] += Math.sin(T * 0.7) * 0.05;
      }
      if (this.aterriza > 0.05) {
        for (const n of ['musloI', 'musloD'] as const) f[NOMBRES.indexOf(n) * 2] -= this.aterriza * 0.7;
        for (const n of ['pieI', 'pieD'] as const) f[NOMBRES.indexOf(n) * 2] += this.aterriza * 1.3;
      }
      ritmo = 22;
    } else if (e.modo === 'aire') {
      const sube = limitar(e.vy / 5, -1, 1);
      pon('musloI', -0.85 - 0.2 * sube, 0.15);
      pon('pieI', 0.95);
      pon('musloD', 0.2 - 0.3 * sube, -0.15);
      pon('pieD', 0.6);
      pon('brazoI', -0.6 - sube * 0.9, 1.0 - sube * 0.3);
      pon('brazoD', -0.4 - sube * 0.9, -1.0 + sube * 0.3);
      pon('manoI', -0.4);
      pon('manoD', -0.4);
      pon('torso', 0.1);
      pon('cabeza', -0.15 * sube);
      estira += 0.1 * Math.abs(sube);
    } else if (e.modo === 'trepar' || e.modo === 'resbalar') {
      this.fase += v * dt * 6.5;
      const s = Math.sin(this.fase);
      const ang = Math.atan(p.pendiente);
      pon('brazoI', -2.4 - s * 0.45, 0.35);
      pon('brazoD', -2.4 + s * 0.45, -0.35);
      pon('manoI', -0.45 + s * 0.35);
      pon('manoD', -0.45 - s * 0.35);
      pon('musloI', -0.95 + s * 0.5, 0.3);
      pon('musloD', -0.95 - s * 0.5, -0.3);
      pon('pieI', 1.25 - s * 0.4);
      pon('pieD', 1.25 + s * 0.4);
      pon('cabeza', -0.3, s * 0.08);
      f[C] = -0.06;
      f[C + 1] = Math.PI / 2 - ang - 0.12;
      f[C + 2] = s * 0.08;
      if (e.modo === 'resbalar') {
        pon('brazoI', -2.7, 0.8);
        pon('brazoD', -2.7, -0.8);
        pon('musloI', -0.3, 0.3);
        pon('musloD', -0.5, -0.3);
      }
    } else if (e.modo === 'nadar') {
      const k = limitar(vel / 1.2, 0, 1);
      this.fase += dt * (2.6 + vel * 2.1);
      const s = Math.sin(this.fase);
      f[C] = 0.4 + 0.2 * k + Math.sin(T * 2.1) * 0.035;
      f[C + 1] = 1.15 * k + 0.1;
      f[C + 2] = s * 0.18 * k;
      // Crol al avanzar; a flote, remar con las manos.
      const giro = (q: number) => (q % (Math.PI * 2)) - Math.PI;
      pon('brazoI', k > 0.4 ? -1.7 + giro(this.fase) * 0.5 : -0.9 + s * 0.35, 0.5 + (1 - k) * 0.5);
      pon('brazoD', k > 0.4 ? -1.7 + giro(this.fase + Math.PI) * 0.5 : -0.9 - s * 0.35, -0.5 - (1 - k) * 0.5);
      pon('manoI', -0.35);
      pon('manoD', -0.35);
      const pat = Math.sin(this.fase * 2.4) * 0.4;
      pon('musloI', pat - 0.25 * (1 - k));
      pon('musloD', -pat - 0.25 * (1 - k));
      pon('pieI', 0.3 + 0.4 * (1 - k));
      pon('pieD', 0.3 + 0.4 * (1 - k));
      pon('cabeza', -0.8 * k);
      ritmo = 9;
    } else {
      // Descansar: sentado, con las piernas estiradas.
      f[C] = -0.3;
      pon('musloI', -1.5, 0.28);
      pon('musloD', -1.45, -0.28);
      pon('pieI', 0.25);
      pon('pieD', 0.1);
      pon('torso', -0.08);
      pon('cabeza', 0.08, Math.sin(T * 0.8) * 0.08);
      pon('brazoI', 0.5, 0.35);
      pon('brazoD', 0.5, -0.35);
      estira += Math.sin(T * 1.6) * 0.015;
      ritmo = 7;
    }
    // Con algo en la mano, el brazo lo lleva por delante.
    if (this.llevaAlgo && (e.modo === 'suelo' || e.modo === 'aire') && !gesto) {
      f[NOMBRES.indexOf('brazoD') * 2] = f[NOMBRES.indexOf('brazoD') * 2] * 0.45 - 0.25;
      f[NOMBRES.indexOf('manoD') * 2] = -0.55;
    }
    if (gesto) {
      ritmo = 32;
      const t = gesto.t;
      if (gesto.tipo === 'golpe') {
        // Carga exagerada, latigazo y rebote.
        const carga = Math.min(1, t / 0.34);
        const baja = limitar((t - 0.36) / 0.16, 0, 1);
        const vuelve = limitar((t - 0.62) / 0.38, 0, 1);
        const q = mezclar(mezclar(-0.4, -2.95, 1 - (1 - carga) ** 3), -0.75, baja * baja);
        pon('brazoD', mezclar(q, -0.4, vuelve), -0.1);
        pon('manoD', mezclar(-0.9 * carga, -0.15, baja));
        pon('brazoI', mezclar(-1.1 * carga, 0.5, baja), 0.4);
        pon('torso', mezclar(-0.3 * carga, 0.5, baja) * (1 - vuelve), 0.12 * carga);
        pon('cabeza', mezclar(0.12, -0.3, baja) * (1 - vuelve));
        pon('musloI', -0.4);
        pon('pieI', 0.35);
        pon('musloD', 0.25);
        pon('pieD', 0.2);
        estira += mezclar(0.1 * carga, -0.16, baja) * (1 - vuelve);
      } else if (gesto.tipo === 'coger') {
        const k = Math.sin(Math.min(1, t) * Math.PI);
        pon('torso', 0.95 * k);
        pon('cabeza', -0.35 * k);
        pon('brazoI', -0.7 * k, 0.1);
        pon('brazoD', -0.75 * k, -0.1);
        pon('musloI', -0.9 * k);
        pon('musloD', -0.9 * k);
        pon('pieI', 1.5 * k);
        pon('pieD', 1.5 * k);
        f[C] = -0.12 * k;
        estira -= 0.1 * k;
      } else if (gesto.tipo === 'lanzar') {
        // El brazo se va muy atrás, el cuerpo se arquea y sale disparado.
        const carga = Math.min(1, t / 0.36);
        const suelta = limitar((t - 0.36) / 0.14, 0, 1);
        pon('brazoD', mezclar(mezclar(-0.4, -3.3, carga), -0.9, suelta), -0.35 * (1 - suelta));
        pon('manoD', mezclar(-0.9 * carga, -0.1, suelta));
        pon('brazoI', mezclar(-1.5 * carga, 0.6, suelta), 0.2);
        pon('torso', mezclar(-0.32 * carga, 0.45, suelta));
        pon('cabeza', mezclar(0.2, -0.2, suelta));
      } else if (gesto.tipo === 'comer') {
        const k = Math.sin(Math.min(1, t * 1.15) * Math.PI);
        pon('brazoD', -1.5 * k, 0.25 * k);
        pon('manoD', -1.6 * k);
        pon('cabeza', 0.1 + Math.sin(t * 38) * 0.09 * k);
      } else if (gesto.labor) {
        // En cuclillas, con lo que se trabaja delante. El golpe cae justo con el sonido.
        const q = ((t * gesto.dura) / COMPAS) % 1;
        const cae = q < 0.7 ? Math.sin((q / 0.7) * Math.PI * 0.5) : 1 - ((q - 0.7) / 0.3) ** 2;
        const vai = Math.sin(q * Math.PI * 2);
        const { labor } = gesto;
        const abajo = labor === 'asar' ? 0 : 1;
        f[C] = -0.19 * abajo;
        pon('musloI', -1.55 * abajo, 0.32 * abajo);
        pon('musloD', -1.35 * abajo, -0.32 * abajo);
        pon('pieI', 2.0 * abajo);
        pon('pieD', 1.9 * abajo);
        pon('cabeza', 0.24, vai * 0.03);
        pon('torso', 0.24);
        pon('brazoI', -0.95, -0.22);
        pon('manoI', -0.75);
        if (labor === 'picar') {
          pon('brazoD', -1.0 - 1.05 * cae, 0.12);
          pon('manoD', -0.55 - 0.5 * cae);
          estira += 0.05 * cae;
        } else if (labor === 'raspar') {
          pon('brazoD', -1.0 + 0.34 * vai, 0.25);
          pon('manoD', -0.65 - 0.3 * vai);
          pon('torso', 0.28 + 0.07 * vai);
        } else if (labor === 'frotar') {
          const r = Math.sin(t * gesto.dura * 24);
          pon('torso', 0.55);
          pon('brazoI', -0.95 + r * 0.24, -0.3);
          pon('brazoD', -0.95 - r * 0.24, 0.3);
          pon('manoI', -0.35);
          pon('manoD', -0.35);
        } else if (labor === 'montar') {
          pon('torso', 0.55 + 0.16 * vai);
          pon('brazoI', -1.15 + 0.45 * vai, 0.1);
          pon('brazoD', -1.15 - 0.45 * vai, -0.1);
          pon('manoI', -0.35);
          pon('manoD', -0.35);
        } else if (labor === 'asar') {
          pon('torso', 0.3);
          pon('brazoI', 0.1, 0.2);
          pon('manoI', -0.3);
          pon('brazoD', -1.15 + 0.06 * vai, 0.05);
          pon('manoD', -0.1, vai * 0.5);
        } else {
          pon('brazoD', -1.05 + 0.1 * vai, 0.28 + 0.22 * vai);
          pon('manoD', -0.75 + 0.35 * Math.cos(q * Math.PI * 2));
          pon('manoI', -0.75 - 0.2 * vai);
        }
      } else {
        const s = Math.sin(t * 34);
        pon('brazoI', -1.0, -0.15);
        pon('manoI', -0.7);
        pon('brazoD', -1.15 - 0.55 * Math.max(0, s), 0.15);
        pon('manoD', -0.7 + 0.2 * s);
        pon('torso', 0.22);
        pon('cabeza', 0.22, s * 0.04);
        estira += s * 0.02;
      }
    }

    if (this.dolor > 0) {
      this.dolor = Math.max(0, this.dolor - dt * 2.2);
      f[NOMBRES.indexOf('torso') * 2] += this.dolor * 0.5;
      estira -= this.dolor * 0.15;
    }
    (this.malla.material as MeshLambertMaterial).emissive.setRGB(this.dolor * 0.45, 0, 0);
    this.capa.rotation.x = limitar(vel * 0.045, 0, 0.32) + Math.sin(this.fase * 2) * 0.05 * Math.min(1, vel);
    for (let i = 0; i < f.length; i++) this.a[i] = acercar(this.a[i], f[i], ritmo, dt);
    NOMBRES.forEach((n, i) => this.h[n].rotation.set(this.a[i * 2], 0, this.a[i * 2 + 1]));
    // El moño se menea; los ojos parpadean.
    const sube = dt > 0 ? limitar((y - this.altAntes) / dt, -8, 8) : 0;
    this.altAntes = y;
    this.h.melena.rotation.set(-limitar(vel * 0.03, 0, 0.25) + Math.sin(this.fase * 2) * 0.1 * Math.min(1, vel), 0, Math.sin(this.fase) * 0.12);
    // La barriga sigue al cuerpo con un muelle flojo.
    const paso2 = Math.min(dt, 0.033);
    const empuje = -sube * 0.022 + (e.modo === 'suelo' ? Math.abs(Math.cos(this.fase)) * -0.075 * Math.min(1.4, vel / 3) : 0) - this.aterriza * 0.16;
    this.tripaV += ((empuje - this.tripa) * 260 - this.tripaV * 9) * paso2;
    this.tripa = limitar(this.tripa + this.tripaV * paso2, -0.2, 0.2);
    this.h.panza.position.y = this.reposo + this.tripa * 0.32;
    this.h.panza.scale.set(1 - this.tripa * 0.35, 1 + this.tripa * 0.7, 1 - this.tripa * 0.35);
    const pestaneo = this.tumbada || T % 3.7 < 0.13 || (gesto?.tipo === 'golpe' && gesto.t > 0.5 && gesto.t < 0.7) ? 0.12 : 1;
    this.h.ojos.scale.y = pestaneo;

    this.boteV += ((estira - this.bote) * 420 - this.boteV * 24) * Math.min(dt, 0.033);
    this.bote = limitar(this.bote + this.boteV * Math.min(dt, 0.033), -0.35, 0.25);
    this.cuerpo.scale.set(1 - this.bote * 0.5, 1 + this.bote, 1 - this.bote * 0.5);
    // Se inclina girando alrededor de la cadera, no de los pies.
    const inc = this.a[C + 1];
    this.cuerpo.rotation.set(inc, 0, this.a[C + 2]);
    const baja = Math.min(0, this.a[C]) * this.patas + Math.max(0, this.a[C]);
    this.cuerpo.position.set(0, baja + PIVOTE - PIVOTE * Math.cos(inc), -PIVOTE * Math.sin(inc));
    this.raiz.scale.setScalar(this.tamano * this.aumento);
    this.raiz.position.set(x, y, z);
    this.raiz.rotation.y = rumbo;
  }

  /** Altura a la que mira la cámara, respecto a los pies. */
  alturaOjos(p: Personaje): number {
    if (p.e.modo === 'nadar') return 1.45;
    if (p.e.modo === 'descansar') return 0.85;
    return p.e.agachado ? 0.95 : 1.2;
  }

  posicionCabeza(v: Vector3): Vector3 {
    return this.h.cabeza.getWorldPosition(v);
  }
}
