import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, LatheGeometry, Matrix4, SphereGeometry, TorusGeometry, Vector2,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Aspecto } from '../sim/datos/tipos';
import { azarDe } from '../sim/tribu/sociedad';

export type Hueso = 'cadera' | 'torso' | 'cabeza' | 'ojos' | 'melena' | 'panza' | 'brazoI' | 'manoI' | 'brazoD' | 'manoD' | 'musloI' | 'pieI' | 'musloD' | 'pieD';
export type Articulaciones = Record<Hueso, [Hueso | null, number, number, number]>;
/** Hueso → [padre, posición de la articulación en el modelo de pie]. */
const BASE: Articulaciones = {
  cadera: [null, 0, 0.44, 0],
  torso: ['cadera', 0, 0.48, 0],
  cabeza: ['torso', 0, 0.8, 0],
  ojos: ['cabeza', 0, 1.06, 0.26],
  melena: ['cabeza', 0, 1.32, -0.08],
  panza: ['torso', 0, 0.56, 0],
  brazoI: ['torso', 0.215, 0.75, 0],
  manoI: ['brazoI', 0.3, 0.58, 0],
  brazoD: ['torso', -0.215, 0.75, 0],
  manoD: ['brazoD', -0.3, 0.58, 0],
  musloI: ['cadera', 0.095, 0.42, 0],
  pieI: ['musloI', 0.1, 0.23, 0],
  musloD: ['cadera', -0.095, 0.42, 0],
  pieD: ['musloD', -0.1, 0.23, 0],
};
export const NOMBRES = Object.keys(BASE) as Hueso[];

/** Las proporciones y el acabado de toda la gente. */
export interface Estilo {
  cabeza: number; piernas: number; hombros: number; torso: number;
  /** Caras planas, como tallado en madera. */
  facetas: boolean;
  /** Contorno oscuro, como un tebeo. */
  contorno: boolean;
}
export const ESTILOS = {
  redondos: { cabeza: 1.04, piernas: 1.1, hombros: 1, torso: 1, facetas: false, contorno: true },
  tallados: { cabeza: 0.94, piernas: 1.45, hombros: 1.12, torso: 1.06, facetas: true, contorno: false },
  curtidos: { cabeza: 0.78, piernas: 1.95, hombros: 1.2, torso: 1.2, facetas: false, contorno: false },
} satisfies Record<string, Estilo>;
export type NombreEstilo = keyof typeof ESTILOS;

type Completo = Required<Aspecto>;
/** A quien no trae ropa apuntada (partidas de antes, otras tribus) se le elige siempre la misma. */
export function completar(a: Aspecto): Completo {
  const azar = azarDe(`${a.piel}${a.pelo}${a.ropa}${a.ribete}${a.peinado}${a.panza}`);
  const uno = <T>(...l: T[]): T => l[Math.floor(azar() * l.length)];
  const crio = a.talla < 0.82;
  const r = {
    silueta: uno('normal', 'recia', 'fina', 'normal') as Completo['silueta'],
    prenda: (crio ? uno('faldon', 'tunica') : uno('faldon', 'tunica', 'tunica', 'pieles', 'manto')) as Completo['prenda'],
    tocado: (crio ? uno('nada', 'cinta', 'flores') : uno('nada', 'cinta', 'plumas', 'cinta', 'capucha', 'gorro', 'cuernos')) as Completo['tocado'],
    pintura: uno('nada', 'mejillas', 'antifaz', 'puntos', 'nada') as Completo['pintura'],
    lleva: (crio ? 'nada' : uno('nada', 'nada', 'cesta', 'lanzas', 'rollo')) as Completo['lleva'],
  };
  return { ...r, ...a };
}

/** Dónde queda cada punto de un hueso con las proporciones del estilo. */
function moldeador(e: Estilo, a: Completo) {
  const ancho = e.hombros * (a.silueta === 'recia' ? 1.13 : a.silueta === 'fina' ? 0.92 : 1), P = 0.44, C = 0.8;
  const patas = 0.44 * (e.piernas - 1), alza = patas + (C - P) * (e.torso - 1);
  return (h: Hueso, x: number, y: number, z: number): [number, number, number] => {
    if (h.startsWith('muslo') || h.startsWith('pie')) {
      // El pie no se estira: solo la pierna.
      const q = y < 0.1 ? y : 0.1 + (y - 0.1) * ((P * e.piernas - 0.1) / (P - 0.1));
      return [x * (0.6 + 0.4 * ancho), q, z];
    }
    if (h === 'cabeza' || h === 'ojos' || h === 'melena') return [x * e.cabeza, C + alza + (y - C) * e.cabeza, z * e.cabeza];
    const y2 = patas + (y > P ? P + (y - P) * e.torso : y);
    if (h.startsWith('brazo') || h.startsWith('mano')) return [x * ancho, y2, z];
    return [x * (1 + (ancho - 1) * Math.min(1, Math.max(0, (y - 0.4) / 0.3))), y2, z];
  };
}

/** Levanta la malla de una persona, con su ropa, y dice dónde queda cada articulación. */
export function vestir(aspecto: Aspecto, estilo: Estilo): { g: BufferGeometry; huesos: Articulaciones; alto: number } {
  const A = completar(aspecto), molde = moldeador(estilo, A), partes: { hueso: Hueso; g: BufferGeometry; c: Color }[] = [];
  const C = (h: string, k = 1) => new Color(h).multiplyScalar(k);
  const piel = C(A.piel), pelo = C(A.pelo), ropa = C(A.ropa), ribete = C(A.ribete), cuero = C(A.ropa, 0.5), oscuro = C('#33261f');
  const OCRE = C('#b8371f'), HUESO = C('#fff3d8'), PIEDRA = C('#36a583'), MADERA = C('#8a5f3c'), PALO = C('#6b472d'), MIMBRE = C('#cda55a'), LOBO = C('#8f8a84'), ZORRO = C('#c9682f');
  const poner = (hueso: Hueso, g: BufferGeometry, x: number, y: number, z: number, s: [number, number, number], c: Color, rx = 0, rz = 0) => {
    const m = new Matrix4().makeRotationX(rx).multiply(new Matrix4().makeRotationZ(rz)).multiply(new Matrix4().makeScale(...s)).setPosition(x, y, z);
    partes.push({ hueso, g: (g.index ? g.toNonIndexed() : g).applyMatrix4(m), c });
  };
  const bola = (d = 1) => new IcosahedronGeometry(1, d);
  const barra = (r: number, l: number) => new CapsuleGeometry(r, l, 2, 7);
  const torno = (pts: [number, number][], n = 12) => new LatheGeometry([...pts].reverse().map(([x, y]) => new Vector2(x, y)), n);
  /** Mechones de piel alrededor de un aro. */
  const flecos = (h: Hueso, r: number, y: number, z0: number, n: number, e: number, c: Color, desde = 0, hasta = Math.PI * 2, fz = 1) => {
    for (let i = 0; i < n; i++) {
      const g = desde + ((i + 0.5) / n) * (hasta - desde), k = i % 2 ? 1 : 0.82;
      poner(h, bola(0), Math.sin(g) * r, y - (i % 2) * e * 0.35, z0 + Math.cos(g) * r * fz, [e * k, e * 1.25 * k, e * k], i % 2 ? c : c.clone().multiplyScalar(0.84));
    }
  };

  const P = A.panza, F = 1 + 0.17 * P, tunica = A.prenda === 'tunica', manto = A.prenda === 'manto', pieles = A.prenda === 'pieles';
  const tapa = tunica || manto;
  // Tronco. Con túnica o manto la tela cubre hombros y barriga; si no, va al aire.
  poner('torso', torno([[0, 0.85], [0.09, 0.835], [0.2, 0.77], [0.205, 0.64], [0.19 + 0.03 * P, 0.48], [0, 0.44]]), 0, 0, 0, [1, 1, 0.84], tapa ? ropa : piel);
  poner('panza', bola(2), 0, 0.565, 0.035 + 0.035 * P, [0.17 + 0.105 * P, 0.15 + 0.07 * P, 0.14 + 0.115 * P], tapa ? ropa : piel);
  if (!tapa) poner('panza', bola(0), 0, 0.54, 0.176 + 0.15 * P, [0.014, 0.018, 0.008], C(A.piel, 0.55));
  poner('torso', new CylinderGeometry(0.085, 0.1, 0.1, 9), 0, 0.84, 0, [1, 1, 1], piel);
  // Falda, con el bajo de otro color y picos de piel.
  const largo = tunica ? 0.19 : manto ? 0.2 : 0.26;
  poner('cadera', torno([[0.19, 0.5], [0.215, 0.4], [0.262, largo], [0, largo + 0.05]]), 0, 0, 0, [F, 1, 0.9 * F], ropa);
  poner('cadera', new CylinderGeometry(0.245, 0.268, 0.045, 12, 1, true), 0, largo + 0.02, 0, [F, 1, 0.9 * F], ribete);
  if (tunica) for (let i = 0; i < 12; i++) { const g = (i / 12) * 6.283; poner('cadera', new ConeGeometry(0.035, 0.09, 4), Math.sin(g) * 0.255 * F, largo - 0.035, Math.cos(g) * 0.23 * F, [1, -1, 0.5], i % 2 ? ropa : ribete); }
  // Cinturón con hebilla de hueso, bolsa y cuchillo.
  poner('cadera', new CylinderGeometry(0.206, 0.216, 0.065, 12, 1, true), 0, 0.455, 0, [F, 1, 0.9 * F], oscuro);
  poner('cadera', bola(0), 0, 0.455, 0.19 * F, [0.034, 0.03, 0.018], HUESO);
  poner('cadera', bola(), 0.215 * F, 0.4, 0.06, [0.058, 0.074, 0.058], cuero);
  poner('cadera', bola(), 0.215 * F, 0.452, 0.06, [0.048, 0.022, 0.05], ribete);
  if (A.talla > 0.8) {
    poner('cadera', barra(0.02, 0.07), -0.23 * F, 0.44, 0.04, [1, 1, 1], PALO, 0.25);
    poner('cadera', bola(0), -0.232 * F, 0.345, 0.012, [0.03, 0.07, 0.012], C('#b9bec2'), 0.25);
  }
  if (tunica) {
    // Un hombro al aire y una banda cruzada.
    poner('torso', bola(), -0.155, 0.765, 0.0, [0.095, 0.062, 0.12], piel);
    poner('torso', barra(0.028, 0.34), 0.0, 0.67, 0.165, [1.3, 1, 0.5], ribete, -0.1, 0.72);
  } else if (!pieles && !manto) {
    // Torso al aire: correa cruzada y brazal de piel en un hombro.
    poner('torso', barra(0.026, 0.36), 0.0, 0.665, 0.172, [1.2, 1, 0.5], oscuro, -0.1, 0.7);
    poner('torso', barra(0.026, 0.36), 0.0, 0.665, -0.172, [1.2, 1, 0.5], oscuro, 0.1, 0.7);
    flecos('torso', 0.085, 0.79, 0, 6, 0.052, ropa);
    for (const p of partes.slice(-6)) p.g.translate(0.185, 0, 0);
  }
  if (pieles) {
    // Piel gorda y clara sobre los hombros: es lo primero que se ve desde arriba.
    flecos('torso', 0.2, 0.785, -0.01, 12, 0.088, ribete, 0, 6.283, 0.8);
    flecos('torso', 0.12, 0.835, -0.02, 8, 0.075, ribete, 0, 6.283, 0.9);
  }
  if (manto) {
    // Capa larga por detrás, con cuello de piel.
    poner('torso', new LatheGeometry([[0.36, 0.2], [0.335, 0.34], [0.29, 0.58], [0.235, 0.76], [0.12, 0.865]].map(([r, y]) => new Vector2(r, y)), 12, Math.PI * 0.36, Math.PI * 1.28), 0, 0, -0.03, [1, 1, 0.95], C(A.ropa, 0.82));
    flecos('torso', 0.35, 0.2, -0.03, 9, 0.05, ribete, Math.PI * 0.36, Math.PI * 1.64);
    flecos('torso', 0.17, 0.82, -0.015, 11, 0.07, ribete, 0, 6.283, 0.85);
  }
  // Collar de cuentas con un colmillo.
  const cz = pieles || manto ? 0.225 : 0.185;
  for (const [x, c] of [[-0.1, HUESO], [-0.055, PIEDRA], [0.055, PIEDRA], [0.1, HUESO]] as const) poner('torso', bola(0), x, 0.735 + Math.abs(x) * 0.35, cz - Math.abs(x) * 0.35, [0.021, 0.021, 0.017], c);
  poner('torso', new ConeGeometry(0.02, 0.085, 5), 0, 0.7, cz, [1, -1, 0.8], HUESO);

  // A la espalda.
  if (A.lleva === 'cesta') {
    poner('torso', torno([[0.13, 0.86], [0.135, 0.78], [0.1, 0.5], [0, 0.49]], 9), 0, 0, -0.27, [1, 1, 0.8], MIMBRE);
    for (const y of [0.6, 0.72, 0.84]) poner('torso', new TorusGeometry(0.11 + (y - 0.5) * 0.08, 0.012, 4, 9), 0, y, -0.27, [1, 0.8, 1], C('#8d6a34'), Math.PI / 2);
    for (const [x, z] of [[0.04, -0.24], [-0.05, -0.3], [0.03, -0.31]]) poner('torso', bola(0), x, 0.87, z, [0.05, 0.04, 0.05], C('#8fae4a'));
  } else if (A.lleva === 'lanzas') {
    for (const [i, g] of [[0, 0.42], [1, 0.54]] as const) {
      const x = -0.02 + i * 0.05, z = -0.2 - i * 0.02;
      poner('torso', new CylinderGeometry(0.014, 0.014, 1.0, 5), x, 0.78, z, [1, 1, 1], i ? PALO : MADERA, 0, g);
      poner('torso', new ConeGeometry(0.036, 0.13, 4), x - Math.sin(g) * 0.56, 0.78 + Math.cos(g) * 0.56, z, [1, 1, 0.4], C('#c4c9cd'), 0, g);
      poner('torso', bola(0), x - Math.sin(g) * 0.49, 0.78 + Math.cos(g) * 0.49, z, [0.026, 0.03, 0.026], ribete, 0, g);
    }
  } else if (A.lleva === 'rollo') {
    poner('torso', barra(0.085, 0.3), 0, 0.74, -0.24, [1, 1, 1], ribete, 0, Math.PI / 2);
    for (const x of [-0.1, 0.1]) poner('torso', new CylinderGeometry(0.09, 0.09, 0.03, 8), x, 0.74, -0.24, [1, 1, 1], oscuro, 0, Math.PI / 2);
  }

  // Cabeza, con cara que mira a +Z.
  poner('cabeza', bola(2), 0, 1.07, 0, [0.285, 0.27, 0.265], piel);
  poner('cabeza', bola(), 0, 0.965, 0.05, [0.215, 0.13, 0.2], piel);
  for (const s of [1, -1]) poner('cabeza', bola(), 0.285 * s, 1.04, 0, [0.04, 0.06, 0.045], C(A.piel, 0.93));
  poner('cabeza', bola(), 0, 1.012, 0.275, [0.054, 0.05, 0.052], C(A.piel, 0.86));
  for (const s of [1, -1]) {
    poner('ojos', new SphereGeometry(1, 8, 6), 0.105 * s, 1.07, 0.234, [0.05, 0.066, 0.026], C('#fffaf0'));
    poner('ojos', new SphereGeometry(1, 8, 6), 0.099 * s, 1.066, 0.25, [0.031, 0.047, 0.016], C('#2a1a14'));
    poner('ojos', bola(0), 0.09 * s, 1.087, 0.264, [0.012, 0.014, 0.006], C('#ffffff'));
    poner('cabeza', barra(0.024, 0.075), 0.11 * s, 1.165, 0.242, [1, 1, 0.8], C(A.pelo, 0.8), 0, Math.PI / 2 + 0.16 * s);
  }
  poner('cabeza', barra(0.013, 0.055), 0.012, 0.93, A.barba ? 0.272 : 0.25, [1, 1, 0.8], C('#6e3325'), 0, Math.PI / 2 + 0.12);
  // Pintura de la cara, con ocre, hollín o cal.
  if (A.pintura === 'mejillas') for (const s of [1, -1]) for (const k of [0, 1]) poner('cabeza', barra(0.0135, 0.062), 0.172 * s, 1.0 - k * 0.042, 0.212 - k * 0.006, [1, 1, 0.5], OCRE, 0, Math.PI / 2 - 0.2 * s);
  else if (A.pintura === 'antifaz') for (const s of [1, -1]) poner('cabeza', bola(), 0.12 * s, 1.068, 0.2, [0.105, 0.05, 0.052], C('#3a2620'));
  else if (A.pintura === 'puntos') {
    for (const x of [-0.07, 0, 0.07]) poner('cabeza', bola(0), x, 1.205 - Math.abs(x) * 0.15, 0.232, [0.015, 0.015, 0.01], HUESO);
    for (const s of [1, -1]) poner('cabeza', bola(0), 0.17 * s, 0.985, 0.208, [0.028, 0.02, 0.012], OCRE);
  } else for (const s of [1, -1]) poner('cabeza', bola(), 0.165 * s, 0.99, 0.2, [0.04, 0.024, 0.014], C('#d9785a'));

  // Pelo.
  const tapado = A.tocado === 'capucha' || A.tocado === 'gorro';
  if (!tapado) {
    poner('cabeza', new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), 0, 1.1, -0.035, [0.312, 0.29, 0.29], pelo, -0.42);
    // Mechones hacia atrás y flequillo: rompen el casco redondo.
    for (const [x, y, z, e, g] of [[0.15, 1.285, 0.15, 0.1, 0.5], [0.02, 1.32, 0.17, 0.115, 0.1], [-0.13, 1.295, 0.155, 0.1, -0.4], [0.1, 1.37, 0.0, 0.11, 0.3], [-0.1, 1.38, -0.03, 0.11, -0.3], [0, 1.34, -0.17, 0.12, 0]] as const) {
      poner('cabeza', bola(0), x, y, z, [e, e * 0.72, e * 0.8], y > 1.33 ? C(A.pelo, 1.25) : pelo, 0.3, g);
    }
  }
  if (A.peinado === 'moño' && !tapado) {
    poner('melena', bola(), 0, 1.47, -0.09, [0.105, 0.1, 0.105], pelo);
    poner('melena', bola(), 0, 1.4, -0.085, [0.078, 0.028, 0.078], ribete);
    poner('melena', barra(0.012, 0.27), 0, 1.47, -0.09, [1, 1, 1], HUESO, 0, 1.25);
  }
  if (A.peinado === 'largo') {
    for (const [y, z, a, h] of [[1.0, -0.2, 0.2, 0.17], [0.84, -0.225, 0.13, 0.15], [0.71, -0.215, 0.07, 0.1]]) poner('cabeza', bola(), 0, y, z, [a, h, 0.09], pelo);
    // Dos trenzas por delante, con su cuenta.
    for (const s of [1, -1]) {
      for (const [y, e] of [[1.0, 0.052], [0.92, 0.048], [0.845, 0.043]]) poner('cabeza', bola(0), 0.25 * s, y, 0.095, [e, e * 1.05, e], pelo);
      poner('cabeza', bola(0), 0.25 * s, 0.795, 0.1, [0.034, 0.024, 0.034], ribete);
    }
  }
  if (A.barba) {
    for (const [x, y, z, a, h] of [[0.2, 0.965, 0.1, 0.08, 0.1], [-0.2, 0.965, 0.1, 0.08, 0.1], [0.115, 0.885, 0.165, 0.105, 0.1], [-0.115, 0.885, 0.165, 0.105, 0.1], [0, 0.835, 0.195, 0.105, 0.125]]) poner('cabeza', bola(), x, y, z, [a, h, a * 0.85], pelo);
    for (const k of [1, -1]) poner('cabeza', bola(), 0.062 * k, 0.968, 0.268, [0.075, 0.032, 0.036], C(A.pelo, 1.4), 0, -0.3 * k);
    poner('cabeza', bola(0), 0, 0.735, 0.2, [0.036, 0.026, 0.036], HUESO);
  }
  // Tocados.
  const cinta = (c: Color) => poner('cabeza', new CylinderGeometry(0.292, 0.3, 0.05, 14, 1, true), 0, 1.225, -0.005, [1, 1, 0.94], c, -0.14);
  const pluma = (x: number, z: number, g: number, l: number, c: Color, rx = -0.25) => {
    poner('cabeza', bola(0), x + Math.sin(-g) * l * 0.55, 1.27 + Math.cos(g) * l * 0.55, z, [0.036, l * 0.55, 0.012], c, rx, g);
    poner('cabeza', bola(0), x + Math.sin(-g) * l, 1.27 + Math.cos(g) * l, z - 0.03, [0.026, l * 0.16, 0.013], oscuro, rx, g);
  };
  if (A.tocado === 'cinta') { cinta(ribete); poner('cabeza', bola(0), 0, 1.24, 0.288, [0.032, 0.036, 0.018], PIEDRA); }
  else if (A.tocado === 'plumas') { cinta(OCRE); pluma(0.2, -0.13, -0.42, 0.33, HUESO); pluma(0.1, -0.2, -0.12, 0.4, C('#e8dcc0')); pluma(-0.02, -0.22, 0.16, 0.34, C('#c9682f')); }
  else if (A.tocado === 'flores') { cinta(C('#6f8f3a')); for (const [x, z, c] of [[0.2, 0.2, '#f6d24a'], [0.07, 0.275, '#fff6e6'], [-0.08, 0.27, '#e2583e'], [-0.21, 0.19, '#f6d24a'], [0.29, 0.03, '#fff6e6'], [-0.29, 0.03, '#e2583e']] as const) poner('cabeza', bola(0), x, 1.25, z, [0.045, 0.045, 0.04], C(c)); }
  else if (A.tocado === 'cuernos') {
    // Cuernos de cabra montés sobre una tira de piel.
    cinta(oscuro);
    for (const s of [1, -1]) {
      let x = 0.17, y = 1.27, z = 0.03;
      for (let i = 0; i < 8; i++) {
        const g = -0.1 - i * 0.2, l = 0.092, r = 0.075 * (1 - i / 8.6);
        poner('cabeza', new CylinderGeometry(r * 0.86, r, l * 1.25, 7), x * s, y + (Math.cos(g) * l) / 2, z + (Math.sin(g) * l) / 2, [1, 1, 1], i % 2 ? C('#e6d6b0') : C('#a68d63'), g, -0.24 * s);
        x += 0.022; y += Math.cos(g) * l; z += Math.sin(g) * l;
      }
    }
  } else if (A.tocado === 'capucha') {
    // Cabeza de lobo echada por encima, con orejas y hocico.
    poner('cabeza', new SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.6), 0, 1.09, -0.045, [0.335, 0.33, 0.32], LOBO, -0.42);
    for (const s of [1, -1]) {
      poner('cabeza', new ConeGeometry(0.075, 0.17, 5), 0.17 * s, 1.44, -0.02, [1, 1, 0.55], LOBO, -0.1, -0.25 * s);
      poner('cabeza', new ConeGeometry(0.042, 0.11, 4), 0.17 * s, 1.43, 0.02, [1, 1, 0.5], C('#4b3f3a'), -0.1, -0.25 * s);
      poner('cabeza', bola(0), 0.085 * s, 1.335, 0.2, [0.022, 0.026, 0.014], C('#f2c14a'));
      poner('cabeza', bola(), 0.27 * s, 0.93, 0.02, [0.075, 0.17, 0.12], C('#a8a39c'));
    }
    poner('cabeza', bola(), 0, 1.285, 0.265, [0.085, 0.058, 0.12], C('#b5b0a8'));
    poner('cabeza', bola(0), 0, 1.3, 0.375, [0.032, 0.026, 0.026], oscuro);
    poner('cabeza', bola(), 0, 0.93, -0.22, [0.2, 0.22, 0.1], LOBO);
  } else if (A.tocado === 'gorro') {
    // Gorro de zorro con la cola colgando.
    poner('cabeza', new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 1.2, -0.02, [0.3, 0.24, 0.29], ZORRO, -0.12);
    flecos('cabeza', 0.285, 1.215, -0.01, 14, 0.056, C('#f0dcb8'), 0, 6.283, 0.95);
    for (const [y, z, e, c] of [[1.14, -0.32, 0.07, ZORRO], [1.02, -0.36, 0.078, ZORRO], [0.9, -0.36, 0.066, C('#f7ead0')]] as const) poner('cabeza', bola(), 0.1, y, z, [e, e * 1.3, e], c);
    poner('cabeza', bola(), 0, 0.99, -0.14, [0.24, 0.17, 0.14], pelo);
  }

  const recio = A.silueta === 'recia' ? 1.2 : A.silueta === 'fina' ? 0.9 : 1;
  for (const [l, s] of [['I', 1], ['D', -1]] as const) {
    poner(`brazo${l}`, barra(0.07 * recio, 0.12), 0.255 * s, 0.67, 0, [1, 1, 1], tapa && s > 0 ? ropa : piel, 0, 0.42 * s);
    poner(`mano${l}`, barra(0.057 * recio, 0.1), 0.312 * s, 0.525, 0, [1, 1, 1], piel);
    poner(`mano${l}`, new CylinderGeometry(0.07 * recio, 0.064 * recio, 0.09, 8), 0.312 * s, 0.51, 0, [1, 1, 1], s > 0 ? ribete : oscuro);
    poner(`mano${l}`, bola(), 0.315 * s, 0.425, 0.01, [0.078, 0.082, 0.08], piel);
    poner(`mano${l}`, bola(0), 0.258 * s, 0.445, 0.045, [0.026, 0.034, 0.026], piel);
    poner(`muslo${l}`, barra(0.075 * recio, 0.1), 0.097 * s, 0.33, 0, [1, 1, 1], piel);
    poner(`pie${l}`, barra(0.062, 0.09), 0.1 * s, 0.17, 0, [1, 1, 1], C(A.ropa, 0.62));
    // Botas de piel atadas, con vuelta de pelo.
    flecos(`pie${l}`, 0.055, 0.215, 0, 7, 0.036, ribete);
    for (const p of partes.slice(-7)) p.g.translate(0.1 * s, 0, 0);
    poner(`pie${l}`, bola(), 0.1 * s, 0.06, 0.03, [0.086, 0.066, 0.13], oscuro);
  }

  const total = partes.reduce((s, p) => s + p.g.getAttribute('position').count, 0), g = new BufferGeometry();
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), idx = new Uint16Array(total * 4), peso = new Float32Array(total * 4);
  let o = 0, alto = 0;
  for (const p of partes) {
    if (estilo.facetas) p.g.computeVertexNormals();
    const a = p.g.getAttribute('position'), n = p.g.getAttribute('normal'), h = NOMBRES.indexOf(p.hueso);
    for (let i = 0; i < a.count; i++, o++) {
      const v = molde(p.hueso, a.getX(i), a.getY(i), a.getZ(i));
      pos.set(v, o * 3);
      if (p.hueso === 'cabeza') alto = Math.max(alto, Math.min(v[1], molde('cabeza', 0, 1.38, 0)[1]));
      // Por debajo, un poco más oscuro: ayuda a leer el volumen desde arriba.
      const ny = n.getY(i), k = (0.86 + 0.14 * ny) * (0.84 + 0.16 * Math.min(1, a.getY(i) / 0.7));
      nor.set([n.getX(i), ny, n.getZ(i)], o * 3);
      col.set([p.c.r * k, p.c.g * k, p.c.b * k], o * 3);
      idx[o * 4] = h;
      peso[o * 4] = 1;
    }
  }
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new BufferAttribute(peso, 4));
  const huesos = Object.fromEntries(NOMBRES.map((n) => [n, [BASE[n][0], ...molde(n, BASE[n][1], BASE[n][2], BASE[n][3])]])) as Articulaciones;
  // Los vértices repetidos se comparten: la misma figura con mucha menos cuenta.
  return { g: mergeVertices(g, 1e-4), huesos, alto };
}
