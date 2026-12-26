import type { Cronologia } from '../../../sim/cronologia';
import fuentesJuego from '../fuentes.json';
import esquema from './esquema.json';
import etapa1 from './etapa-1.json';
import etapa2 from './etapa-2.json';
import etapas from './etapas.json';
import fuentes from './fuentes.json';
import recursos from './recursos.json';

/** Todavía no lo usa el juego: es la guía de lo que se irá programando. */
export const cronologia = { etapas, recursos, fichas: [...etapa1, ...etapa2, ...esquema], fuentes: [...fuentesJuego, ...fuentes] } as unknown as Cronologia;
