import type { Epoca } from '../../sim/datos/tipos';
import info from './epoca.json';
import mundo from './mundo.json';
import biomas from './biomas.json';
import flora from './flora.json';
import rocas from './rocas.json';
import sueltos from './sueltos.json';
import lejanas from './lejanas.json';
import materiales from './materiales.json';
import objetos from './objetos.json';
import tecnicas from './tecnicas.json';
import animales from './animales.json';
import peces from './peces.json';
import guia from './guia.json';
import ingenio from './ingenio.json';
import tribu from './tribu.json';
import trato from './trato.json';
import aprender from './aprender.json';
import vecinos from './pueblos.json';
import fuentes from './fuentes.json';

// El JSON llega con tipos más anchos (string en vez de uniones). `validarEpoca`
// comprueba el contenido en los tests.
export const crecienteFertil = {
  info, mundo, biomas, flora, rocas, sueltos, lejanas, materiales, objetos, tecnicas, animales, peces, fuentes, guia, tribu, ingenio, trato, aprender, vecinos,
} as unknown as Epoca;
