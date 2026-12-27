import type { CaracterDef, Epoca } from '../datos/tipos';
import { hashTexto } from '../nucleo/azar';
import { limitar } from '../nucleo/mates';
import type { Mana, Persona } from './persona';

/** El carácter de alguien. Quien no lo trae apuntado (partidas viejas, gente nueva) recibe siempre el mismo por su id. */
export function caracterDe(def: { id: string; caracter?: string }, epoca: Epoca): CaracterDef {
  const l = epoca.trato.caracteres;
  return l.find((c) => c.id === def.caracter) ?? l[hashTexto(`caracter ${def.id}`) % l.length];
}

const GUSTO: Record<string, Partial<Record<Mana, number>>> = {
  rama: { talar: 0.24, recoger: 0.06 }, comida: { cazar: 0.2, rastrear: 0.18, recoger: 0.14 }, fibra: { manos: 0.26, recoger: 0.08 }, piedra: { piedra: 0.28, talar: 0.08 },
};
const DE_CARACTER: Record<string, Partial<Record<Mana, number>>> = {
  valiente: { cazar: 0.1 }, paciente: { manos: 0.08, piedra: 0.04 }, prudente: { rastrear: 0.1 }, impaciente: { talar: 0.05 }, cabezota: { piedra: 0.05 }, alegre: { recoger: 0.05 },
};
/** Cómo se le da algo, de 0 a 1. Sale de la edad, de lo que suele hacer, del carácter y de lo practicado. Nunca del aspecto. */
export function destreza(p: Persona, m: Mana): number {
  const a = p.def.anios;
  const fuerza = m === 'talar' || m === 'cazar';
  const edad = p.menor ? 0.14 : a < 17 ? 0.32 : a > 45 ? (fuerza ? 0.3 : 0.52) : 0.42;
  return limitar(edad + (GUSTO[p.def.suele][m] ?? 0) + (DE_CARACTER[p.caracter.id]?.[m] ?? 0) + 0.34 * (1 - Math.exp(-(p.practica[m] ?? 0) / 14)), 0, 1);
}
export function practicar(p: Persona, m: Mana, n = 1): void {
  p.practica[m] = Math.round(((p.practica[m] ?? 0) + n) * 10) / 10;
}
/** En una frase, lo mejor que se le da. */
export const SABE: Record<Mana, string> = { recoger: 'recoge', talar: 'tala', piedra: 'talla la piedra', manos: 'trabaja con las manos', cazar: 'caza', rastrear: 'rastrea' };
export function loMejor(p: Persona): Mana {
  return (Object.keys(SABE) as Mana[]).sort((a, b) => destreza(p, b) - destreza(p, a))[0];
}
/** La confianza, en palabras. */
export const confianza = (fe: number): { texto: string; nivel: 0 | 1 | 2 | 3 } =>
  fe >= 72 ? { texto: 'Se fía mucho de ti', nivel: 3 } : fe >= 48 ? { texto: 'Se fía de ti', nivel: 2 } : fe >= 26 ? { texto: 'Duda de ti', nivel: 1 } : { texto: 'No quiere escucharte', nivel: 0 };

/** Si se niega por cómo es y por lo poco que se fía. Lo que de verdad no puede hacer se mira antes, en `Tribu.pega`. */
export function ganasDeNegarse(p: Persona, riesgo: number): number {
  const c = p.caracter;
  return limitar(Math.max(0, 48 - p.fe) / 100 * (0.7 + c.terco) + (p.fe < 72 ? c.terco * 0.05 : 0) + riesgo * Math.max(0, c.miedo) * (1.1 - p.fe / 100), 0, 0.75);
}
