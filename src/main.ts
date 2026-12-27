import { usarEstilo } from './render/figura';
import './ui/estilo.css';
import { NoToneMapping, WebGLRenderer } from 'three';
import { EPOCA_INICIAL } from './epocas';
import { cargarAtlas } from './epocas/creciente-fertil/mapa/cargar';
import type { Atlas } from './sim/mundo/real/atlas';
import { Entrada } from './entrada/entrada';
import { Almacen, type Cajon } from './guardado/almacen';
import { aTexto, deTexto, type Partida } from './guardado/partida';
import { Juego } from './juego';
import type { NivelCalidad } from './render/calidad';
import type { NombreEstilo } from './render/vestuario';
import type { Opcion, Suceso } from './sim/faena';
import { claveDe } from './sim/objetos/mochila';
import { hashTexto } from './sim/nucleo/azar';
import { colorDe, GUIA, iconoObjeto, MARCAS, TRAZOS, trazo, VITALES } from './ui/iconos';
import { AltaUI } from './ui/alta';
import { AsuntoUI } from './ui/asunto';
import { PedirUI } from './ui/pedir';
import { SaltoUI } from './ui/salto';
import { TribuUI } from './ui/tribu';
import { MapaUI } from './ui/mapa';
import { Medidor } from './ui/medidor';
import { MochilaUI, type Hoja } from './ui/mochila';
import { Sonido } from './ui/sonido';
import { guardarOpciones, leerOpciones } from './ui/opciones';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const op = leerOpciones();
// Ya no se entra en la gente: la vista de antes queda solo para comparar, con ?vista-antes en la dirección.
op.vista = new URLSearchParams(location.search).has('vista-antes') ? 'persona' : 'alta';

// ── Almacenamiento ──────────────────────────────────────────────────────────
const memoria = new Map<string, string>();
const cajon: Cajon = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return memoria.get(k) ?? null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { memoria.set(k, v); throw new Error('sin almacenamiento'); } },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { memoria.delete(k); } },
};
const almacen = new Almacen(cajon);

// ── Motor gráfico ───────────────────────────────────────────────────────────
const lienzo = $<HTMLCanvasElement>('lienzo');
let gl: WebGLRenderer;
try {
  gl = new WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance', stencil: false });
} catch (e) {
  $('lema').textContent = 'Este navegador no puede dibujar en 3D (falta WebGL 2). Prueba con Chrome actualizado.';
  $('b-empezar').hidden = true;
  throw e;
}
gl.toneMapping = NoToneMapping;
gl.info.autoReset = true;
lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); guardar(); });

usarEstilo(new URLSearchParams(location.search).get('estilo') ?? op.estilo);
let juego: Juego;
let mapa: MapaUI;
let bolsa: MochilaUI;
const sonido = new Sonido();
let ultimaIdea = '';
let empezado = false;
let enMarcha = false;
const entrada = new Entrada($('zona'), { zurdo: op.zurdo, radio: 62 * op.tamano }, () => juego.agacharse(), () => accionPrincipal());

type Son = 'toca' | 'va' | 'no' | 'hecho' | 'peligro' | 'nuevo' | 'gran' | 'pregunta' | 'urge';
function suena(q: Son): void {
  if (q === 'toca') sonido.coge();
  else if (q === 'no') sonido.falla();
  else if (q === 'peligro') { sonido.duele(); navigator.vibrate?.(60); }
  else if (q === 'nuevo' || q === 'gran') { sonido.descubre(); navigator.vibrate?.([20, 40, 30]); }
  else if (q === 'urge') { sonido.aulla(); navigator.vibrate?.([60, 60, 60]); }
  else sonido.apunta();
}
/** Una sola cosa abierta a la vez: abrir una cierra las demás. */
const alta = new AltaUI({ avisar: (t, ms) => avisar(t, ms), suena, pedir: (o) => pedir.abrir(o), caceria: () => tribuUI.abrir('cazar'), ficha: (p) => tribuUI.ficha(p) });
const tribuUI = new TribuUI({
  avisar: (t, ms) => avisar(t, ms), suena,
  enMapa: (titulo, alElegir) => {
    abrirMapa(true);
    mapa.elegir = (d) => { cerrarPaneles(); reanudar(); alElegir(d); };
    $('pide-mapa').textContent = titulo;
    $('mapa').classList.add('elige');
  },
  verA: (p) => alta.elegir(p, 14),
  cuaderno: () => abrirCuaderno(),
  alAbrir: () => { alta.cerrar(); pedir.cerrar(); },
  guardar: () => guardar(),
  leyendo: () => alta.abiertaAhora,
  ocupado: () => pregunta.abierta || pedir.abierto || saltoUI.abierto || ventana(),
});
const pedir = new PedirUI({
  avisar: (t, ms) => avisar(t, ms), suena,
  alAbrir: () => { alta.cerrar(); tribuUI.cerrar(); $('mandos').classList.add('tapado'); },
  alCerrar: () => $('mandos').classList.remove('tapado'),
});
const pregunta = new AsuntoUI({
  suena,
  alAbrir: () => { alta.cerrar(); alta.entrada.soltarTodo(); tribuUI.cerrar(); pedir.cerrar(); $('mandos').classList.add('tapado'); },
  alCerrar: () => { $('mandos').classList.remove('tapado'); reanudar(); guardar(); },
});
const saltoUI = new SaltoUI({
  suena, avisar: (t, ms) => avisar(t, ms),
  alAbrir: () => { alta.cerrar(); alta.entrada.soltarTodo(); tribuUI.cerrar(); tribuUI.callar(); pedir.cerrar(); $('mandos').classList.add('tapado'); },
  alCerrar: () => { $('mandos').classList.remove('tapado'); reanudar(); guardar(); },
});
$('zona-alta').addEventListener('pointerdown', () => saltoUI.recoger());
/** Hay algo a toda pantalla que manda sobre lo demás. */
const ventana = (): boolean => ['mapa', 'menu', 'dialogo', 'bolsa'].some((id) => !$(id).hidden) || $('velo').classList.contains('ver');
/** El juego sigue, salvo que alguien espere respuesta. */
function reanudar(): void { juego.pausado = tribuUI.tratando || pregunta.abierta || saltoUI.abierto; }
alta.alSalir = () => { entrada.soltarTodo(); cerrarOpcionesAccion(); cerrarPaneles(); };

/** Las partidas nuevas van en el mapa real; las de antes, en el suyo. */
let turno = 0;
async function arrancar(semilla: number, partida?: Partida): Promise<void> {
  const mio = ++turno;
  empezado = false;
  $('portada').hidden = false;
  $('portada').classList.remove('fuera');
  $('mandos').hidden = true;
  let atlas: Atlas | undefined;
  if ((partida?.tierra ?? 'real') === 'real') {
    $('lema').textContent = 'Desplegando el mapa…';
    try {
      atlas = await cargarAtlas();
    } catch {
      if (mio === turno) $('lema').textContent = 'No se ha podido abrir el mapa. Actualiza el navegador o comprueba la conexión y vuelve a entrar.';
      return;
    }
    if (mio !== turno) return;
  }
  juego?.liberar();
  juego = new Juego(gl, op, partida?.epoca ?? EPOCA_INICIAL, semilla, partida, atlas);
  if (new URLSearchParams(location.search).has('depurar')) (window as unknown as { juego: Juego }).juego = juego;
  juego.alSuceso = contar;
  alta.poner(juego);
  tribuUI.poner(juego);
  saltoUI.poner(juego);
  pedir.poner(juego);
  pregunta.poner(juego);
  juego.ocupado = () => ({ ventana: ventana() || tribuUI.tratando || pregunta.abierta, mira: tribuUI.abierto || pedir.abierto || alta.abiertaAhora });
  juego.alAprender = (n) => {
    if (n.que === 'aviso') { tribuUI.noticia(n.titulo, n.texto); return; }
    sonido.apunta();
    apuntar(trazo(GUIA.hecho.trazo), `Hecho: ${n.paso.haz.charAt(0).toLowerCase()}${n.paso.haz.slice(1)}`);
    if (n.que === 'capitulo') tribuUI.noticia('Capítulo terminado', `Ahora: ${n.capitulo.charAt(0).toLowerCase()}${n.capitulo.slice(1)}.`, true);
    else if (n.que === 'fin') tribuUI.noticia('Guía terminada', 'Ya sabes llevar a la tribu. Lo demás es cosa vuestra. Puedes repasar en Menú, Guía.', true);
  };
  juego.alFaenar = (f, lejos) => {
    if (lejos > 45) return;
    if (f.que === 'cae') sonido.cae();
    else if (f.que === 'da') sonido.hiere();
    else if (f.blanco.elemento.modelo === 'penasco' || f.blanco.elemento.modelo === 'aguja' || f.blanco.elemento.modelo === 'canto') sonido.piedra(); else sonido.madera();
  };
  mapa = new MapaUI(juego, $<HTMLCanvasElement>('mini'), $<HTMLCanvasElement>('plano'));
  bolsa = new MochilaUI(juego, $('bolsa'), avisar, (r) => {
    if (!r.bien) sonido.falla();
    else if (r.nueva) { sonido.descubre(); navigator.vibrate?.([20, 40, 30]); }
  }, plegar, cerrarPaneles);
  cerrarPaneles();
  ultimaIdea = consejoVisto = '';
  $('b-nueva').hidden = !partida;
  $('lema').textContent = partida
    ? `Día ${juego.reloj.diaDelAnio} del año ${juego.reloj.anio + 1}, ${juego.reloj.texto()}. Sigues donde lo dejaste${juego.tierra === 'antigua' ? ', en el mapa de siempre. El mapa real se estrena en las partidas nuevas' : ''}.`
    : '10.000 a. C. Un río, un bosque y todo por aprender.';
  pintarOpciones();
  if (!enMarcha) { enMarcha = true; requestAnimationFrame(bucle); }
}

const semillaAlAzar = () => Math.floor(Math.random() * 1e6);
const previa = almacen.cargar();
void arrancar(previa?.semilla ?? 77, previa ?? undefined);
/** Una partida de antes se abre con el juego nuevo solo después de avisar y con su copia hecha. */
function avisarCambio(): void {
  const v = almacen.venia;
  if (!v) return;
  dialogo('Tu partida es de antes', [
    ...(v.version < 9 ? ['Ahora mandas tocando las cosas, la tribu te pregunta y ya no se entra dentro de nadie. Lo que cada cual llevaba encima pasa a los cestos.'] : []),
    'La gente ahora cumple años: con el tiempo nace y muere gente, siempre con aviso. Tienen ideas cuando algo falta, y los días pasan el doble de deprisa. Tu gente, tu campamento y lo guardado siguen igual.',
    v.copiada ? 'Hay una copia de cómo estaba, por si quieres volver: Menú, Partida, Otras partidas.' : 'Aquí no cabe una copia automática. Guárdala en un archivo antes de seguir.',
  ], [
    { texto: 'Guardar en un archivo', hacer: () => { descargar(v.texto, 'creciente-antes'); return false; } },
    { texto: 'Seguir con ella', principal: true },
  ]);
}
navigator.storage?.persist?.().catch(() => {});

// ── Guardado ────────────────────────────────────────────────────────────────
function guardar(): void {
  if (!juego || !empezado) return;
  const bien = almacen.guardar(juego.partida());
  $('guardado').textContent = bien ? 'Guardada en este dispositivo.' : 'No se ha podido guardar aquí. Guarda una copia en un archivo para no perderla.';
}
setInterval(() => { if (juego && !juego.pausado) guardar(); }, 5000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    guardar();
    entrada.soltarTodo();
    alta.entrada.soltarTodo();
    if (empezado && !juego.pausado) abrirMenu();
  } else if (empezado) void mantenerDespierto();
});
addEventListener('pagehide', guardar);
addEventListener('freeze', guardar);

// ── Pantalla ────────────────────────────────────────────────────────────────
addEventListener('resize', () => { juego?.redimensionar(); medirBotones(); if (!$('mapa').hidden) mapa.pintar(); });
/** Instalado ya ocupa toda la pantalla y no hace falta pedirla. */
const yaCompleta = (): boolean => !!document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches;
async function pantallaCompleta(): Promise<void> {
  try {
    if (!yaCompleta()) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch { sinPantalla = true; }
  pintarPantalla();
  // Que no deje fijar el giro no impide jugar a pantalla completa.
  try { await (screen.orientation as unknown as { lock(o: string): Promise<void> }).lock('landscape'); } catch { /* se gira a mano */ }
}
let sinPantalla = !document.fullscreenEnabled;
function pintarPantalla(): void {
  const ya = yaCompleta(), no = sinPantalla && !ya;
  $('b-completa').hidden = ya || no;
  $('b-girar').hidden = ya || no;
  $('b-pantalla').hidden = no || (ya && !document.fullscreenElement);
  $('b-pantalla').textContent = ya ? 'Salir de pantalla completa' : 'Pantalla completa';
  $('sin-pantalla').hidden = !no;
}
document.addEventListener('fullscreenchange', () => { pintarPantalla(); juego.redimensionar(); medirBotones(); });
let despierto: unknown = null;
async function mantenerDespierto(): Promise<void> {
  try {
    despierto = await (navigator as unknown as { wakeLock?: { request(t: string): Promise<unknown> } }).wakeLock?.request('screen');
  } catch { despierto = null; }
  void despierto;
}

// ── Portada y menú ──────────────────────────────────────────────────────────
$('b-empezar').onclick = () => {
  void pantallaCompleta();
  void mantenerDespierto();
  sonido.despertar();
  $('portada').classList.add('fuera');
  setTimeout(() => { $('portada').hidden = empezado; }, 500);
  $('mandos').hidden = false;
  empezado = true;
  juego.pausado = false;
  entrada.soltarTodo();
  alta.entrada.soltarTodo();
};
function abrirMenu(): void {
  tribuUI.cerrar();
  pedir.cerrar();
  alta.cerrar();
  juego.pausado = true;
  entrada.soltarTodo();
  cerrarOpcionesAccion();
  cerrarPaneles();
  guardar();
  $<HTMLInputElement>('d-hora').value = String(juego.reloj.fraccion);
  pintarGuia();
  $('b-antes').hidden = !almacen.anteriores.length && !almacen.apartada;
  $('menu').hidden = false;
}
/** Los mandos de la guía van con la partida, no con el dispositivo. */
function pintarGuia(): void {
  const a = juego.aprende, p = a.paso;
  $<HTMLInputElement>('g-activa').checked = a.g.activa;
  $('g-voy').textContent = !a.g.activa ? 'Apagada.' : p ? `Ahora: ${p.haz.charAt(0).toLowerCase()}${p.haz.slice(1)}. ${p.texto}` : 'Terminada.';
  $('g-saltar').hidden = !p;
  $('g-ayuda').innerHTML = a.def.ayuda.map((q) => `<details><summary>${q.titulo}</summary><ul>${q.puntos.map((x) => `<li>${x}</li>`).join('')}</ul></details>`).join('');
}
$<HTMLInputElement>('g-activa').onchange = (e) => { juego.aprende.g.activa = (e.target as HTMLInputElement).checked; pintarGuia(); };
$('g-saltar').onclick = () => { juego.aprende.saltar(); pintarGuia(); };
$('g-repetir').onclick = () => { juego.aprende.repetir(); pintarGuia(); };
$('g-ver').onclick = () => { $('b-seguir').click(); tribuUI.abrir('guia'); };
$('g-cuaderno').onclick = () => { $('b-seguir').click(); abrirCuaderno(); };
function verPagina(p: string): void {
  $('menu').querySelectorAll<HTMLElement>('.pagina').forEach((x) => { x.hidden = x.dataset.p !== p; });
  $('menu').querySelectorAll<HTMLElement>('.pestanas button').forEach((x) => x.classList.toggle('activo', x.dataset.p === p));
  $('menu').querySelector('.hoja')!.scrollTop = 0;
}
$('menu').querySelectorAll<HTMLElement>('.pestanas button').forEach((b) => { b.onclick = () => verPagina(b.dataset.p!); });
verPagina('partida');
$('b-menu').onclick = abrirMenu;
$('b-seguir').onclick = () => {
  $('menu').hidden = true;
  reanudar();
  if (matchMedia('(pointer: coarse)').matches) void pantallaCompleta();
};
$('b-pantalla').onclick = () => (document.fullscreenElement ? void document.exitFullscreen() : void pantallaCompleta());
$('b-completa').onclick = $('b-girar').onclick = () => void pantallaCompleta();
pintarPantalla();
$('b-vertical').onclick = () => document.body.classList.add('vertical');

/** En pantallas estrechas los botones no pisan la barra rápida; en las bajas (dentro de otra app), dejan ver el juego. */
function medirBotones(): void {
  const t = Math.min(op.tamano, Math.max(0.8, innerWidth / 640), Math.max(0.8, innerHeight / 320));
  document.documentElement.style.setProperty('--t', t.toFixed(3));
  entrada.cambiar({ zurdo: op.zurdo, radio: 62 * t });
}
function aplicar(): void {
  guardarOpciones(op);
  document.body.classList.toggle('zurdo', op.zurdo);
  medirBotones();
  sonido.activo = op.sonido;
  $('depuracion').hidden = !op.depuracion;
  $('taller').hidden = !op.depuracion;
  alta.enAlta = op.vista === 'alta';
  document.body.classList.toggle('sin-guia', op.vista === 'alta');
  $('o-calidad').querySelectorAll('button').forEach((b) => b.classList.toggle('activo', b.dataset.v === op.calidad));
  $('o-estilo').querySelectorAll('button').forEach((b) => b.classList.toggle('activo', b.dataset.v === op.estilo));
}
$<HTMLInputElement>('o-tamano').oninput = (e) => { op.tamano = Number((e.target as HTMLInputElement).value); aplicar(); };
for (const k of ['zurdo', 'depuracion', 'sonido'] as const) {
  $<HTMLInputElement>(`o-${k}`).onchange = (e) => { op[k] = (e.target as HTMLInputElement).checked; aplicar(); };
}
$('o-calidad').onclick = (e) => {
  const v = (e.target as HTMLElement).dataset.v as NivelCalidad | undefined;
  if (!v) return;
  op.calidad = v;
  juego.ritmo.escala = 1;
  juego.aplicarOpciones(op);
  aplicar();
};
$('o-estilo').onclick = (e) => {
  const v = (e.target as HTMLElement).dataset.v as NombreEstilo | undefined;
  if (!v || v === op.estilo) return;
  op.estilo = v;
  usarEstilo(v);
  juego.revestir();
  aplicar();
};
function pintarOpciones(): void {
  $<HTMLInputElement>('o-tamano').value = String(op.tamano);
  for (const k of ['zurdo', 'depuracion', 'sonido'] as const) $<HTMLInputElement>(`o-${k}`).checked = op[k];
  aplicar();
  const caja = $('d-viajes');
  caja.replaceChildren();
  const m = juego.epoca.mundo;
  const sitios: [string, number, number][] = [
    ['Inicio', m.inicio.x, m.inicio.z],
    juego.tierra === 'real' ? ['Marisma', 3900, 3150] : ['Marisma', m.marisma.x + m.marisma.radio * 0.55, m.marisma.z - m.marisma.radio * 0.55],
    ...m.hitos.map((h): [string, number, number] => {
      const c = juego.gen.colocados.find((q) => q.hito === h.id);
      const g = c && h.tipo === 'cueva' ? c.giro : 0.6;
      const lejos = 'radio' in h ? h.radio * 1.15 : 14;
      return [h.nombre, (c?.x ?? h.x) + Math.sin(g) * lejos, (c?.z ?? h.z) + Math.cos(g) * lejos];
    }),
  ];
  for (const [nombre, x, z] of sitios) {
    const b = document.createElement('button');
    b.textContent = nombre;
    b.onclick = () => { juego.viajar(x, z); $('menu').hidden = true; reanudar(); };
    caja.append(b);
  }
}
$<HTMLInputElement>('d-hora').oninput = (e) => { juego.reloj.fraccion = Number((e.target as HTMLInputElement).value); };

// ── Diálogos ────────────────────────────────────────────────────────────────
interface Boton { texto: string; principal?: boolean; hacer?: () => void | boolean }
function dialogo(titulo: string, cuerpo: (HTMLElement | string)[], botones: Boton[]): void {
  const h = $('dialogo').querySelector('.hoja')!;
  const t = document.createElement('h2');
  t.textContent = titulo;
  const pie = document.createElement('div');
  pie.className = 'pie';
  for (const b of botones) {
    const e = document.createElement('button');
    e.textContent = b.texto;
    if (b.principal) e.className = 'principal';
    e.onclick = () => { if (b.hacer?.() !== false) $('dialogo').hidden = true; };
    pie.append(e);
  }
  h.replaceChildren(t, ...cuerpo.map((c) => {
    if (typeof c !== 'string') return c;
    const p = document.createElement('p');
    p.textContent = c;
    return p;
  }), pie);
  $('dialogo').hidden = false;
}
function mundoNuevo(): void {
  const s = document.createElement('input');
  s.type = 'text';
  s.value = String(semillaAlAzar());
  s.setAttribute('aria-label', 'Semilla');
  s.autocomplete = 'off';
  dialogo('Mundo nuevo', ['Se juega en el mapa real del Creciente Fértil. La semilla decide los detalles: árboles, rocas y animales. La partida de ahora se guarda aparte: puedes volver a ella en Menú, Partida, Otras partidas.', s], [
    { texto: 'Cancelar' },
    { texto: 'Crear mundo', principal: true, hacer: () => {
      const v = s.value.trim();
      const actual = empezado ? juego.partida() : almacen.cargar();
      if (actual && !almacen.apartar(actual)) { avisar('No queda sitio para guardar aparte la partida de ahora. Guarda antes una copia en un archivo.', 4200); return; }
      almacen.borrar();
      $('menu').hidden = true;
      void arrancar(/^\d{1,9}$/.test(v) ? Number(v) : hashTexto(v || String(semillaAlAzar())));
    } },
  ]);
}
$('b-nueva').onclick = $('b-nueva2').onclick = mundoNuevo;

function descargar(texto: string, nombre: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  a.download = `${nombre}-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$('b-exportar').onclick = () => {
  const texto = aTexto(juego.partida());
  const area = document.createElement('textarea');
  area.readOnly = true;
  area.value = texto;
  dialogo('Guardar una copia', ['Guarda el archivo o copia el texto. Con cualquiera de los dos puedes recuperarla en otro dispositivo.', area], [
    { texto: 'Cerrar' },
    { texto: 'Copiar texto', hacer: () => {
      navigator.clipboard?.writeText(texto).then(() => avisar('Copiada'), () => area.select());
      if (!navigator.clipboard) area.select();
      return false;
    } },
    { texto: 'Guardar archivo', principal: true, hacer: () => { descargar(texto, 'creciente'); return false; } },
  ]);
};
function importar(texto: string): boolean {
  try {
    const p = deTexto(texto);
    $('menu').hidden = true;
    $('dialogo').hidden = true;
    void arrancar(p.semilla, p);
    almacen.guardar({ ...p, guardada: new Date().toISOString() });
    return true;
  } catch (e) {
    dialogo('No se ha podido importar', [(e as Error).message, 'Tu partida actual sigue intacta.'], [{ texto: 'Entendido', principal: true }]);
    return false;
  }
}
/** Cambia la partida de ahora por la que se dejó aparte, y al revés. */
function volverALaApartada(): boolean {
  const otra = almacen.apartada;
  if (!otra) return false;
  if (!almacen.apartar(juego.partida())) { avisar('No queda sitio para cambiar de partida. Guarda antes una copia en un archivo.', 4200); return false; }
  importar(aTexto(otra));
  return false;
}
const nombreDe = (p: Partida) => `día ${Math.floor(p.dias) + 1}, ${p.tierra === 'real' ? 'mapa real' : 'mapa de siempre'}`;
$('b-antes').onclick = () => dialogo('Tus otras partidas', ['La que dejaste al empezar un mundo nuevo se cambia por la de ahora, y no se pierde ninguna. Las de versiones anteriores están tal como eran antes de actualizar el juego, y sustituyen a la actual.'], [
  { texto: 'Dejarlo como está', principal: true },
  ...[almacen.apartada ?? []].flat().map((p) => ({ texto: `Volver a la que dejaste (${nombreDe(p)})`, hacer: volverALaApartada })),
  ...almacen.anteriores.slice(0, 2).map((c) => ({ texto: `Recuperar la del ${new Date(c.guardada).toLocaleDateString('es', { day: 'numeric', month: 'long' })} (versión ${c.version})`, hacer: () => { importar(c.texto); return false; } })),
]);
$('b-importar').onclick = () => {
  const area = document.createElement('textarea');
  area.placeholder = 'Pega aquí el texto de la partida…';
  dialogo('Abrir una copia', ['Sustituye a la partida actual.', area], [
    { texto: 'Cancelar' },
    { texto: 'Elegir archivo', hacer: () => { $('archivo').click(); return false; } },
    { texto: 'Usar el texto', principal: true, hacer: () => { importar(area.value); return false; } },
  ]);
};
$<HTMLInputElement>('archivo').onchange = async (e) => {
  const i = e.target as HTMLInputElement;
  const f = i.files?.[0];
  i.value = '';
  if (f) importar(await f.text());
};

avisarCambio();

// ── Botones de juego ────────────────────────────────────────────────────────
function pulsador(id: string, alPulsar: () => void, alSoltar?: () => void): void {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    b.classList.add('pulsado');
    alPulsar();
  });
  const fin = () => { if (b.classList.contains('pulsado')) { b.classList.remove('pulsado'); alSoltar?.(); } };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(t, fin);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
}
pulsador('b-saltar', () => entrada.saltar());
pulsador('b-golpear', () => juego.golpear());
pulsador('b-agachar', () => juego.agacharse());

pulsador('b-mochila', () => { if (juego.consejero.consejo?.senala === 'mochila') atenderConsejo(); else abrirBolsa(bolsa.hoja === 'guia' ? 'cosas' : undefined); });
pulsador('b-mapa', () => abrirMapa());
pulsador('vitales', () => abrirBolsa('cosas'));
$('vitales').replaceChildren(...Object.values(VITALES).map((v) => {
  const d = document.createElement('div');
  d.innerHTML = trazo(v.trazo);
  d.style.setProperty('--c', v.color);
  return d;
}));

/** Funde a negro, hace algo mientras no se ve y vuelve. */
function velo(texto: string, medio: () => void): void {
  if ($('velo').classList.contains('ver')) return;
  entrada.soltarTodo();
  cerrarOpcionesAccion();
  cerrarPaneles();
  $('velo').querySelector('p')!.textContent = texto;
  $('velo').classList.add('ver');
  juego.pausado = true;
  setTimeout(() => {
    medio();
    const espera = setInterval(() => {
      if (!juego.listo) return;
      clearInterval(espera);
      juego.pausado = !$('menu').hidden;
      guardar();
      $('velo').classList.remove('ver');
    }, 200);
  }, 1900);
}
function apuntar(html: string, texto: string): void {
  const d = document.createElement('div');
  d.innerHTML = html;
  d.append(texto);
  $('ganado').append(d);
  while ($('ganado').children.length > 4) $('ganado').firstElementChild!.remove();
  setTimeout(() => d.remove(), 2400);
}

// ── Paneles ─────────────────────────────────────────────────────────────────
/** El panel recogido mientras se trabaja: desde dónde y cuándo terminó la faena. Vuelve solo, salvo que uno se vaya. */
let recogido: { x: number; z: number; fin: number; lugar: boolean } | null = null;
function plegar(): void {
  const e = juego.personaje.e;
  cerrarPaneles();
  recogido = { x: e.x, z: e.z, fin: 0, lugar: !!juego.obra?.lugar };
}
function desplegar(): void {
  recogido = null;
  entrada.soltarTodo();
  cerrarOpcionesAccion();
  $('mandos').classList.add('tapado');
  bolsa.volver();
  apartar();
}
function pintarTrabajo(t: number): void {
  const o = juego.obra;
  $('trabajo').hidden = !o;
  $('mandos').classList.toggle('obra', !!o);
  if (o) {
    const texto = o.t.nombre + (o.veces > 1 ? ` · ${o.hechas + 1} de ${o.veces}` : '');
    if ($('trabajo').querySelector('span')!.textContent !== texto) $('trabajo').querySelector('span')!.textContent = texto;
    ($('trabajo').querySelector('i') as HTMLElement).style.transform = `scaleX(${juego.avanceObra})`;
  }
  if (!recogido) return;
  const e = juego.personaje.e;
  if (Math.hypot(e.x - recogido.x, e.z - recogido.z) > 0.5 || juego.vida.caido) { recogido = null; return; }
  if (juego.faena.ocupado) return;
  recogido.fin ||= t;
  // Un momento para ver lo que ha quedado, más si es algo grande.
  if (t - recogido.fin > (recogido.lugar ? 1100 : 450)) desplegar();
}
/** El personaje se queda a la vista en el lado libre. */
function apartar(): void {
  juego.aparte = ($('bolsa').clientWidth / innerWidth / 2) * (op.zurdo ? -1 : 1);
}
function abrirBolsa(hoja?: Hoja, tecnica?: string): void {
  recogido = null;
  entrada.soltarTodo();
  cerrarOpcionesAccion();
  $('mandos').classList.add('tapado');
  $('b-mochila').classList.remove('nuevo');
  juego.camara.oteando = false;
  bolsa.abrir(hoja, tecnica);
  apartar();
}
function abrirMapa(lejos = false): void {
  juego.aprende.pasa('mapa');
  entrada.soltarTodo();
  mapa.elegir = null;
  $('mapa').classList.remove('elige');
  juego.pausado = true;
  $('mapa').hidden = false;
  mapa.abrir(lejos);
}
function cerrarPaneles(): void {
  recogido = null;
  $('bolsa').hidden = true;
  $('bolsa').classList.remove('solo');
  $('mapa').hidden = true;
  $('mandos').classList.remove('tapado');
  juego.aparte = 0;
}
$('b-cerrar-mapa').onclick = () => { cerrarPaneles(); reanudar(); guardar(); };
$('a-mapa').onclick = () => { alta.cerrar(); tribuUI.cerrar(); suena('toca'); abrirMapa(); };
$('a-pedir').onclick = () => { suena('toca'); pedir.abrir(); };
/** Lo que se ha visto del mundo, desde la guía. */
function abrirCuaderno(): void { alta.cerrar(); tribuUI.cerrar(); $('bolsa').classList.add('solo'); abrirBolsa('cuaderno'); }
$('bolsa').querySelector<HTMLElement>('.cerrar')!.onclick = cerrarPaneles;
$('bolsa').querySelectorAll<HTMLElement>('[data-hoja]').forEach((b) => { b.onclick = () => bolsa.abrir(b.dataset.hoja as Hoja); });
$('marcas').replaceChildren(...Object.entries(MARCAS).map(([k, m]) => {
  const b = document.createElement('button');
  b.innerHTML = trazo(m.trazo);
  b.append(m.nombre);
  b.classList.toggle('activo', k === 'campamento');
  b.onclick = () => {
    mapa.marca = k as keyof typeof MARCAS;
    $('marcas').querySelectorAll('button').forEach((x) => x.classList.toggle('activo', x === b));
  };
  return b;
}));

// ── Barra rápida ────────────────────────────────────────────────────────────
const huecos = Array.from({ length: 5 }, (_, i) => {
  const b = document.createElement('button');
  b.id = `hueco-${i}`;
  $('rapida').append(b);
  pulsador(b.id, () => usarHueco(i));
  return b;
});
function usarHueco(i: number): void {
  const k = juego.mochila.inv.barra[i];
  if (!k) { abrirBolsa('cosas'); return; }
  if (juego.faena.ocupado) juego.faena.parar();
  juego.mochila.empunar(k);
  juego.faena.revisar();
}
addEventListener('keydown', (e) => {
  if (!empezado || e.repeat || (!juego.dentro && e.code !== 'KeyM')) return;
  if (e.code === 'KeyF') juego.golpear();
  const n = Number(e.key);
  if (n >= 1 && n <= 5) usarHueco(n - 1);
  else if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); if (bolsa.abierta) cerrarPaneles(); else abrirBolsa(); }
  else if (e.code === 'KeyM') { if ($('mapa').hidden) abrirMapa(); else $('b-cerrar-mapa').click(); }
});

// ── Botón de acción ─────────────────────────────────────────────────────────
const iconoDe = (o: Opcion): string => (o.tipo === 'cuerpo' ? TRAZOS[o.accion] : o.tipo === 'mundo' ? (o.ap.uso ? TRAZOS.golpear : TRAZOS.coger) : o.tipo === 'suelto' ? TRAZOS.coger : o.tipo === 'accion' ? TRAZOS[o.icono] : TRAZOS[o.tipo]);
let disponibles: Opcion[] = [];
function hacer(o: Opcion | undefined): void {
  if (o) juego.hacer(o);
}
function accionPrincipal(): void {
  hacer(disponibles[0]);
}
function cerrarOpcionesAccion(): void {
  $('opciones-accion').hidden = true;
}
let espera = 0;
let largo = false;
let ofrecidas: Opcion[] = [];
pulsador('b-accion', () => {
  largo = false;
  clearTimeout(espera);
  if (!$('opciones-accion').hidden) { cerrarOpcionesAccion(); largo = true; return; }
  // Con más de una posibilidad se espera a ver si es una pulsación larga; con una sola, se actúa ya.
  espera = window.setTimeout(() => {
    largo = true;
    ofrecidas = disponibles.slice(0, 5);
    $('opciones-accion').replaceChildren(...ofrecidas.map((o, i) => {
      const b = document.createElement('button');
      b.textContent = o.verbo;
      b.dataset.a = String(i);
      b.onpointerdown = (e) => { e.preventDefault(); hacer(o); cerrarOpcionesAccion(); };
      return b;
    }));
    $('opciones-accion').hidden = false;
    navigator.vibrate?.(12);
  }, 340);
}, () => {
  clearTimeout(espera);
  if (!largo) accionPrincipal();
});
// También vale deslizar el dedo desde el botón hasta la opción y soltar.
const bajoDedo = (e: PointerEvent) => document.elementsFromPoint(e.clientX, e.clientY).find((x) => x instanceof HTMLElement && x.dataset.a) as HTMLElement | undefined;
$('b-accion').addEventListener('pointermove', (e) => {
  const b = bajoDedo(e);
  $('opciones-accion').querySelectorAll('button').forEach((x) => x.classList.toggle('pulsado', x === b));
});
$('b-accion').addEventListener('pointerup', (e) => {
  const b = bajoDedo(e);
  if (b) { hacer(ofrecidas[Number(b.dataset.a)]); cerrarOpcionesAccion(); }
});

// ── Lo que va pasando ───────────────────────────────────────────────────────
function contar(s: Suceso): void {
  if (s.tipo === 'aviso') avisar(s.texto);
  else if (s.tipo === 'golpe') {
    if (s.blanco.elemento.modelo === 'penasco' || s.blanco.elemento.modelo === 'aguja') sonido.piedra(); else sonido.madera();
    navigator.vibrate?.(14);
  } else if (s.tipo === 'cae') sonido.cae();
  else if (s.tipo === 'come') sonido.come();
  else if (s.tipo === 'bebe') sonido.bebe();
  else if (s.tipo === 'lanza') sonido.lanza();
  else if (s.tipo === 'falla') sonido.madera();
  else if (s.tipo === 'labor') sonido.labor(s.labor);
  else if (s.tipo === 'abre') { sonido.coge(); abrirBolsa('guardar'); }
  else if (s.tipo === 'quema') {
    sonido.quema();
    navigator.vibrate?.([50, 30, 80]);
    dolor();
  } else if (s.tipo === 'pesca') {
    if (s.que === 'pica') { sonido.pica(); navigator.vibrate?.([40, 40, 40, 40, 40]); }
    else sonido.chapotea(s.que === 'echa' ? 0.5 : 1);
    if (s.que === 'escapa') avisar('Se ha soltado. Tira en cuanto notes el tirón.');
    else if (s.que === 'falla') avisar('Se te ha escapado. Más cerca y más quieto.');
    else if (s.que === 'saca') avisar(`${s.nombre}. ¡A la cesta!`);
  } else if (s.tipo === 'pasada') {
    const nombres = [...new Set(s.objetos.map((o) => juego.catalogo.nombre(o).toLowerCase()))];
    avisar(`Se ha pasado: ${nombres.slice(0, 2).join(' y ')}. Asada o en un hoyo aguanta más.`, 3600);
  }
  else if (s.tipo === 'monta') { if (s.lugar === 'hoguera') sonido.prende(); else sonido.coge(); }
  else if (s.tipo === 'guia') {
    sonido.descubre();
    if (s.que === 'paso' || s.que === 'objetivo') apuntar(trazo(GUIA.hecho.trazo), `Hecho: ${s.texto}`);
    // Si queda algo por leer, el siguiente espera.
    else if (s.que === 'humo') return; // ya lo dice el aviso
    else if (s.que === 'fin' && hastaAviso > performance.now()) setTimeout(() => avisar(s.texto, 4200), hastaAviso - performance.now() + 300);
    else avisar(s.texto, s.que === 'encuentro' ? 6500 : 4200);
  }
  else if (s.tipo === 'descubre') { sonido.descubre(); avisar(s.texto); }
  else if (s.tipo === 'apunta') {
    sonido.apunta();
    apuntar(trazo('M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 8h6M9 12h6'), `Al cuaderno: ${s.nombre}`);
  } else if (s.tipo === 'duerme') velo('Duermes hasta que clarea…', () => juego.dormir());
  else if (s.tipo === 'cae-personaje') velo('Todo se vuelve negro… Despiertas dolorido, a salvo y con tus cosas.', () => juego.recuperar());
  else if (s.tipo === 'animal') {
    if (s.que === 'avisa') { if (s.animal.def.caracter === 'caza') sonido.aulla(); else sonido.grune(); }
    else if (s.que === 'hiere') {
      sonido.duele();
      navigator.vibrate?.([60, 30, 60]);
      dolor();
    } else {
      sonido.hiere();
      navigator.vibrate?.(25);
      if (s.que === 'muere') avisar(`${s.animal.def.nombre}: acércate y usa algo afilado para despiezar.`);
    }
  }
  else if (s.tipo === 'rompe') {
    sonido.rompe();
    avisar(`Se ha roto: ${juego.catalogo.nombre(s.objeto).toLowerCase()}.`);
  } else if (s.tipo === 'gana') {
    sonido.coge();
    const n = new Map<string, number>();
    for (const o of s.objetos) n.set(claveDe(o), (n.get(claveDe(o)) ?? 0) + 1);
    for (const [k, q] of n) {
      const o = s.objetos.find((x) => claveDe(x) === k)!;
      apuntar(iconoObjeto(o, juego.catalogo), `+${q} ${juego.catalogo.nombre(o)}`);
    }
  }
  bolsa?.pintar();
}

/** Un fogonazo rojo, y fuera paneles: lo primero es ponerse a salvo. */
function dolor(): void {
  cerrarPaneles();
  $('mandos').classList.remove('dolor');
  void $('mandos').offsetWidth;
  $('mandos').classList.add('dolor');
}

let finAviso = 0;
let hastaAviso = 0;
function avisar(texto: string, ms = 2600): void {
  $('aviso').textContent = texto;
  $('aviso').classList.add('ver');
  clearTimeout(finAviso);
  hastaAviso = performance.now() + ms;
  finAviso = window.setTimeout(() => $('aviso').classList.remove('ver'), ms);
}

// ── Bucle ───────────────────────────────────────────────────────────────────
const SOL = 'M12 8a4 4 0 1 0 .01 0M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4';
const LUNA = 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z';
const relojTexto = $('reloj').querySelector('span')!;
const barra = $('barra').firstElementChild as HTMLElement;
const energia = $('energia').firstElementChild as HTMLElement;
const estadoUI = { reloj: '', energia: -1, accion: '-', golpe: '', cerca: '', avance: '', mini: 0, pista: 0, borde: 0, astro: '', vitales: '' };
let barraVista = '';
function pintarBarra(): void {
  const m = juego.mochila;
  const firma = m.inv.barra.map((k) => { const o = m.uno(k); return `${k}*${k ? m.cuantos(k) : 0}*${o ? o.desgaste.toFixed(2) : ''}`; }).join() + m.inv.mano;
  if (firma === barraVista) return;
  barraVista = firma;
  huecos.forEach((b, i) => {
    const k = m.inv.barra[i];
    const o = m.uno(k);
    b.classList.toggle('vacia', !o);
    b.classList.toggle('mano', !!k && k === m.inv.mano);
    b.setAttribute('aria-label', o ? juego.catalogo.nombre(o) : 'Hueco vacío');
    if (!o || !k) { b.innerHTML = ''; return; }
    const n = m.cuantos(k);
    b.innerHTML = iconoObjeto(o, juego.catalogo) + (n > 1 ? `<em>${n}</em>` : '') + (o.desgaste > 0.01 ? `<i style="transform:scaleX(${1 - o.desgaste})"></i>` : '');
  });
}
const metros = (d: number) => (d < 20 ? Math.max(1, Math.round(d)) : d < 200 ? Math.round(d / 5) * 5 : Math.round(d / 25) * 25);
let consejoVisto = '';
let consejoDesde = 0;
/** Un solo aviso: lo que más falta hace. Lo que no corre prisa se recoge a los pocos segundos y queda el icono. */
function pintarConsejo(t: number): void {
  const c = juego.consejero.consejo;
  const caja = $('consejo');
  const firma = c ? `${c.id}|${c.texto}|${c.senala}` : '';
  if (firma !== consejoVisto) {
    if (c?.urgente && !consejoVisto.startsWith(`${c.id}|`)) { sonido.apunta(); if (c.id === 'peligro') navigator.vibrate?.(40); }
    consejoVisto = firma;
    consejoDesde = t;
    if (c) {
      const g = GUIA[c.icono];
      caja.style.setProperty('--c', colorDe(c.icono));
      caja.querySelector('i')!.innerHTML = trazo(g.trazo);
    }
    if (bolsa.abierta && bolsa.hoja === 'guia') bolsa.pintar();
  }
  caja.hidden = !c;
  // Con el sedal echado, lo único que importa es el tirón.
  $('mandos').dataset.senala = juego.vida.sedal || juego.obra ? '' : c?.senala ?? '';
  // El punto de la mochila avisa de que hay algo nuevo que probar, aunque no sea lo que toca.
  const q = juego.taller.siguiente();
  const lista = q && juego.taller.alcanza(q, juego.taller.sugerir(q)) ? q.id : '';
  if (lista !== ultimaIdea) {
    ultimaIdea = lista;
    if (lista) $('b-mochila').classList.add('nuevo');
  }
  if (!c) return;
  const e = juego.personaje.e;
  const d = c.destino && Math.hypot(c.destino.x - e.x, c.destino.z - e.z);
  const texto = c.texto.replace('{d}', d === undefined ? '' : `a ${metros(d)}\u00a0m`);
  const span = caja.querySelector('span')!;
  if (span.textContent !== texto) span.textContent = texto;
  const em = caja.querySelector('em')!;
  const cuanto = d !== undefined && d > 2.5 && !c.texto.includes('{d}') ? `${metros(d)}\u00a0m` : '';
  if (em.textContent !== cuanto) em.textContent = cuanto;
  caja.classList.toggle('urge', c.urgente);
  caja.classList.toggle('corto', !c.urgente && !c.id.startsWith('paso:') && t - consejoDesde > 14000);
}
/** Lleva directo a lo que resuelve el aviso; si falta algo, a la hoja que lo explica. */
function atenderConsejo(): void {
  const c = juego.consejero.consejo;
  if (c?.senala === 'mochila') abrirBolsa(c.tecnica ? 'taller' : 'cosas', c.tecnica);
  else abrirBolsa('guia');
}
$('consejo').onclick = atenderConsejo;
function pintarUI(t: number): void {
  const e = juego.personaje.e;
  const r = `${juego.reloj.anio ? `Año ${juego.reloj.anio + 1} · ` : ''}Día ${juego.reloj.diaDelAnio} · ${juego.reloj.texto()}`;
  if (r !== estadoUI.reloj) relojTexto.textContent = estadoUI.reloj = r;
  const a = juego.reloj.hora > 6 && juego.reloj.hora < 18 ? SOL : LUNA;
  if (a !== estadoUI.astro) $('astro').setAttribute('d', (estadoUI.astro = a));
  const en = Math.round(e.energia);
  if (en !== estadoUI.energia) {
    estadoUI.energia = en;
    energia.style.transform = `scaleX(${en / 100})`;
    $('energia').classList.toggle('ver', en < 98);
    $('energia').classList.toggle('agotado', e.agotado);
  }
  const c = juego.vida.cuerpo.e;
  const firmaV = Object.keys(VITALES).map((k) => Math.round(c[k as keyof typeof VITALES])).join();
  if (firmaV !== estadoUI.vitales) {
    estadoUI.vitales = firmaV;
    [...$('vitales').children].forEach((d, i) => {
      const v = Number(firmaV.split(',')[i]);
      (d as HTMLElement).style.setProperty('--v', String(v));
      d.classList.toggle('mal', v < 25);
    });
  }
  const oye = juego.centro;
  const fuego = (juego.dentro || juego.alta.dist < 40) && juego.vida.lugares.protege(oye.x, oye.z, 11);
  if (fuego && Math.random() < 0.12) sonido.crepita(1 - Math.hypot(fuego.x - oye.x, fuego.z - oye.z) / 12);
  alta.pintar(t);
  tribuUI.pintar(t);
  saltoUI.pintar();
  pedir.cada(t);
  if (t - estadoUI.mini > 90) {
    estadoUI.mini = t;
    mapa.pintarMini();
  }
  if (!juego.dentro) return;
  $('b-agachar').classList.toggle('fijo', e.agachado);
  disponibles = juego.opciones;
  const o = disponibles[0];
  const accion = o ? `${o.verbo}${disponibles.length > 1}` : '';
  if (accion !== estadoUI.accion) {
    estadoUI.accion = accion;
    const b = $('b-accion');
    b.classList.toggle('falta', !o);
    b.classList.toggle('varias', disponibles.length > 1);
    b.querySelector('b')!.textContent = o?.verbo ?? 'Usar';
    b.querySelector('path')!.setAttribute('d', o ? iconoDe(o) : TRAZOS.coger);
    if (!o) cerrarOpcionesAccion();
  }
  // Lo demás que hay al alcance se ofrece al lado, sin tener que mantener pulsado.
  const cerca = disponibles.slice(1).filter((x) => x.tipo === 'suelto' || x.tipo === 'accion' || (x.tipo === 'mundo' && x.blanco.elemento.modelo !== 'hierba')).slice(0, 2);
  const firmaCerca = cerca.map((x) => x.verbo).join('|');
  if (firmaCerca !== estadoUI.cerca) {
    estadoUI.cerca = firmaCerca;
    $('cerca').replaceChildren(...cerca.map((x) => {
      const b = document.createElement('button');
      b.textContent = x.verbo;
      // El blanco puede cambiar sin que cambie el texto: se busca al pulsar.
      b.onpointerdown = (e) => { e.preventDefault(); hacer(disponibles.find((y) => y.verbo === x.verbo)); };
      return b;
    }));
  }
  const h = juego.faena.conLaHerramienta;
  const falta = h?.tipo === 'mundo' && !!h.falta;
  const golpe = `${h?.verbo ?? 'Golpear'}${falta}`;
  if (golpe !== estadoUI.golpe) {
    estadoUI.golpe = golpe;
    const b = $('b-golpear');
    b.classList.toggle('falta', falta);
    b.querySelector('b')!.textContent = h?.verbo ?? 'Golpear';
    b.querySelector('path')!.setAttribute('d', h ? iconoDe(h) : TRAZOS.golpear);
  }
  $('b-golpear').classList.toggle('tira', h?.verbo === '¡Tira!');
  const av = juego.faena.avance(h).toFixed(2);
  if (av !== estadoUI.avance) $('b-golpear').style.setProperty('--av', (estadoUI.avance = av));
  pintarBarra();
  pintarTrabajo(t);
  if (t - estadoUI.pista > 250) {
    estadoUI.pista = t;
    pintarConsejo(t);
  }
  if (juego.personaje.enElBorde && t - estadoUI.borde > 9000) {
    estadoUI.borde = t;
    avisar('Hasta aquí llega el territorio que conoces.');
  }
}

const medidor = new Medidor((r) => dialogo('Así va en este aparato', [
  `${r.fps} imágenes por segundo. ${r.fps >= 50 ? 'Va muy fino.' : r.fps >= 30 ? 'Va bien.' : 'Va justo: prueba Menú, Imagen, Baja.'}`,
  `Los peores momentos: ${r.p95} ms por imagen (hasta 33 va bien). ${r.memoria ? `Memoria: ${r.memoria} MB.` : 'Este navegador no dice la memoria.'}`,
], [
  { texto: 'Copiar', hacer: () => { void navigator.clipboard?.writeText(`Creciente · ${juego.tierra === 'real' ? 'mapa real' : 'mapa de siempre'} · gráficos ${op.calidad} · ${r.fps} fps · p95 ${r.p95} ms · ${r.memoria ?? '?'} MB · ${innerWidth}×${innerHeight}@${devicePixelRatio}\n${juego.estadisticas()}`).then(() => avisar('Copiado'), () => avisar('No se ha podido copiar')); return false; } },
  { texto: 'Vale', principal: true },
]), (s) => { $('midiendo').hidden = s <= 0; $('midiendo').textContent = `Midiendo… ${s} s. Juega normal.`; });
$('b-medir').onclick = () => { $('menu').hidden = true; reanudar(); medidor.empezar(20); };
let antes = performance.now();
let t120 = 16.7;
let saltado = false;
let ultimaDepuracion = 0;
function bucle(t: number): void {
  requestAnimationFrame(bucle);
  // En pantallas de 120 Hz o más se dibuja uno de cada dos: 60 fps estables y menos batería.
  const intervalo = t - antes;
  if (intervalo < 11 && !saltado) {
    t120 += (intervalo - t120) * 0.05;
    if (t120 < 9.4) { saltado = true; return; }
  }
  saltado = false;
  antes = t;
  if (gl.getContext().isContextLost()) return;
  if (!juego.dentro && empezado && !juego.pausado) alta.entrada.leerTeclado(intervalo / 1000);
  juego.fotograma(Math.max(0, intervalo), entrada);
  medidor.fotograma(intervalo, !empezado || juego.pausado);
  if (!empezado) {
    barra.style.transform = `scaleX(${juego.carga})`;
    const b = $<HTMLButtonElement>('b-empezar');
    if (juego.listo === b.disabled) {
      b.disabled = !juego.listo;
      b.textContent = juego.listo ? ($('b-nueva').hidden ? 'Empezar' : 'Continuar') : 'Preparando el mundo…';
      $('barra').style.visibility = juego.listo ? 'hidden' : 'visible';
    }
  } else pintarUI(t);
  if (op.depuracion && t - ultimaDepuracion > 300) {
    ultimaDepuracion = t;
    $('depuracion').textContent = juego.estadisticas();
  }
}

// ── Instalación y uso sin conexión ──────────────────────────────────────────
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext && self === top) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {});
}
