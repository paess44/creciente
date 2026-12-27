import type { AnimalDef, FormaObjeto, Objeto, Para, PezDef, TipoLugar } from '../sim/datos/tipos';
import type { TipoMarca } from '../sim/mapa';
import type { Catalogo } from '../sim/objetos/mochila';

/** Dibujos sencillos en 24×24. A, B y C son los colores de cuerpo o cabeza, mango y atadura. */
const DIBUJOS: Record<FormaObjeto, string> = {
  piedra: '<path fill="A" d="M4 15l2-6 6-3 6 2 2 6-3 4-8 1z"/><path fill="#fff3" d="M6 9l6-3 2 4-5 2z"/>',
  rama: '<path stroke="A" stroke-width="3" d="M4 20L20 4M12 12l1-6M9 15l-5-1"/>',
  tronco: '<path stroke="A" stroke-width="8" d="M7 17L17 7"/><circle cx="17.5" cy="6.5" r="3.6" fill="#e2c795"/><circle cx="17.5" cy="6.5" r="1.4" fill="A"/>',
  haz: '<path stroke="A" stroke-width="2" d="M12 21C11 13 7 7 5 4M12 21c0-9 0-13 0-18M12 21c1-8 5-14 7-17M12 21c-1-6-6-9-8-10M12 21c1-6 6-9 8-10"/><path stroke="#0005" stroke-width="2.4" d="M9.5 16h5"/>',
  fruto: '<g fill="A"><ellipse cx="8.5" cy="14" rx="4" ry="5"/><ellipse cx="15.5" cy="14.5" rx="4" ry="5"/><ellipse cx="12" cy="8" rx="4" ry="5"/></g><path fill="#fff4" d="M10.5 5.5l2-1 .5 3z"/>',
  concha: '<path fill="A" d="M12 20C5 18 2 12 4 7c2-3 5-4 8-4s6 1 8 4c2 5-1 11-8 13z"/><path stroke="#0004" stroke-width="1.400" d="M12 19V5M11 19L6.500 7M13 19l4.500-12"/>',
  lasca: '<path fill="A" d="M13 2l5 9-4 11-7-7z"/><path fill="#fff4" d="M13 2l1 10-7 3z"/>',
  cordel: '<g stroke="A" stroke-width="2.4"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="4.4"/><path d="M18 17l3 4"/></g>',
  cuchillo: '<path stroke="B" stroke-width="4" d="M4 20l6-6"/><path stroke="C" stroke-width="5.5" stroke-linecap="butt" d="M9.4 14.6l2-2"/><path fill="A" d="M10 12L20 3c1 5-2 10-7 12z"/>',
  hacha: '<path stroke="B" stroke-width="3" d="M4 21L16 7"/><path fill="A" d="M10 6l7-4 4.5 6.5-2 5.5c-2-2-5-3-6-3z"/><path stroke="C" stroke-width="3" stroke-linecap="butt" d="M12.5 7.5l4 3.6"/>',
  lanza: '<path stroke="B" stroke-width="2.4" d="M3 21L16 8"/><path stroke="C" stroke-width="4" stroke-linecap="butt" d="M14.4 9.6l1.8-1.8"/><path fill="A" d="M22 2l-3 8-5-5z"/>',
  carne: '<path fill="A" d="M8 4c5-3 12 1 12 7 0 5-5 7-9 6-3 0-4-1-5-3-2-3-2-8 2-10z"/><path fill="#fff5" d="M10 6c4-1 7 1 7 4-2-2-5-2-7-4z"/><path stroke="#f1e6cf" stroke-width="3" d="M8 16l-4 4"/>',
  asado: '<path fill="A" d="M8 4c5-3 12 1 12 7 0 5-5 7-9 6-3 0-4-1-5-3-2-3-2-8 2-10z"/><path stroke="#0005" stroke-width="1.600" d="M10 6l7 7M8 9l6 6"/><path stroke="#f1e6cf" stroke-width="3" d="M8 16l-4 4"/>',
  piel: '<path fill="A" d="M5 3l4 2h6l4-2 1 5-2 3v4l2 4-4 2-4-2-4 2-4-2 2-4v-4L4 8z"/><path fill="#fff3" d="M9 7h6l-1 9h-4z"/>',
  hueso: '<path stroke="A" stroke-width="4" d="M7 17L17 7"/><g fill="A"><circle cx="5" cy="16" r="2.700"/><circle cx="8" cy="19" r="2.700"/><circle cx="16" cy="5" r="2.700"/><circle cx="19" cy="8" r="2.700"/></g>',
  cuerno: '<path fill="A" d="M4 19C12 19 18 14 20 3c-6 4-13 5-17 10z"/><path stroke="#0004" stroke-width="1.400" d="M7 12l3 5M11 10l3 4M14.500 8l2 2.500"/>',
  punzon: '<path fill="A" d="M21 3L9 18l-4 3-1-1 3-4z"/><path stroke="#0003" stroke-width="1.500" d="M7 15l3 2"/>',
  taladro: '<path stroke="A" stroke-width="5" d="M3 19h18"/><path stroke="A" stroke-width="2.600" d="M12 17V3"/><path stroke="#ffb35a" stroke-width="1.800" d="M7 13l-1-3M17 13l1-3"/>',
  monton: '<path fill="A" d="M2 19c4-1 6-11 10-11s6 10 10 11z"/><path fill="#fff4" d="M9 13c1-3 2-4 3-4l1 4z"/>',
  torta: '<ellipse cx="12" cy="14" rx="10" ry="6" fill="#0004"/><ellipse cx="12" cy="12" rx="10" ry="6" fill="A"/><path stroke="#0004" stroke-width="1.800" d="M7 10l3 2M13 9l3 2M9 15l4-1"/>',
  zurron: '<path stroke="C" stroke-width="2" d="M6 11C7 2 17 2 18 11"/><path fill="A" d="M4 10h16l1 9c-4 3-14 3-18 0z"/><path fill="#0003" d="M4 10h16l-1 5H5z"/>',
  odre: '<path fill="A" d="M10 6h4c6 3 7 9 4 14-3 2-9 2-12 0C3 15 4 9 10 6z"/><path fill="C" d="M9 2h6l-1 4h-4z"/><path fill="#7cc4e8" d="M12 11c2 2.500 2.500 3.500 2.500 4.500a2.500 2.500 0 0 1-5 0c0-1 .5-2 2.500-4.500z"/>',
  capa: '<path fill="A" d="M8 3h8l5 17-9 2-9-2z"/><path fill="#0004" d="M12 6l3 15.500-3 .5-3-.5z"/><path stroke="C" stroke-width="2" d="M9 5h6"/>',
  pez: '<path fill="A" d="M2 12c3-6 10-7 15-2l5-4c-1 4-1 8 0 12l-5-4C12 19 5 18 2 12z"/><path fill="#fff3" d="M4 13c4 3 8 3 12 0-3 4-9 4-12 0z"/><circle cx="6.5" cy="11" r="1.1" fill="#201812"/>',
  anzuelo: '<path stroke="A" stroke-width="2.600" d="M14 3v11a4.500 4.500 0 0 1-9 0v-2l3 2"/><circle cx="14" cy="3.500" r="1.800" fill="A"/>',
  sedal: '<g stroke="C" stroke-width="2.200"><circle cx="9" cy="8" r="6"/><circle cx="9" cy="8" r="3"/><path d="M15 8c3 2 3 5 3 8"/></g><path stroke="A" stroke-width="2.200" d="M18 15v4a2.500 2.500 0 0 1-5 0"/>',
  cesta: '<path stroke="A" stroke-width="2" d="M6 10a6 7 0 0 1 12 0"/><path fill="A" d="M3 10h18l-3 11H6z"/><path stroke="#0004" stroke-width="1.4" d="M4 14h16M5 18h14M9 10l1 11M15 10l-1 11"/>',
};

/** Siluetas de lo que se monta en el suelo. */
export const LUGAR_ICONO: Record<TipoLugar, string> = {
  hoguera: '<path stroke="#8a5a3a" stroke-width="3" d="M4 20l16-4M4 16l16 4"/><path fill="#ff8a30" d="M12 2c1 4 6 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 2 3 1-2 1-4 1-7z"/><path fill="#ffe07a" d="M12 10c1 2 2 2.500 2 4a2 2 0 0 1-4 0c0-1.500 1.500-2 2-4z"/>',
  cama: '<path stroke="#c2b565" stroke-width="2.400" d="M3 18h18M4 14l3 4M8 13l2 5M12 12l0 6M16 13l-2 5M20 14l-3 4M5 10l3 3M19 10l-3 3"/>',
  choza: '<path fill="#b5a55a" d="M12 3C6 7 3 13 2.500 21h19C21 13 18 7 12 3z"/><path fill="#3a2a20" d="M12 10c-2.500 2-3.500 6-3.500 11h7c0-5-1-9-3.500-11z"/><path stroke="#6a4c33" stroke-width="1.500" d="M9 1.500l6 5M15 1.500l-6 5"/>',
  cesto: '<path fill="#c2a55c" d="M4 9h16c2 5 1 9-2 12H6C3 18 2 14 4 9z"/><path stroke="#0004" stroke-width="1.500" d="M3.500 13h17M4 17h16M9 9l1 12M15 9l-1 12"/><path fill="#a8894a" d="M3 9c1-3 5-5 9-5s8 2 9 5z"/><circle cx="12" cy="3.500" r="1.600" fill="#6a4c33"/>',
  hoyo: '<ellipse cx="12" cy="15" rx="10.500" ry="6" fill="#7a5a3c"/><ellipse cx="12" cy="14.500" rx="7.500" ry="3.800" fill="#2a1d14"/><path fill="#a39a8c" d="M3 9l6-3 8 1 3 4-7 2-8-1z"/><path fill="#fff3" d="M5 9l5-2 6 1-4 2z"/>',
  odres: '<path stroke="#6a4c33" stroke-width="2.400" d="M3 5h18M5 5v16M19 5v16"/><path fill="#a8743f" d="M9 7c5 1 5 9 2 12-4 1-6-5-2-12zM15 7c4 2 4 7 2 10-3 1-5-5-2-10z"/>',
  pozo: '<ellipse cx="12" cy="13" rx="10" ry="7" fill="#a39a8c"/><ellipse cx="12" cy="12.500" rx="6.500" ry="4" fill="#1d2b33"/><path fill="#7cc4e8" d="M7 14c3 2.500 7 2.500 10 0-2 3-8 3-10 0z"/><path stroke="#6a4c33" stroke-width="2" d="M4 4l16 3"/>',
  balsa: '<ellipse cx="12" cy="13" rx="11" ry="7.500" fill="#8a6a46"/><ellipse cx="12" cy="13" rx="8" ry="5" fill="#5fa9c8"/><path stroke="#fff8" stroke-width="1.500" d="M8 12q2-1.500 4 0t4 0"/>',
  zanja: '<path stroke="#8a6a46" stroke-width="9" d="M4 2c2 7 14 6 15 20"/><path stroke="#5fb4d8" stroke-width="4.500" d="M4 2c2 7 14 6 15 20"/>',
  huerto: '<path stroke="#7a5a3c" stroke-width="2.400" d="M3 20h18M4 16h16"/><path stroke="#9cc25a" stroke-width="2" d="M7 16V7M12 16V5M17 16V7"/><path fill="#e9c860" d="M5.500 9c0-4 3-4 3 0zM10.500 7c0-5 3-5 3 0zM15.500 9c0-4 3-4 3 0z"/>',
  trampas: '<path stroke="#6a4c33" stroke-width="2.400" d="M5 21V8c0-5 9-5 11 0"/><path stroke="#d8c48a" stroke-width="1.800" d="M16 8v3a4 4 0 1 1-.01 0"/>',
  secadero: '<path stroke="#6a4c33" stroke-width="2.200" d="M4 21L6 4M20 21L18 4M4 6h16M5 12h14"/><path fill="#b0523c" d="M7 6h2.500v5H7zM11 6h2.500v6H11zM15 6h2.500v4H15zM8.500 12H11v5H8.500zM13.500 12H16v5h-2.500z"/>',
  granero: '<path fill="#b5a55a" d="M12 2L3 9h18z"/><path fill="#c2a55c" d="M5 9h14v8H5z"/><path stroke="#6a4c33" stroke-width="2.200" d="M7 17v5M17 17v5M4 17h16"/>',
  lenera: '<path fill="#b5a55a" d="M2 9L20 3l2 3L4 12z"/><g fill="#8a5a3a"><circle cx="7" cy="19" r="2.500"/><circle cx="12.500" cy="19" r="2.500"/><circle cx="18" cy="19" r="2.500"/><circle cx="9.700" cy="14.700" r="2.500"/><circle cx="15.200" cy="14.700" r="2.500"/></g>',
  cantera: '<path fill="#a39a8c" d="M2 20l3-12 7-4 8 5 2 11z"/><path fill="#5a5048" d="M7 20l2-7 6-1 2 8z"/><path stroke="#fff5" stroke-width="1.400" d="M5 8l6 2 9-1"/>',
  tumba: '<ellipse cx="12" cy="16" rx="9" ry="4.500" fill="#7a5a3c"/><g fill="#b5aa9a"><circle cx="7" cy="15" r="2.500"/><circle cx="12" cy="13" r="3"/><circle cx="17" cy="15" r="2.500"/><circle cx="12" cy="17.500" r="2.500"/></g>',
};
export const iconoLugar = (t: TipoLugar) => `<svg viewBox="0 0 24 24" class="cosa" aria-hidden="true">${LUGAR_ICONO[t]}</svg>`;

export function iconoObjeto(o: Objeto, cat: Catalogo): string {
  const color = (rol: string) => cat.materiales.get((o.piezas.find((p) => p.rol === rol) ?? o.piezas[0]).material)!.color;
  const d = DIBUJOS[cat.objetos.get(o.def)!.forma]
    .replaceAll('"A"', `"${claro(o.piezas.some((p) => p.rol === 'cabeza') ? color('cabeza') : color('cuerpo'))}"`)
    .replaceAll('"B"', `"${claro(color('mango'))}"`).replaceAll('"C"', `"${claro(color('atadura'))}"`);
  return `<svg viewBox="0 0 24 24" class="cosa" aria-hidden="true">${d}</svg>`;
}
/** Los materiales casi negros se perderían sobre el fondo oscuro. */
function claro(h: string): string {
  const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const k = Math.max(0, 105 - (v[0] + v[1] + v[2]) / 3);
  return `rgb(${v.map((x) => Math.min(255, Math.round(x * 1.12 + k))).join()})`;
}
export const siluetaForma = (f: FormaObjeto) =>
  `<svg viewBox="0 0 24 24" class="cosa" aria-hidden="true">${DIBUJOS[f].replace(/"[ABC]"/g, '"#ffffff3d"')}</svg>`;

export const TRAZOS = {
  coger: 'M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-1V5a1.5 1.5 0 0 1 3 0v6m0-4a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6c-3 0-4-1.500-6-5l-1.200-2.200a1.500 1.500 0 0 1 2.600-1.500L8 13.500',
  golpear: 'M14 4l6 6-3 3-6-6zM12.500 9.500L4 18l2 2 8.500-8.500M4 7l2 1M8 3l.5 2M3 12h2',
  lanzar: 'M4 20L17 7M21 3l-2 6-4-4zM4 12l3-3M12 20l3-3',
  cortar: 'M4 20l7-7M10 12L19 3c2 5-1 9-7 11z',
  agua: 'M12 4c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0C6 11.500 8 9 12 4z',
  fuego: 'M12 3c1 4 6 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 2 3 1-2 1-4 1-7z',
  dormir: 'M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10zM15 4h5l-5 5h5',
  pesca: 'M2.500 12c3-5.500 9.500-6.500 14-1.500L21 7c-.8 3.400-.8 6.600 0 10l-4.500-3.500C12 18.500 5.500 17.500 2.500 12zM7 11v.1',
  guardar: 'M4 9h16l-1.500 11h-13zM3 9l2.500-4h13L21 9M12 11.500v5M9.500 14.500l2.500 2.500 2.500-2.500',
  comer: 'M12 8c-3-3-8-1-8 4 0 4 3 8 5.500 8 1 0 1.500-.5 2.500-.5s1.500.5 2.500.5C17 20 20 16 20 12c0-5-5-7-8-4zM12 8c0-2 1-4 3-5',
  soltar: 'M12 3v11M7 10l5 5 5-5M4 20h16',
  descansar: 'M4 19h16M7 19v-5h6l3 5M9 6.500a2 2 0 1 0 .01 0M9 10v4',
  levantarse: 'M12 4.500a2 2 0 1 0 .01 0M12 9v6l-3 6M12 15l3 6M8 12l4-2 4 2',
  soltarse: 'M12 4v14M7 13l5 5 5-5',
  otear: 'M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6M12 9.500a2.500 2.500 0 1 0 .01 0',
};

export const VITALES = {
  salud: { nombre: 'Salud', color: '#ef6a5a', trazo: 'M12 20C4 14 3 10 4 7.500 5.500 4 10 4 12 8c2-4 6.500-4 8-.500 1 2.500 0 6.500-8 12.500z' },
  comida: { nombre: 'Comida', color: '#f0a04a', trazo: 'M9 15l-5 5M8 16C5 11 8 4 14 4c4 0 6 2 6 6 0 6-7 9-12 6z' },
  agua: { nombre: 'Agua', color: '#63bce8', trazo: 'M12 4c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0C6 11.500 8 9 12 4z' },
  calor: { nombre: 'Calor', color: '#ffd35a', trazo: 'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0zM12 9v8' },
};

export const MARCAS: Record<TipoMarca, { nombre: string; color: string; trazo: string }> = {
  campamento: { nombre: 'Campamento', color: '#e07a3f', trazo: 'M12 5L4 19h16zM12 12l-3 7h6z' },
  piedra: { nombre: 'Piedra', color: '#b9b1a6', trazo: 'M5 16l2-7 6-3 5 3 1 7-5 2z' },
  comida: { nombre: 'Comida', color: '#9cc25a', trazo: 'M12 20C5 16 5 9 12 4c7 5 7 12 0 16zM12 20V9' },
  agua: { nombre: 'Agua', color: '#63b4d8', trazo: 'M12 4c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0C6 11.500 8 9 12 4z' },
  peligro: { nombre: 'Peligro', color: '#e2574c', trazo: 'M12 4l9 16H3zM12 10v5M12 17.500v.1' },
};
/** Iconos y colores de la guía: lo urgente toma el color de su medidor. */
export const GUIA: Record<string, { trazo: string; color?: string }> = {
  peligro: { trazo: MARCAS.peligro.trazo, color: '#ff5a48' }, salud: VITALES.salud, calor: VITALES.calor, agua: VITALES.agua, comida: VITALES.comida,
  dormir: { trazo: TRAZOS.dormir, color: '#b6a2f0' }, fuego: { trazo: TRAZOS.fuego, color: '#ff9a4a' }, humo: { trazo: 'M9 21c-4-3 3-5 0-9s2-5 1-9M15 21c-3-3 3-5 0-8s2-4 1-7', color: '#e6e0d6' },
  andar: { trazo: 'M13 4a1.8 1.8 0 1 0 .01 0M12.500 8l-1 6 3.500 3 1 4M11.500 14L8 20M12.500 8L8 10.500l-.5 3M13 9l2.500 3 3 .5' },
  campamento: { trazo: MARCAS.campamento.trazo }, coger: { trazo: TRAZOS.coger }, golpear: { trazo: TRAZOS.golpear }, lanzar: { trazo: TRAZOS.lanzar },
  pesca: { trazo: TRAZOS.pesca, color: '#63bce8' }, guardar: { trazo: TRAZOS.guardar },
  cortar: { trazo: TRAZOS.cortar }, comer: { trazo: TRAZOS.comer }, otear: { trazo: TRAZOS.otear }, hecho: { trazo: 'M5 13l5 5L19 7', color: '#9cc25a' },
};
export const colorDe = (icono: string) => GUIA[icono]?.color ?? '#ffc65a';
export const trazo = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

/** Retrato sencillo de un animal con sus colores y sus cuernos. */
export function iconoAnimal(d: AnimalDef): string {
  const f = d.forma;
  if (f.ave) return `<svg viewBox="0 0 24 24" class="cosa" aria-hidden="true"><path stroke="${claro(f.colorCuerno)}" stroke-width="2" d="M9 17l-1 6M13 17l1 6M14 13C19 11 14 6 17 3"/><ellipse cx="10.500" cy="14" rx="7" ry="4.500" fill="${claro(f.lomo)}"/><ellipse cx="4" cy="13" rx="2.500" ry="2" fill="#fff6e8"/><circle cx="17.500" cy="3.500" r="2.200" fill="${claro(f.colorCuerno)}"/><path fill="#c98a4a" d="M19 2.800l4 1.200-4 1z"/></svg>`;
  const larga = f.orejas > 2;
  const cuernos = {
    ninguno: '', lira: '<path stroke="K" stroke-width="1.800" d="M9.500 7C8 5 9 3 8.500 1M14.500 7c1.500-2 .5-4 1-6"/>',
    sable: '<path stroke="K" stroke-width="2.200" d="M9.500 7C8 4 5 2 2.500 3M14.500 7c1.500-3 4.500-5 7-4"/>',
    caracol: '<path stroke="K" stroke-width="2.600" d="M8.500 7C4 4 1.500 8 3 11s4 1 3.500-1M15.500 7C20 4 22.500 8 21 11s-4 1-3.500-1"/>',
    toro: '<path stroke="K" stroke-width="2.400" d="M8.500 7C4 8 2 5 3 1.500M15.500 7C20 8 22 5 21 1.500"/>',
    colmillos: '',
    recto: '<path stroke="K" stroke-width="1.800" d="M10 7L7 0M14 7l3-7"/>',
    astas: '<path stroke="K" stroke-width="1.700" d="M9.500 7L6 3V0M7 4L3 4M14.500 7L18 3V0M17 4l4 0"/>',
    palas: '<path stroke="K" stroke-width="1.800" d="M9.500 7L7 4M14.500 7L17 4"/><path fill="K" d="M8 5L2 4l1-4 3 2 1-2zM16 5l6-1-1-4-3 2-1-2z"/>',
  }[f.cuernos];
  const orejas = larga ? '<ellipse cx="9" cy="5" rx="1.700" ry="5"/><ellipse cx="15" cy="5" rx="1.700" ry="5"/>' : d.caracter === 'caza' || f.cola === 'pincel' ? '<path d="M6 9l0-6 5 4zM18 9l0-6-5 4z"/>' : '<ellipse cx="5" cy="10" rx="3" ry="1.700"/><ellipse cx="19" cy="10" rx="3" ry="1.700"/>';
  return `<svg viewBox="0 0 24 24" class="cosa" aria-hidden="true"><g fill="${claro(f.lomo)}">${orejas}<ellipse cx="12" cy="12.500" rx="6.500" ry="7"/></g><ellipse cx="12" cy="17.500" rx="4" ry="4.300" fill="${claro(f.vientre)}"/>${f.cuernos === 'colmillos' ? '<path stroke="#fff3d8" stroke-width="1.800" d="M8 19l-1-3M16 19l1-3"/>' : ''}<ellipse cx="12" cy="16.500" rx="1.800" ry="1.200" fill="#221a16"/><circle cx="9" cy="11.500" r="1.200" fill="#221a16"/><circle cx="15" cy="11.500" r="1.200" fill="#221a16"/>${cuernos.replaceAll('"K"', `"${claro(f.colorCuerno)}"`)}</svg>`;
}

/** Los grupos de la hoja de fabricar. */
export const PARAS: Record<'ya' | Para, { nombre: string; trazo: string }> = {
  ya: { nombre: 'Puedo', trazo: 'M5 13l5 5L19 7' },
  herramientas: { nombre: 'Útiles', trazo: TRAZOS.golpear },
  comida: { nombre: 'Comida', trazo: TRAZOS.comer },
  llevar: { nombre: 'Llevar', trazo: 'M6 10a6 6 0 0 1 12 0v9a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 6 19zM9 14h6v3H9z' },
  campamento: { nombre: 'Casa', trazo: MARCAS.campamento.trazo },
};
export const iconoPez = (d: PezDef) => `<svg viewBox="0 0 24 24" class="cosa" aria-hidden="true">${DIBUJOS.pez.replace('"A"', `"${claro(d.lomo)}"`)}</svg>`;
