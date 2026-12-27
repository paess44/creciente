import type { DatosMotor } from '../../sim/motor/tipos';
import { zonaEn } from '../../sim/motor/zonas';
import info from './epoca.json';
import mapa from './mapa/mapa.json';
import datos from './motor.json';

/** Lo que el motor del mundo necesita saber de esta época. Las tribus empiezan donde las pone el mapa. */
export const motorCreciente = {
  ...datos, anioInicial: info.anioInicial,
  tribus: datos.tribus.map((t) => { const m = mapa.tribus.find((q) => q.id === t.id)!; return { ...t, zona: zonaEn(m.x, m.z) }; }),
} as unknown as DatosMotor;
