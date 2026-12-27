import { BasicShadowMap, CircleGeometry, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer } from 'three';
import { CamaraAlta } from './camara/alta';
import { Camara } from './camara/camara';
import { epocaDe, type Tierra } from './epocas';
import type { Entrada } from './entrada/entrada';
import type { Partida } from './guardado/partida';
import { VERSION } from './guardado/partida';
import { inventarioVacio } from './sim/datos/inventario';
import type { Epoca, Objeto, TecnicaDef } from './sim/datos/tipos';
import { Lugares, type Lugar } from './sim/lugares';
import { envejecer } from './sim/objetos/comida';
import { cuerpoSano } from './sim/cuerpo';
import { Consejero, guiaNueva, PRIMER_ALBA } from './sim/consejero';
import { Guia } from './sim/guia';
import { LUGARES } from './sim/lugares';
import { Vida } from './sim/vida';
import { Faena, type Accion, type Opcion, type Suceso } from './sim/faena';
import { Exploracion, mapaVacio } from './sim/mapa';
import { Recursos } from './sim/mundo/recursos';
import { Catalogo, claveDe, Mochila } from './sim/objetos/mochila';
import { duraDe, laborDe, Taller, saberVacio, type Eleccion, type Resultado } from './sim/objetos/taller';
import { crearMundo } from './sim/mundo/crear';
import type { MundoGenerado } from './sim/mundo/generador';
import type { Atlas } from './sim/mundo/real/atlas';
import { enUso } from './sim/datos/hitos';
import { SueloVisible } from './sim/mundo/malla';
import { MundoSolido } from './sim/mundo/obstaculos';
import { CAPAS, listaElementos, Sembrador } from './sim/mundo/plantas';
import { limitar, mezclar, normalizarAngulo, suave } from './sim/nucleo/mates';
import { Personaje, SIN_ORDENES, estadoInicial, type Ordenes } from './sim/personaje/personaje';
import { Reloj, direccionSol } from './sim/tiempo';
import { Salto, type Cuanto } from './sim/salto';
import { Aprende, aprendeNuevo, type Novedad } from './sim/aprende';
import { Asuntos, asuntosNuevos, type Asunto } from './sim/tribu/asuntos';
import type { Cosa } from './sim/tribu/cosas';
import type { Persona } from './sim/tribu/persona';
import { Sociedad, sociedadNueva, type SucesoSociedad } from './sim/tribu/sociedad';
import { Tribu, type Faenando, type SucesoTribu } from './sim/tribu/tribu';
import { AguaRender } from './render/agua';
import { CALIDADES } from './render/calidad';
import { Cielo } from './render/cielo';
import { U } from './render/comunes';
import { FaunaRender } from './render/fauna';
import type { Figura } from './render/figura';
import { Gente } from './render/gente';
import { Humo } from './render/humo';
import { Pueblos } from './render/pueblos';
import { PecesRender } from './render/peces';
import { LugaresRender } from './render/lugares';
import { Efectos, SueltosRender, Vitrina } from './render/objetos';
import { Nubes } from './render/nubes';
import { Terreno } from './render/terreno';
import { Vegetacion } from './render/vegetacion';
import { Ritmo } from './ritmo';
import { Cuadrilla } from './trabajador/cuadrilla';
import type { Opciones } from './ui/opciones';

const PASO = 1 / 60;
/** La gente que va por su cuenta se calcula la mitad de veces: no se nota y son muchos. */
const PASO_GENTE = 1 / 30;
/** Segundos que tarda la vista en entrar en alguien o salir. */
const TRANSITO = 0.75;

/** Lo que se está fabricando ahora mismo. */
export interface Obra { t: TecnicaDef; veces: number; hechas: number; rumbo: number; lugar?: Lugar; izquierda: Objeto | null; derecha: Objeto | null }

/** Une simulación y render. Vive mientras dura una partida. */
export class Juego {
  readonly epoca: Epoca;
  readonly gen: MundoGenerado;
  readonly tierra: Tierra;
  readonly solido: MundoSolido;
  readonly personaje: Personaje;
  readonly reloj: Reloj;
  /** Detrás de la persona a la que se maneja. */
  readonly camara = new Camara();
  /** Desde fuera. */
  readonly alta: CamaraAlta;
  readonly tribu: Tribu;
  /** Metas, ánimo, salidas lejanas y trato con otras tribus. */
  readonly sociedad: Sociedad;
  alTribu: (s: SucesoTribu) => void = () => {};
  alSociedad: (s: SucesoSociedad) => void = () => {};
  /** Lo que la tribu pregunta y la guía. */
  readonly asuntos: Asuntos;
  readonly aprende: Aprende;
  alPreguntar: (a: Asunto) => void = () => {};
  alAprender: (n: Novedad) => void = () => {};
  /** Golpes, árboles que caen y demás ruido del trabajo de la gente, con los metros que hay hasta la cámara. */
  alFaenar: (f: Faenando, lejos: number) => void = () => {};
  /** Si hay una ventana abierta que no deja preguntar, o el jugador está a medias de algo. */
  ocupado: () => { ventana: boolean; mira: boolean } = () => ({ ventana: false, mira: false });
  /** Lo que se ha tocado y está señalado. */
  tocada: Cosa | null = null;
  /** En pausa por una pregunta la cámara sí se mueve: va a buscar a quien habla. */
  preguntando = false;
  elegidas: Persona[] = [];
  siguiendo: Persona | null = null;
  /** Mientras se deja pasar el tiempo sin mirar. */
  salto: Salto | null = null;
  alSaltar: (s: Salto) => void = () => {};
  /** 0 en pausa, 1 normal, 5 rápido. En pausa se puede mirar y encargar. */
  marcha = 1;
  readonly ritmo = new Ritmo();
  readonly catalogo: Catalogo;
  readonly mochila: Mochila;
  readonly taller: Taller;
  readonly recursos: Recursos;
  readonly faena: Faena;
  readonly mapa: Exploracion;
  readonly vida: Vida;
  readonly guia: Guia;
  readonly consejero: Consejero;
  /** Lo que pasa en el mundo y la interfaz debe contar. */
  alSuceso: (s: Suceso) => void = () => {};
  /** Cuánto se aparta la imagen a un lado para dejar sitio a un panel (−1 a 1). */
  aparte = 0;
  segundosJugados = 0;
  obra: Obra | null = null;
  pausado = true;
  velocidadTiempo = 1;
  /** Progreso de la primera carga, de 0 a 1. */
  carga = 0;

  private suelo: SueloVisible;
  private escena = new Scene();
  private lente = new PerspectiveCamera(60, 2, 0.25, 9000);
  readonly cuadrilla: Cuadrilla;
  private terreno: Terreno;
  private vegetacion: Vegetacion;
  private agua = new AguaRender();
  private cielo: Cielo;
  private nubes = new Nubes();
  private gente: Gente;
  private pueblos: Pueblos;
  private acumGente = 0;
  /** De 0 (dentro de alguien) a 1 (fuera). */
  private fuera = 1;
  private turnoMira = 0;
  private eraNoche = false;
  private qa = new Quaternion();
  private qb = new Quaternion();
  private vitrina: Vitrina;
  private sueltosR: SueltosRender;
  private efectos = new Efectos();
  private faunaR: FaunaRender;
  private lugaresR: LugaresRender;
  private humo = new Humo();
  private pecesR: PecesRender;
  private diaComida: number;
  private enMano: string | null | undefined;
  private aparta = 0;
  private finObra = 0;
  /** Quien pide menos movimiento en su móvil no quiere que la cámara dé vueltas. */
  private quieta = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private proximaMirada = 0;
  private mancha: Mesh;
  private acumulado = 0;
  private previa = { x: 0, y: 0, z: 0, rumbo: 0 };
  private ultimaRevision = -1;
  private cuadro = 0;
  private punta = new Vector3();
  private faltaInicial = 0;
  private hayAgua = false;
  private ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
  private limite: number;

  /** Con `atlas` se juega en el mapa real; sin él, en el de las primeras partidas. */
  constructor(private gl: WebGLRenderer, private op: Opciones, epocaId: string, semilla: number, partida?: Partida, atlas?: Atlas) {
    this.tierra = atlas ? 'real' : 'antigua';
    const epoca = epocaDe(epocaId, this.tierra);
    if (!epoca) throw new Error(`Época desconocida: ${epocaId}`);
    this.epoca = epoca;
    this.gen = crearMundo(this.epoca, semilla, atlas);
    this.suelo = new SueloVisible(this.gen);
    const elementos = listaElementos(this.epoca);
    this.solido = new MundoSolido(this.gen, this.suelo, elementos);
    this.reloj = new Reloj(this.epoca.info.tiempo, partida?.dias);
    this.catalogo = new Catalogo(this.epoca);
    // Una partida puede traer cosas de una versión con otros datos: lo que no se conoce, se deja fuera.
    const conocido = (o: Objeto) => this.catalogo.objetos.has(o.def) && o.piezas.every((p) => this.catalogo.materiales.has(p.material));
    const inv = partida?.inventario ?? inventarioVacio();
    inv.carga = inv.carga.filter(conocido);
    this.mochila = new Mochila(inv, this.catalogo);
    this.taller = new Taller(this.epoca, this.mochila, partida?.saber ?? saberVacio());
    this.recursos = new Recursos(elementos, partida?.cambios ?? {}, () => this.reloj.dias);
    this.mapa = new Exploracion(this.epoca.mundo.lado, partida?.mapa ?? mapaVacio());
    this.vitrina = new Vitrina(this.catalogo);
    this.sueltosR = new SueltosRender(this.vitrina);
    this.segundosJugados = partida?.segundosJugados ?? 0;
    this.limite = this.epoca.mundo.lado / 2 - 8;

    const i = this.epoca.mundo.inicio;
    const estado = partida ? { ...partida.personaje } : estadoInicial(i.x, this.suelo.en(i.x, i.z), i.z, i.rumbo);
    estado.x = limitar(estado.x, -this.limite, this.limite);
    estado.z = limitar(estado.z, -this.limite, this.limite);
    this.personaje = new Personaje(estado, this.solido, this.limite);
    this.faena = new Faena(this.personaje, this.recursos, this.mochila, this.taller, (partida?.sueltos ?? []).filter((q) => conocido(q.o)),
      (x, z, y) => this.solido.apoyo(x, z, y), Math.random, (s) => this.suceso(s));
    const lugares = partida?.lugares ?? [];
    for (const l of lugares) if (l.guarda) l.guarda = l.guarda.filter(conocido);
    this.diaComida = this.reloj.dias;
    this.vida = new Vida(this.epoca, semilla, this.personaje, this.solido, this.reloj, this.mochila, this.taller, (x, z) => this.gen.biomaDominante(x, z), this.limite,
      { cuerpo: partida?.cuerpo ?? cuerpoSano(), cazados: partida?.cazados ?? {}, lugares, refugio: partida?.refugio ?? null }, Math.random, (s) => this.suceso(s));
    this.faena.extras = () => this.vida.acciones(this.faena);
    this.vida.suaveHasta = PRIMER_ALBA;
    this.guia = new Guia(this.epoca, this.catalogo);
    this.consejero = new Consejero(this.epoca.guia, this.epoca, partida?.guia ?? guiaNueva(), {
      personaje: this.personaje, vida: this.vida, mochila: this.mochila, taller: this.taller, reloj: this.reloj, recursos: this.recursos,
      mapa: this.mapa, gen: this.gen, limite: this.limite,
    }, (s) => this.suceso(s));
    this.taller.alHacer = (t) => { if (this.op.vista === 'persona') this.consejero.hizo(t); };
    for (const g of partida?.tribu?.personas ?? []) {
      g.inv.carga = g.inv.carga.filter(conocido);
      g.brazos = g.brazos.filter(conocido);
      if (g.mano && !conocido(g.mano)) g.mano = null;
    }
    const fuego = lugares.filter((l) => l.tipo === 'hoguera').pop();
    const centro = this.vida.refugio ?? fuego ?? i;
    const plantas: [number, number][] = [];
    /** Para plantar el campamento hay que saber dónde hay troncos, y los trabajadores aún no han llegado. */
    const prepara = (x: number, z: number) => {
      const s = new Sembrador(this.gen, this.suelo, this.epoca), L = CAPAS.alta.lado;
      plantas.length = 0;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const q = s.generar('alta', Math.floor(x / L) + a, Math.floor(z / L) + b);
        this.solido.poner(q);
        for (let k = 0; k < q.datos.length; k += 4) plantas.push([q.datos[k], q.datos[k + 2]]);
      }
    };
    if (!partida?.tribu) prepara(centro.x, centro.z);
    this.tribu = new Tribu({
      epoca: this.epoca, entorno: this.solido, reloj: this.reloj, lugares: this.vida.lugares, recursos: this.recursos, catalogo: this.catalogo,
      limite: this.limite, animales: () => this.vida.fauna.vivos, azar: Math.random,
      golpear: (a, d, q) => this.vida.fauna.herir(a, d, q), retirar: (a) => this.vida.fauna.quitar(a), espantar: (a, q) => this.vida.fauna.espantar(a, q),
      libre: (x, z, r) => !plantas.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < r * r),
    }, { yo: { e: this.personaje.e, inv, cuerpo: this.vida.cuerpo.e }, guardada: partida?.tribu, centro });
    this.tribu.alSuceso = (s) => {
      if (this.salto) { if (s.que === 'obra' || s.que === 'pedido') this.salto.notas.push({ dia: Math.floor(this.reloj.dias), texto: s.texto }); return; }
      if (s.que === 'herida') this.asuntos.herido(s.persona);
      this.aprende.pasa(s.que);
      if (s.que === 'pedido' && s.objeto) this.aprende.pasa(`hecho:${s.objeto}`);
      this.alTribu(s);
    };
    this.tribu.alFaenar = (f) => this.faenan(f);
    if (partida?.tribu && partida.vieja) this.tribu.vaciarBolsas();
    this.aprende = new Aprende(epoca.aprender, partida?.aprender ?? aprendeNuevo(), (n) => this.alAprender(n));
    this.asuntos = new Asuntos(this.tribu, partida?.asuntos ?? asuntosNuevos());
    this.asuntos.alPreguntar = (a) => { this.preguntando = true; this.alPreguntar(a); };
    this.asuntos.alApuntar = (t) => this.sociedad.apunta(t);
    const social = partida?.sociedad ?? sociedadNueva(this.reloj.dias);
    for (const s of social.salidas) s.carga = s.carga.filter(conocido);
    this.sociedad = new Sociedad({
      epoca: this.epoca, gen: this.gen, reloj: this.reloj, tribu: this.tribu, mapa: this.mapa, catalogo: this.catalogo, suelo: (x, z) => this.suelo.en(x, z),
      vistos: () => this.taller.saber.vistos.filter((v) => v.startsWith('hito:')).map((v) => v.slice(5)), descubre: (x, z) => this.llegaA(x, z, 150),
      foco: () => this.centro, prepara, limite: this.limite, azar: Math.random,
    }, social);
    // Los alrededores de casa los conoce todo el mundo.
    if (!partida) this.mapa.ver(this.tribu.campamento.x, this.tribu.campamento.z, 520);
    this.sociedad.alSuceso = (s) => {
      this.aprende.pasa(s.que);
      if (!this.salto) { this.alSociedad(s); return; }
      this.salto.oye(s);
    };
    this.tribu.ingenio.alSuceso = (s) => { this.sociedad.invento(s); this.aprende.pasa(s.que); };
    this.pueblos = new Pueblos(this.epoca, this.sociedad, this.solido, (x, z) => this.suelo.en(x, z), this.limite);
    this.gente = new Gente(this.tribu.personas, this.vitrina);
    this.vida.gente = () => this.tribu.intrusos();
    this.vida.alHerirGente = (a, q) => {
      const p = (q as { quien?: Persona }).quien;
      if (!p) return;
      this.tribu.herir(p, a);
      this.gente.de(p).doler();
    };
    this.alta = new CamaraAlta(this.limite, (x, z) => Math.max(this.suelo.en(x, z), this.gen.agua(x, z, this.ag).nivel));
    this.faunaR = new FaunaRender(this.epoca.animales);
    this.lugaresR = new LugaresRender(this.vitrina, (x, z) => this.suelo.en(x, z));
    this.pecesR = new PecesRender(this.epoca.peces);
    for (const o of inv.carga) for (const p of o.piezas) this.taller.visto(`material:${p.material}`);
    if (partida) Object.assign(this.camara, partida.camara);
    else this.camara.yaw = i.rumbo;
    this.camara.colocar(estado.x, estado.y, estado.z);
    this.recordar();
    this.alCampamento(true);
    this.alta.yaw = partida ? this.alta.yaw : i.rumbo;
    this.cambiarVista(op.vista);
    this.fuera = this.dentro ? 0 : 1;

    this.cuadrilla = new Cuadrilla(epocaId, semilla, atlas);
    const c = CALIDADES[op.calidad];
    this.terreno = new Terreno(this.cuadrilla, c.detalle);
    this.vegetacion = new Vegetacion(this.cuadrilla, elementos, this.solido, this.recursos, c);
    this.cielo = new Cielo(this.escena, this.epoca.info.tiempo.latitud);
    this.mancha = new Mesh(new CircleGeometry(0.42, 14), new MeshBasicMaterial({ color: '#1a1408', transparent: true, opacity: 0.34, depthWrite: false }));
    this.mancha.renderOrder = 1;
    this.escena.add(this.terreno.grupo, this.agua.grupo, this.vegetacion.grupo, this.nubes.malla, this.gente.grupo, this.pueblos.grupo, this.mancha, this.sueltosR.malla, this.efectos.grupo, this.faunaR.grupo, this.lugaresR.grupo, this.pecesR.grupo, this.humo.grupo);
    this.cuadrilla.encargar({ tipo: 'agua' }, (e) => {
      if (e.tipo === 'agua') this.agua.poner(e.laminas);
      this.hayAgua = true;
    });
    this.aplicarOpciones(op);
  }

  aplicarOpciones(op: Opciones): void {
    this.op = op;
    const c = CALIDADES[op.calidad];
    this.gl.shadowMap.enabled = c.sombras > 0;
    this.gl.shadowMap.type = op.calidad === 'alta' ? PCFShadowMap : BasicShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    this.terreno.cambiarDetalle(c.detalle);
    this.vegetacion.cambiarCalidad(c);
    this.cielo.cambiarCalidad(c);
    this.redimensionar();
  }

  /** Vuelve a levantar a toda la gente, si se ha cambiado su estilo. */
  revestir(): void {
    this.gente.revestir();
    this.pueblos.revestir();
  }

  // ── Fuera y dentro ──
  /** A quien se maneja ahora, si se está dentro de alguien. */
  get dentro(): Persona | null {
    return this.tribu.dentro;
  }
  private get figura(): Figura {
    return this.gente.de(this.dentro ?? this.tribu.tu);
  }
  /** El punto alrededor del cual hay que tener listo el mundo. */
  get centro(): { x: number; y: number; z: number } {
    return this.dentro ? this.personaje.e : { x: this.alta.fx, y: this.alta.fy, z: this.alta.fz };
  }
  /** Fracción entre dos pasos de la gente. */
  get entreGente(): number {
    return limitar((this.acumGente + this.acumulado) / PASO_GENTE, 0, 1);
  }
  /** Desde fuera del todo, sin transición a medias. */
  get mirandoDesdeFuera(): boolean {
    return !this.dentro && this.fuera >= 1;
  }
  alCampamento(yaMismo = false): void {
    const c = this.tribu.campamento;
    this.siguiendo = null;
    if (yaMismo) this.alta.colocar(c.x, c.z, 17);
    else this.alta.volar(c.x, c.z, 17);
  }
  /** Lleva la cámara a quien habla y lo deja en la mitad de arriba, encima del cuadro de la pregunta. */
  enfocar(p: Persona): void {
    const a = this.alta;
    this.siguiendo = null;
    // Quien pregunta mira a quien le escucha.
    p.e.rumbo = p.previa.rumbo = a.yaw + Math.PI;
    a.volar(p.e.x - Math.sin(a.yaw) * 5.6, p.e.z - Math.cos(a.yaw) * 5.6, 8.5);
  }
  private faenan(f: Faenando): void {
    const q = f.que === 'da' ? f.animal : f.que === 'golpe' ? f : f.blanco;
    if (f.que === 'golpe') this.efectos.golpe(f.x, f.y, f.z, f.color);
    else if (f.que === 'cae') this.efectos.caer(f.blanco, f.blanco.elemento, f.rumbo);
    else this.efectos.golpe(f.animal.x, f.animal.y + 0.6, f.animal.z, f.animal.def.forma.lomo, 9, 0.3);
    const c = this.centro;
    this.alFaenar(f, Math.hypot(q.x - c.x, q.z - c.z) + this.alta.dist * 0.6);
  }
  verA(p: Persona, dist = 13): void {
    this.siguiendo = p;
    this.alta.volar(p.e.x, p.e.z, Math.min(this.alta.dist, dist));
  }

  private soltarManos(): void {
    this.faena.parar();
    this.obra = null;
    this.vida.sedal = null;
    this.camara.obra = null;
    this.camara.oteando = false;
    this.figura.empunar(null);
    this.figura.sostener(null);
    this.enMano = undefined;
  }
  /** Pasa a manejar a alguien: su cuerpo, sus cosas y sus necesidades son las que mandan. */
  entrar(p: Persona): void {
    if (this.dentro === p) return;
    if (this.dentro) this.salir();
    this.sociedad.soltar(p);
    const brazos = this.tribu.entrar(p);
    this.personaje.e = p.e;
    this.mochila.inv = p.inv;
    this.vida.cuerpo.e = p.cuerpo;
    this.vida.manda = true;
    this.marcha = 1;
    this.siguiendo = null;
    this.elegidas = [p];
    this.camara.yaw = this.alta.yaw;
    this.camara.pitch = 0.24;
    this.camara.colocar(p.e.x, p.e.y, p.e.z);
    this.enMano = undefined;
    this.recordar();
    if (brazos.length) this.faena.recibir(brazos);
    this.faena.revisar();
  }
  salir(): void {
    const p = this.dentro;
    if (!p) return;
    this.soltarManos();
    p.e.agachado = false;
    this.tribu.salir();
    this.vida.manda = false;
    this.vida.foco = { x: p.e.x, y: p.e.y, z: p.e.z };
    this.elegidas = [p];
    this.alta.colocar(p.e.x, p.e.z, 15, this.camara.yaw);
  }
  /** La vista de antes sigue siendo la persona de siempre, con su guía. */
  cambiarVista(v: Opciones['vista']): void {
    if (v === 'persona') this.entrar(this.tribu.tu);
    else {
      this.vida.manda = false;
      this.consejero.consejo = null;
      this.salir();
    }
  }
  private get guiada(): boolean {
    return this.op.vista === 'persona';
  }

  redimensionar(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const c = CALIDADES[this.op.calidad];
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, c.resolucion) * this.ritmo.escala);
    this.gl.setSize(w, h, false);
    this.lente.aspect = w / h;
    this.alta.ancho = w;
    this.alta.alto = h;
    this.lente.updateProjectionMatrix();
  }

  private recordar(): void {
    const e = this.personaje.e;
    this.previa = { x: e.x, y: e.y, z: e.z, rumbo: e.rumbo };
  }

  private suceso(s: Suceso): void {
    if (s.tipo === 'guia' && s.que === 'humo') {
      // Se despierta mirando hacia el humo, con la columna en el lado libre de la pantalla.
      const h = this.consejero.g.humo!, e = this.personaje.e;
      e.rumbo = Math.atan2(h.x - e.x, h.z - e.z);
      this.camara.yaw = e.rumbo + (this.op.zurdo ? -0.45 : 0.45);
      this.camara.pitch = 0.08;
    }
    if (s.tipo === 'golpe') this.efectos.golpe(s.x, s.y, s.z, s.color);
    else if (s.tipo === 'cae') this.efectos.caer(s.blanco, s.blanco.elemento, s.rumbo);
    else if (s.tipo === 'come') this.vida.cuerpo.comer(this.catalogo.objetos.get(s.objeto.def)!.comestible!);
    else if (s.tipo === 'quema') { this.figura.doler(); this.efectos.golpe(s.x, s.y, s.z, '#ff9a3a', 12, 0.7); }
    else if (s.tipo === 'pesca') { if (s.que !== 'pica') this.efectos.golpe(s.x, s.y + 0.1, s.z, '#d8eef0', s.que === 'echa' ? 5 : 10, s.que === 'saca' ? 0.2 : 0); }
    else if (s.tipo === 'labor') {
      if (s.labor === 'picar') this.efectos.golpe(s.x, s.y, s.z, '#cfc6b8', 3, 0.06);
      else if (s.labor === 'montar') this.efectos.golpe(s.x, s.y, s.z, '#a08a5c', 3, 0);
      else if (s.labor === 'frotar') this.efectos.golpe(s.x, s.y - 0.3, s.z, '#8a8078', 2, 0);
    }
    else if (s.tipo === 'falla') this.efectos.golpe(s.x, s.y + 0.1, s.z, '#a08a5c', 4, 0);
    else if (s.tipo === 'animal') {
      const a = s.animal;
      if (s.que === 'hiere') { this.figura.doler(); this.efectos.sacude = 1; }
      else if (s.que !== 'avisa') this.efectos.golpe(s.x!, s.y!, s.z!, a.def.forma.lomo, 9, 0.3);
    }
    else if (s.tipo === 'gana') for (const o of s.objetos) for (const p of o.piezas) this.taller.visto(`material:${p.material}`);
    if (this.guiada) this.consejero.anotar(s);
    this.alSuceso(s);
  }

  /** Lo que se puede hacer ahora, lo más probable primero. */
  get opciones(): Opcion[] {
    const o = this.recomendada(this.faena.conLaMano);
    return this.camara.oteando ? [...o.filter((x) => x.tipo === 'cuerpo' && x.accion === 'otear'), ...o.filter((x) => x.tipo !== 'cuerpo' || x.accion !== 'otear')] : o;
  }

  /** Si la guía señala el botón, el botón hace justo eso. */
  private recomendada(o: Opcion[]): Opcion[] {
    const c = this.consejero.consejo;
    if (c?.senala !== 'accion') return o;
    const d = c.destino;
    const i = o.findIndex((x) => (x.tipo === 'accion' && x.icono === (c.id === 'sueno' && !d ? 'dormir' : c.icono === 'agua' ? 'agua' : 'fuego') && (c.icono === 'agua' || c.icono === 'dormir' || c.icono === 'calor'))
      || (x.tipo === 'mundo' && !!d && Math.hypot(x.blanco.x - d.x, x.blanco.z - d.z) < 0.2));
    return i > 0 ? [o[i], ...o.filter((_, k) => k !== i)] : o;
  }

  /** Botón grande: golpea, corta o come; sin nada delante, da un golpe al aire. */
  golpear(): void {
    const o = this.faena.conLaHerramienta;
    if (o) this.hacer(o);
    else this.faena.alAire();
  }

  hacer(o: Opcion): void {
    if (o.tipo === 'cuerpo' && o.accion === 'otear') this.camara.oteando = !this.camara.oteando;
    else {
      this.camara.oteando = false;
      this.faena.hacer(o);
    }
  }

  /** Se pone a trabajar delante de todos. `veces`: cuántas seguidas. Si se echa a andar, se deja y no se gasta nada. */
  fabricar(t: TecnicaDef, e: Eleccion, alAcabar: (r: Resultado) => void, veces = 1, hechas = 0): boolean {
    if (this.faena.ocupado || !this.taller.alcanza(t, e)) return false;
    const lejos = this.vida.faltaLugar(t);
    if (lejos) { this.alSuceso({ tipo: 'aviso', texto: `Para esto tienes que estar junto a una ${lejos}.` }); return false; }
    const tipo = t.resultado.lugar;
    const sitio = tipo && this.vida.sitio();
    if (tipo && this.vida.lugares.lleno(tipo)) {
      this.alSuceso({ tipo: 'aviso', texto: `Ya tienes ${LUGARES[tipo].max}. No hace falta otro.` });
      return false;
    }
    if (tipo && !sitio) {
      this.alSuceso({ tipo: 'aviso', texto: 'Aquí no hay sitio. Busca suelo llano y seco.' });
      return false;
    }
    const yo = this.personaje.e;
    const fuego = t.cerca && this.vida.lugares.cerca(t.cerca, yo.x, yo.z, 3.4, yo.y);
    const labor = laborDe(t, this.epoca);
    // Lo que se ve en las manos: a la izquierda lo que se trabaja, a la derecha con qué.
    const cosa = (k?: string) => (k ? this.mochila.disponible.find((o) => claveDe(o) === k) ?? null : null);
    const roles = t.piezas.map((p) => cosa(e[p.rol]));
    const util = t.piezas.findIndex((p) => p.rol === 'percutor' || p.rol === 'util');
    this.obra = {
      t, veces, hechas, rumbo: sitio || fuego ? Math.atan2((sitio || fuego!).x - yo.x, (sitio || fuego!).z - yo.z) : yo.rumbo, izquierda: labor === 'asar' || labor === 'montar' ? null : roles[0], derecha: roles[util > 0 ? util : labor === 'asar' || labor === 'montar' || roles.length === 1 ? 0 : 1],
      ...(sitio ? { lugar: { tipo: tipo!, ...sitio, giro: Math.atan2(yo.x - sitio.x, yo.z - sitio.z), hasta: 0 } } : {}),
    };
    this.faena.fabricar(() => {
      this.faena.parar();
      this.obra = null;
      const r = this.taller.intentar(t, e, !this.vida.faltaLugar(t));
      if (!r) return;
      if (r.objetos.length) this.faena.recibir(r.objetos);
      if (r.lugar) this.vida.montar(r.lugar, sitio || undefined);
      // El lío de otra vuelta empieza con lo que haya: lo elegido puede haberse acabado.
      if (r.bien && hechas + 1 < veces && this.fabricar(t, this.taller.sugerir(t), alAcabar, veces, hechas + 1)) return;
      alAcabar(r);
    }, { dura: duraDe(t) * (veces > 1 ? 0.65 : 1), labor, hacia: sitio || fuego || undefined });
    return true;
  }

  /** Avance de lo que se está fabricando, de 0 a 1, contando todas las vueltas. */
  get avanceObra(): number {
    return this.obra ? (this.obra.hechas + Math.min(1, this.faena.gesto?.t ?? 0)) / this.obra.veces : 0;
  }

  /** La comida se va pasando: al aire, deprisa; guardada, despacio. */
  private pasarComida(): void {
    const dias = this.reloj.dias - this.diaComida;
    if (dias <= 0) return;
    this.diaComida = this.reloj.dias;
    const { inv } = this.mochila;
    const fuera = envejecer(inv.carga, dias, 1, this.catalogo);
    for (const o of fuera) this.mochila.sacar(claveDe(o), 0);
    for (const p of this.tribu.personas) if (p.inv !== inv) envejecer(p.inv.carga, dias, 1, this.catalogo);
    // Ahumar y secar al aire conservan lo de casa.
    const ahumada = (this.sociedad.sabe('conserva') ? 0.45 : 1) * (this.tribu.ingenio.tiene('secadero') ? 0.6 : 1);
    for (const l of this.vida.lugares.lista) if (l.guarda) {
      const q = envejecer(l.guarda, dias, LUGARES[l.tipo].guarda!.ritmo * ahumada, this.catalogo);
      this.tribu.ingenio.pierde(q.length * 2);
      fuera.push(...q);
    }
    for (let i = this.faena.sueltos.length - 1; i >= 0; i--) if (envejecer([this.faena.sueltos[i].o], dias, 1.3, this.catalogo).length) this.faena.sueltos.splice(i, 1);
    if (fuera.length && !this.salto) this.alSuceso({ tipo: 'pasada', objetos: fuera });
  }

  /** Deja pasar el tiempo sin mirarlo. Se para solo si ocurre algo gordo. */
  saltar(cuanto: Cuanto): void {
    if (this.salto || this.dentro) return;
    this.siguiendo = null;
    this.pausado = true;
    this.salto = new Salto({ tribu: this.tribu, sociedad: this.sociedad, reloj: this.reloj, repasar: () => { this.vida.lugares.limpiar(); this.pasarComida(); } }, cuanto);
    this.aprende.pasa('salto');
  }
  /** Se sigue contando desde donde se paró. */
  seguirSalto(s: Salto): void {
    const { hasta } = s;
    this.saltar('anio');
    if (this.salto) this.salto.hasta = Math.max(hasta, this.reloj.dias + 0.05);
  }
  /** Un poco de salto en cada fotograma: ni se cuelga ni va tan deprisa que no se lea nada. */
  private pasarSalto(dt: number): void {
    const s = this.salto!, tope = performance.now() + 12, meta = this.reloj.dias + dt * Math.max(0.55, (s.hasta - s.desde) / 7);
    while (!s.acabado && this.reloj.dias < meta && performance.now() < tope) s.paso();
    if (!s.acabado) return;
    s.acabar();
    this.salto = null;
    this.vida.fauna.vaciar();
    this.recursos.refrescar(this.centro.x, this.centro.z);
    this.alSaltar(s);
  }

  /** Duerme hasta el amanecer. La interfaz pone el fundido. */
  dormir(): void {
    this.vida.dormir();
    if (this.guiada) this.consejero.durmio();
    this.tribu.amanecer();
    this.faena.parar();
    this.recordar();
  }

  /** Se despierta en el refugio después de caer. */
  recuperar(): void {
    const q = this.vida.recuperar();
    const r = this.guiada ? q : this.tribu.campamento;
    this.faena.parar();
    this.viajar(r.x, r.z);
  }

  /** Mira alrededor: descubre mapa y lugares, y deja que vuelva a crecer lo recogido. */
  private mirar(): void {
    const c = this.centro;
    this.recursos.refrescar(c.x, c.z);
    this.vida.lugares.limpiar();
    this.pasarComida();
    for (const v of this.tribu.vistos) if (v.startsWith('material:')) this.taller.visto(v);
    // Lo que descubre cualquiera lo sabe toda la tribu. Se pregunta a una persona cada vez.
    const otra = this.tribu.personas[this.turnoMira++ % this.tribu.personas.length];
    if (otra !== this.dentro) {
      this.mapa.ver(otra.e.x, otra.e.z, 130 + limitar(otra.e.y, 0, 300));
      const h = otra.viaje ? undefined : this.llegaA(otra.e.x, otra.e.z);
      if (h) this.alSuceso({ tipo: 'aviso', texto: `${otra.def.nombre} ha encontrado un lugar: ${h}.` });
      // El cuaderno es de todos: lo que ve cualquiera queda apuntado.
      const { e } = otra;
      if (!this.guiada && !otra.dormida) {
        for (const a of this.vida.fauna.vivos) if (Math.hypot(a.x - e.x, a.z - e.z) < 34 && this.taller.visto(`animal:${a.def.id}`)) this.alSuceso({ tipo: 'apunta', nombre: a.def.nombre });
        for (const p of this.vida.peces.vivos) if (Math.hypot(p.x - e.x, p.z - e.z) < 7) this.taller.visto(`pez:${p.def.id}`);
        for (const b of this.recursos.alAlcance(e.x, e.y, e.z, 2.5)) if ('cientifico' in b.elemento) this.taller.visto(`planta:${b.elemento.id}`);
      }
    }
    if (!this.dentro) return;
    const e = this.personaje.e;
    this.mapa.ver(e.x, e.z, 150 + limitar(e.y * 1.1, 0, 380));
    // Lo que se ha tenido cerca pasa al cuaderno.
    const apuntes: string[] = [];
    const nuevo = (clave: string, nombre: string) => { if (this.taller.visto(clave)) apuntes.push(nombre); };
    for (const a of this.vida.fauna.vivos) if (Math.hypot(a.x - e.x, a.z - e.z) < 34) nuevo(`animal:${a.def.id}`, a.def.nombre);
    for (const p of this.vida.peces.vivos) if (Math.hypot(p.x - e.x, p.z - e.z) < 6) nuevo(`pez:${p.def.id}`, p.def.nombre);
    for (const b of this.recursos.alAlcance(e.x, e.y, e.z, 2.5)) if ('cientifico' in b.elemento) nuevo(`planta:${b.elemento.id}`, b.elemento.nombre);
    if (apuntes.length) this.alSuceso({ tipo: 'apunta', nombre: apuntes[0] + (apuntes.length > 1 ? ` y ${apuntes.length - 1} más` : '') });
    const h = this.llegaA(e.x, e.z);
    if (h) this.alSuceso({ tipo: 'aviso', texto: `Has llegado a ${h}.` });
    if (!this.guiada) { this.sociedad.saludar(e.x, e.z); this.sociedad.pisa(e.x, e.z); }
  }
  /** Nombre del lugar que se acaba de descubrir, si es nuevo. */
  private llegaA(x: number, z: number, margen = 45): string | undefined {
    return this.epoca.mundo.hitos.find((h) => {
      if (!enUso(h, this.epoca, this.reloj)) return false;
      const c = this.gen.colocados.find((q) => q.hito === h.id) ?? h;
      return Math.hypot(c.x - x, c.z - z) < Math.max(margen, 'radio' in h ? h.radio : 45) && this.taller.visto(`hito:${h.id}`);
    })?.nombre;
  }

  /** Listo cuando lo cercano está a pleno detalle y con obstáculos. */
  get listo(): boolean {
    return this.carga >= 1;
  }

  fotograma(ms: number, entrada: Entrada): void {
    const dt = Math.min(ms, 100) / 1000;
    this.cuadro++;
    const e = this.personaje.e;
    if (this.ritmo.medir(ms) && this.listo) this.redimensionar();

    const dentro = this.dentro;
    if (this.salto && this.listo) this.pasarSalto(dt);
    if (!this.pausado && this.listo) {
      const marcha = dentro ? 1 : this.marcha;
      let giro = 0;
      let orden: Ordenes = SIN_ORDENES;
      if (dentro) {
        entrada.leerTeclado();
        const yaw = this.camara.yaw;
        if (entrada.giroX || entrada.giroY) this.camara.girar(entrada.giroX, entrada.giroY, this.op);
        giro = Math.abs(normalizarAngulo(this.camara.yaw - yaw));
        if (entrada.zoom !== 1) this.camara.acercarse(entrada.zoom);
        const s = Math.sin(this.camara.yaw);
        const c = Math.cos(this.camara.yaw);
        orden = {
          x: s * entrada.y - c * entrada.x,
          z: c * entrada.y + s * entrada.x,
          fuerza: entrada.fuerza,
          esprintar: entrada.aTope,
          saltar: entrada.tomarSalto(),
        };
        if (entrada.fuerza > 0.05) this.camara.oteando = false;
        // Al trabajar se le ve de cara; se queda así mientras siga abierto el panel y vuelve en cuanto se mueve.
        const cam = this.camara;
        if (this.obra) { if (!this.quieta) cam.obra = this.obra.rumbo; this.finObra = 1.4; }
        else if (cam.obra !== null) {
          this.finObra -= dt;
          if (entrada.fuerza > 0.05 || giro > 0.002 || (!this.aparte && this.finObra < 0)) cam.obra = null;
        }
      } else this.vida.foco = this.centro;
      this.acumulado = Math.min(this.acumulado + dt * marcha, PASO * 6 * Math.max(1, marcha));
      while (this.acumulado >= PASO) {
        this.acumulado -= PASO;
        if (dentro) {
          this.recordar();
          this.personaje.paso(orden, PASO);
          this.faena.paso(PASO, entrada.fuerza > 0.05 || orden.saltar);
        }
        this.vida.paso(PASO);
        this.acumGente += PASO;
        if (this.acumGente >= PASO_GENTE - 1e-6) {
          this.acumGente = Math.max(0, this.acumGente - PASO_GENTE);
          this.tribu.paso(PASO_GENTE);
          if (!this.guiada) this.sociedad.paso(PASO_GENTE);
        }
        if (this.obra && !this.faena.ocupado) {
          this.obra = null;
          this.alSuceso({ tipo: 'aviso', texto: 'Lo dejas a medias. No se ha gastado nada.' });
        }
        if (dentro) orden.saltar = false;
      }
      // Un salto pulsado en un fotograma sin paso de simulación no se pierde.
      if (orden.saltar) entrada.saltar();
      this.reloj.avanzar(dt * marcha, this.velocidadTiempo);
      if (this.guiada) this.consejero.paso(dt, giro);
      this.segundosJugados += dt;
      if (this.segundosJugados > this.proximaMirada) {
        this.proximaMirada = this.segundosJugados + 0.6;
        this.mirar();
      }
      this.alta.actualizar(dt, this.siguiendo && Gente.sitio(this.siguiendo, this.entreGente));
      this.fuera = limitar(this.fuera + (dentro ? -dt : dt) / (this.quieta ? 0.01 : TRANSITO), 0, 1);
      if (!this.guiada && !dentro) {
        const o = this.ocupado();
        // Las preguntas cuentan minutos de verdad, no del reloj del juego: con prisa no llegan a pares.
        this.asuntos.paso(this.marcha ? dt : 0, o.ventana || !this.mirandoDesdeFuera || !this.marcha, o.mira);
        const noche = this.tribu.esNoche;
        if (noche !== this.eraNoche) { this.eraNoche = noche; if (noche) this.aprende.pasa('noche'); }
      }
    } else if (this.preguntando && this.listo) this.alta.actualizar(dt, null);
    entrada.giroX = entrada.giroY = 0;
    entrada.zoom = 1;

    const t = this.acumulado / PASO;
    const x = dentro ? mezclar(this.previa.x, e.x, t) : this.alta.fx;
    const y = dentro ? mezclar(this.previa.y, e.y, t) : this.alta.fy;
    const z = dentro ? mezclar(this.previa.z, e.z, t) : this.alta.fz;
    const v = Math.hypot(e.vx, e.vz);
    if (dentro && (!this.pausado || !this.listo)) {
      this.camara.actualizar(dt, this.solido, x, y, z, {
        rumbo: e.rumbo, velocidad: v, alturaOjos: this.figura.alturaOjos(this.personaje), pendiente: this.personaje.pendiente,
      }, this.op);
    }

    const k = this.camara;
    // Al esprintar el campo de visión se abre un poco; al otear se cierra como un catalejo.
    const paso = suave(0, 1, this.fuera);
    const fov = mezclar(mezclar(60 + limitar((v - 5) / 3, 0, 1) * 6, 26, k.oteo), this.alta.fov, paso);
    if (Math.abs(fov - this.lente.fov) > 0.05) {
      // Desde fuera la lente tiene que coincidir con lo que calcula la cámara para acertar con el dedo.
      this.lente.fov = paso === 1 ? fov : this.lente.fov + (fov - this.lente.fov) * Math.min(1, dt * 7);
      this.lente.updateProjectionMatrix();
    }
    const cerca = Math.max(0.25, this.alta.dist * 0.03 * paso);
    if (Math.abs(cerca / this.lente.near - 1) > 0.1) {
      this.lente.near = cerca;
      this.lente.updateProjectionMatrix();
    }
    if (Math.abs(this.aparte - this.aparta) > 0.002) {
      this.aparta += (this.aparte - this.aparta) * Math.min(1, dt * 9);
      const w = window.innerWidth, h = window.innerHeight;
      this.lente.setViewOffset(w, h, this.aparta * w, 0, w, h);
    }
    const tiembla = this.efectos.sacude ** 2 * 0.06;
    this.lente.position.set(k.ox + (Math.random() - 0.5) * tiembla, k.oy + (Math.random() - 0.5) * tiembla, k.oz);
    const cp = Math.cos(k.miraPitch);
    this.lente.up.set(0, 1, 0);
    // Se mira en la dirección de la cámara, no al personaje: así el recorte de distancia no la inclina.
    this.lente.lookAt(k.ox + Math.sin(k.miraYaw) * cp, k.oy - Math.sin(k.miraPitch), k.oz + Math.cos(k.miraYaw) * cp);
    if (paso > 0) {
      const q = this.alta, p = q.pitch;
      this.qa.copy(this.lente.quaternion);
      const px = this.lente.position.x, py = this.lente.position.y, pz = this.lente.position.z;
      this.lente.position.set(q.ox, q.oy, q.oz);
      this.lente.lookAt(q.ox + Math.sin(q.yaw) * Math.cos(p), q.oy - Math.sin(p), q.oz + Math.cos(q.yaw) * Math.cos(p));
      this.qb.copy(this.lente.quaternion);
      this.lente.position.set(mezclar(px, q.ox, paso), mezclar(py, q.oy, paso), mezclar(pz, q.oz, paso));
      this.lente.quaternion.copy(this.qa).slerp(this.qb, paso);
    }
    this.lente.updateMatrixWorld();

    U.uTiempo.value = (U.uTiempo.value + dt) % 3600;
    U.uOjo.value.copy(this.lente.position);
    U.uJugador.value.set(x, y, z);
    if (dentro) U.uCentro.value.copy(this.lente.position); else U.uCentro.value.set(x, y, z);

    this.cuadrilla.trabajar(5);
    const montado = this.terreno.montar(this.listo ? 2 : 24);
    if (montado || performance.now() - this.ultimaRevision > 180 || !this.listo) {
      this.ultimaRevision = performance.now();
      this.terreno.actualizar(x, z);
      const c = this.tribu.campamento;
      this.vegetacion.actualizar(x, z, [{ x: c.x, z: c.z, r: 112 }, ...this.tribu.personas.filter((p) => !p.viaje && Math.hypot(p.e.x - c.x, p.e.z - c.z) > 75).map((p) => ({ x: p.e.x, z: p.e.z, r: 40 }))]);
      if (!this.listo) this.medirCarga(x, z);
    }

    this.cielo.cubrir(dentro ? 0 : this.alta.dist * 1.15);
    // En un salto el sol no parpadea: se queda en la mañana y solo cambia con la estación.
    this.cielo.actualizar(this.salto ? new Reloj(this.reloj.def, Math.floor(this.reloj.dias) + 0.34) : this.reloj, x, y, z);
    if (this.cuadro % 90 === 2) this.terreno.senderos(this.tribu.andares, this.tribu.campamento);
    if (this.cuadro % 20 === 1) this.nubes.actualizar(this.reloj.dias);
    if (dentro) this.pintarManejada(x, y, z, this.pausado ? 0 : dt);
    const pasa = this.pausado ? 0 : dt * (dentro ? 1 : this.marcha);
    this.gente.actualizar(dentro, this.entreGente, this.lente, pasa);
    this.gente.marcar(dentro ? [] : this.elegidas, this.entreGente, performance.now() / 1000, this.alta.dist, (a, b) => Math.max(this.suelo.en(a, b), this.gen.agua(a, b, this.ag).nivel), dentro ? null : this.tocada);
    this.faunaR.actualizar(this.vida.fauna.vivos, this.vida.entrePasos, U.uTiempo.value, pasa);
    this.pueblos.actualizar(x, z, pasa, this.reloj.dias, this.lente);
    const l = this.vida.lugares, todos = this.pueblos.lugares.length ? new Lugares([...l.lista, ...this.pueblos.lugares], () => this.reloj.dias) : l;
    this.lugaresR.actualizar(todos, x, z, U.uTiempo.value, limitar(0.5 - direccionSol(this.reloj)[1] * 2, 0, 1), dentro && this.lente.position);
    this.humo.actualizar(this.guiada ? this.consejero.g.humo : this.humoCerca(x, z), (a, b) => this.gen.altura(a, b), U.uTiempo.value, limitar(direccionSol(this.reloj)[1] * 2 + 0.5, 0.25, 1), x, z);
    this.lugaresR.volar(this.vida.proyectiles);
    const o = this.tribu.obra;
    if (this.obra?.lugar || !o) this.lugaresR.levantar(this.obra?.lugar ?? null, this.avanceObra);
    else this.lugaresR.levantar({ ...o, hasta: 0, dato: { cauce: o.cauce, limpia: 1, fase: 'tierra', agua: 0 } }, o.hecho / o.total);
    this.pecesR.actualizar(this.vida.peces.vivos, this.vida.sedal, this.vida.entrePasos, U.uTiempo.value, this.figura.posicionMano(this.punta));
    this.sueltosR.actualizar(this.faena.sueltos);
    this.efectos.actualizar(this.pausado ? 0 : dt);
    this.efectos.senalar(!dentro || this.pausado || k.oteando || this.aparte ? null : this.dondeSenalar(), U.uTiempo.value);
    // En primera línea de cueva o pared, mejor sin cuerpo que con la cámara dentro de la cabeza.
    if (dentro) this.figura.raiz.visible = Math.hypot(this.lente.position.x - x, this.lente.position.y - y - 1.1, this.lente.position.z - z) > 0.75;
    this.mancha.visible = !!dentro && CALIDADES[this.op.calidad].sombras === 0;
    if (this.mancha.visible) this.ponerMancha(x, y, z);
    if (dentro) this.vegetacion.dibujar(this.lente, Math.hypot(k.ox - k.px, k.oy - k.py, k.oz - k.pz));
    else this.vegetacion.dibujar(this.lente, this.alta.dist, Math.sin(this.alta.pitch) * this.alta.dist, this.cielo.radio);
    // La sombra se renueva un fotograma sí y otro no: media factura y no se nota.
    this.gl.shadowMap.needsUpdate = this.cuadro % 2 === 0 || !this.listo;
    this.gl.render(this.escena, this.lente);
  }

  /** El fuego de otra tribu que se vería desde aquí. */
  private humoCerca(x: number, z: number): { x: number; z: number } | null {
    let mejor = null, d0 = 2600;
    for (const p of this.epoca.vecinos.pueblos) {
      const s = this.sociedad.sitio(p.id), d = Math.hypot(s.x - x, s.z - z);
      if (d < d0) { d0 = d; mejor = s; }
    }
    return mejor;
  }

  /** La persona a la que se maneja, con lo que tiene en las manos. */
  private pintarManejada(x: number, y: number, z: number, dt: number): void {
    const mano = this.mochila.inv.mano;
    const der = this.obra ? this.obra.derecha : this.mochila.enMano;
    const izq = this.obra?.izquierda ?? null;
    const firma = this.obra ? `obra ${der && claveDe(der)} ${izq && claveDe(izq)}` : mano;
    if (firma !== this.enMano) {
      this.enMano = firma;
      this.figura.sostener(izq && this.vitrina.de(izq));
      this.figura.empunar(der && this.vitrina.de(der), !!der && this.catalogo.objetos.get(der.def)!.forma === 'lanza');
    }
    this.figura.actualizar(this.personaje, x, y, z, this.personaje.e.rumbo, dt, this.faena.gesto);
    this.figura.vestir(!!this.mochila.inv.puesto);
  }

  private dondeSenalar(): { x: number; y: number; z: number } | null {
    const caza = this.faena.conLaHerramienta;
    if (!this.faena.ocupado && caza?.tipo === 'accion' && caza.punto) return { x: caza.punto.x, y: caza.punto.y + this.altoDe(caza) + 0.45, z: caza.punto.z };
    const cosa = this.faena.conLaMano.find((x) => (x.tipo === 'accion' && !!x.punto) || x.tipo === 'suelto' || (x.tipo === 'mundo' && x.blanco.elemento.modelo !== 'hierba'));
    const o = cosa ?? this.faena.conLaHerramienta;
    if (this.faena.ocupado || !o) return null;
    if (o.tipo === 'accion') return o.punto ? { x: o.punto.x, y: o.punto.y + 1, z: o.punto.z } : null;
    if (o.tipo === 'suelto') return { x: o.blanco.x, y: o.blanco.y + 0.55, z: o.blanco.z };
    if (o.tipo !== 'mundo') return null;
    const b = o.blanco;
    if (b.elemento.capa === 'baja') return { x: b.x, y: b.y + 0.6, z: b.z };
    // En lo grande, la señal va en el lado del personaje.
    const e = this.personaje.e;
    const d = Math.hypot(b.x - e.x, b.z - e.z) || 1;
    const q = Math.max(0, d - b.distancia - 0.1) / d;
    return { x: b.x + (e.x - b.x) * (1 - q) * 0.4, y: e.y + 1.75, z: b.z + (e.z - b.z) * (1 - q) * 0.4 };
  }

  private altoDe(a: Accion): number {
    const v = this.vida.fauna.vivos.find((q) => q === (a.punto as unknown));
    return v ? v.def.forma.alto * v.escala * 1.35 : 0.6;
  }

  private ponerMancha(x: number, y: number, z: number): void {
    const s = this.solido.apoyo(x, z, y);
    const gx = this.solido.apoyo(x + 0.4, z, y) - this.solido.apoyo(x - 0.4, z, y);
    const gz = this.solido.apoyo(x, z + 0.4, y) - this.solido.apoyo(x, z - 0.4, y);
    const n = new Vector3(-gx, 0.8, -gz).normalize();
    this.mancha.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n));
    this.mancha.position.set(x, s, z).addScaledVector(n, 0.05);
    const aire = limitar(1 - (y - s) / 4, 0, 1);
    this.mancha.scale.setScalar(this.personaje.e.modo === 'nadar' ? 0.001 : aire);
  }

  private medirCarga(x: number, z: number): void {
    const falta = this.terreno.faltan + this.vegetacion.faltan + (this.hayAgua ? 0 : 20);
    this.faltaInicial = Math.max(this.faltaInicial, falta);
    const L = CAPAS.alta.lado;
    const cx = Math.floor(x / L);
    const cz = Math.floor(z / L);
    let cerca = true;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cerca &&= this.solido.tiene(cx + i, cz + j);
    const p = 1 - falta / Math.max(1, this.faltaInicial);
    // Se puede empezar en cuanto el terreno está completo; los árboles lejanos llegan andando.
    if (this.terreno.faltan === 0 && this.hayAgua && cerca && this.vegetacion.faltan < 60) {
      this.carga = 1;
      this.camara.colocar(this.personaje.e.x, this.personaje.e.y, this.personaje.e.z);
      this.alta.colocar(this.alta.fx, this.alta.fz);
    } else this.carga = Math.min(0.99, Math.max(this.carga, p));
  }

  agacharse(): void {
    const e = this.personaje.e;
    if (e.modo === 'suelo') e.agachado = !e.agachado;
  }

  /** Solo para depurar: aparece en otro lugar. */
  viajar(x: number, z: number): void {
    if (!this.dentro) { this.siguiendo = null; this.alta.colocar(x, z); return; }
    const e = this.personaje.e;
    Object.assign(e, { x, z, y: this.suelo.en(x, z), vx: 0, vy: 0, vz: 0, modo: 'aire', energia: 100 });
    this.recordar();
    this.vida.fauna.vaciar();
    this.carga = 0;
    this.faltaInicial = 0;
    this.camara.colocar(e.x, e.y, e.z);
  }

  partida(): Partida {
    const k = this.camara, yo = this.tribu.tu;
    return {
      juego: 'creciente', version: VERSION, epoca: this.epoca.info.id, tierra: this.tierra, semilla: this.gen.semilla, dias: this.reloj.dias,
      personaje: { ...yo.e }, camara: { yaw: k.yaw, pitch: k.pitch, zoom: k.zoom },
      inventario: yo.inv, saber: this.taller.saber, mapa: this.mapa.guardar(), cambios: this.recursos.cambios, sueltos: this.faena.sueltos,
      cuerpo: yo.cuerpo, lugares: this.vida.lugares.lista, cazados: this.vida.fauna.cazados, refugio: this.vida.refugio, guia: this.consejero.g, tribu: this.tribu.guardar(), sociedad: this.sociedad.g, asuntos: this.asuntos.g, aprender: this.aprende.g,
      segundosJugados: Math.round(this.segundosJugados), guardada: new Date().toISOString(),
    };
  }

  estadisticas(): string {
    const i = this.gl.info;
    const e = this.personaje.e;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const px = this.gl.getPixelRatio();
    return [
      `${(1000 / this.ritmo.media).toFixed(0)} fps · peor ${this.ritmo.peor.toFixed(0)} ms`,
      `dibujado ${i.render.calls} · ${(i.render.triangles / 1000).toFixed(0)}k triángulos`,
      `memoria ${mem ? (mem.usedJSHeapSize / 1048576).toFixed(0) + ' MB' : 'n. d.'} · ${i.memory.geometries} geom.`,
      `resolución ×${px.toFixed(2)} (${Math.round(window.innerWidth * px)}×${Math.round(window.innerHeight * px)})`,
      `parcelas ${this.terreno.visibles} (faltan ${this.terreno.faltan}) · plantas ${this.vegetacion.ejemplares} (faltan ${this.vegetacion.faltan})`,
      `x ${e.x.toFixed(0)}  z ${e.z.toFixed(0)}  alt ${e.y.toFixed(1)} · ${this.gen.biomaDominante(e.x, e.z)}`,
      `${e.modo} · ${Math.hypot(e.vx, e.vz).toFixed(1)} m/s · pend ${((Math.atan(this.personaje.pendiente) * 180) / Math.PI).toFixed(0)}° · energía ${e.energia.toFixed(0)}`,
      `animales ${this.vida.fauna.vivos.length} · peces ${this.vida.peces.vivos.length} · aire ${this.vida.aire.toFixed(0)} °C, abrigo +${this.vida.abrigo.toFixed(0)}`,
      `semilla ${this.gen.semilla}`,
    ].join('\n');
  }

  liberar(): void {
    this.cuadrilla.cerrar();
    this.terreno.liberar();
    this.vegetacion.liberar();
    this.agua.liberar();
    this.cielo.liberar();
    this.vitrina.liberar();
    this.efectos.liberar();
    this.faunaR.liberar();
    this.lugaresR.liberar();
    this.pecesR.liberar();
    this.humo.liberar();
    this.gente.liberar();
    this.pueblos.liberar();
  }
}
