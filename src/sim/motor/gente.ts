import { hashEnteros } from '../nucleo/azar';
import type { Conocida, EstadoMotor, Grupo, Sexo } from './tipos';

export const EDAD_MAX = 90;
export const vacias = (): number[] => new Array(EDAD_MAX + 1).fill(0);
const suma = (l: number[], a = 0, b = EDAD_MAX): number => { let n = 0; for (let i = a; i <= b; i++) n += l[i]; return n; };
export const cuantos = (g: Grupo, a = 0, b = EDAD_MAX): number => suma(g.mujeres, a, b) + suma(g.hombres, a, b);
export const total = (e: EstadoMotor): number => e.grupos.reduce((n, g) => n + cuantos(g), 0);
export const vivos = (e: EstadoMotor): Grupo[] => e.grupos.filter((g) => g.fin === undefined);
export const lista = (g: Grupo, s: Sexo): number[] => (s === 'm' ? g.mujeres : g.hombres);

/** Raciones que hacen falta para un año. */
export const bocas = (g: Grupo): number => cuantos(g, 0, 4) * 0.4 + cuantos(g, 5, 14) * 0.7 + cuantos(g, 15, 59) + cuantos(g, 60) * 0.8;
export const manos = (g: Grupo): number => cuantos(g, 10, 14) * 0.3 + cuantos(g, 15, 59) + cuantos(g, 60, 69) * 0.5;

/** Saca a una persona de su edad. Si le toca a alguien con nombre, sale con él. */
export function sacar(g: Grupo, s: Sexo, edad: number, anio: number, azar: () => number): Conocida | undefined {
  const l = lista(g, s);
  if (l[edad] < 1) throw new Error('No hay nadie de esa edad');
  const suyas = g.conocidas.filter((c) => c.sexo === s && anio - c.nacio === edad);
  const k = Math.floor(azar() * l[edad]);
  l[edad]--;
  if (k >= suyas.length) return undefined;
  g.conocidas.splice(g.conocidas.indexOf(suyas[k]), 1);
  return suyas[k];
}
/** Pasa a alguien de un grupo a otro: ni aparece ni desaparece nadie. */
export function pasar(de: Grupo, a: Grupo, s: Sexo, edad: number, anio: number, azar: () => number): void {
  const n = cuantos(a), quien = sacar(de, s, edad, anio, azar);
  lista(a, s)[edad]++;
  a.raices = a.raices.map((v, i) => (v * n + de.raices[i]) / (n + 1));
  if (quien) a.conocidas.push(quien);
}

const A = ['b', 'd', 'k', 'l', 'm', 'n', 'r', 's', 't', 'y', 'sh', 'j', 'h', 'z', 'p', 'g'], V = ['a', 'e', 'i', 'u', 'a', 'o'], F = ['', '', 'n', 'r', 'l', 'sh', 'm', ''];
/** Un nombre inventado, distinto para cada persona. */
export function nombreDe(semilla: number, id: number): string {
  const h = (k: number, l: string[]) => l[hashEnteros(semilla, id, k, 77) % l.length];
  // El número entra entero en las sílabas: dos personas no pueden coincidir.
  let n = id, medio = '';
  do { medio += A[n % 16] + V[Math.floor(n / 16) % 4]; n = Math.floor(n / 64); } while (n);
  const t = medio + h(1, A) + h(2, V) + h(3, F);
  return t[0].toUpperCase() + t.slice(1);
}

/** Al acercarse: pone cara y nombre a todo el grupo, sin cambiar ni una cuenta. Quien ya era conocido sigue siéndolo. */
export function aPersonas(e: EstadoMotor, g: Grupo): Conocida[] {
  for (const s of ['m', 'h'] as const) lista(g, s).forEach((n, edad) => {
    const ya = g.conocidas.filter((c) => c.sexo === s && e.anio - c.nacio === edad).length;
    for (let i = ya; i < n; i++) {
      const id = e.siguiente.persona++;
      g.conocidas.push({ id, nombre: nombreDe(e.semilla, id), sexo: s, nacio: e.anio - edad });
    }
  });
  return g.conocidas;
}
/** Al alejarse: vuelve a ser un grupo con las personas que haya. Hay que haber contado antes a quien nace y a quien muere. */
export function aGrupo(e: EstadoMotor, g: Grupo, gente: Conocida[]): void {
  g.mujeres = vacias(); g.hombres = vacias();
  for (const p of gente) lista(g, p.sexo)[Math.min(EDAD_MAX, e.anio - p.nacio)]++;
  g.conocidas = [...gente];
}
