import { BasicShadowMap, CircleGeometry, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer } from 'three';
import { Camara } from './camara/camara';
import { EPOCAS } from './epocas';
import type { Entrada } from './entrada/entrada';
import type { Partida } from './guardado/partida';
import { VERSION } from './guardado/partida';
import { inventarioVacio } from './sim/datos/inventario';
import type { Epoca, Objeto, TecnicaDef } from './sim/datos/tipos';
import type { Lugar } from './sim/lugares';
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
import { Generador } from './sim/mundo/generador';
import { SueloVisible } from './sim/mundo/malla';
import { MundoSolido } from './sim/mundo/obstaculos';
import { CAPAS, listaElementos } from './sim/mundo/plantas';
import { limitar, mezclar, normalizarAngulo } from './sim/nucleo/mates';
import { Personaje, estadoInicial } from './sim/personaje/personaje';
import { Reloj, direccionSol } from './sim/tiempo';
import { AguaRender } from './render/agua';
import { CALIDADES } from './render/calidad';
import { Cielo } from './render/cielo';
import { U } from './render/comunes';
import { FaunaRender } from './render/fauna';
import { Figura } from './render/figura';
import { Humo } from './render/humo';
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

/** Lo que se está fabricando ahora mismo. */
export interface Obra { t: TecnicaDef; veces: number; hechas: number; rumbo: number; lugar?: Lugar; izquierda: Objeto | null; derecha: Objeto | null }

/** Une simulación y render. Vive mientras dura una partida. */
export class Juego {
  readonly epoca: Epoca;
  readonly gen: Generador;
  readonly solido: MundoSolido;
  readonly personaje: Personaje;
  readonly reloj: Reloj;
  readonly camara = new Camara();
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
  private figura = new Figura();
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
  private limite: number;

  constructor(private gl: WebGLRenderer, private op: Opciones, epocaId: string, semilla: number, partida?: Partida) {
    this.epoca = EPOCAS[epocaId];
    if (!this.epoca) throw new Error(`Época desconocida: ${epocaId}`);
    this.gen = new Generador(this.epoca, semilla);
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
    this.taller.alHacer = (t) => this.consejero.hizo(t);
    this.faunaR = new FaunaRender(this.epoca.animales);
    this.lugaresR = new LugaresRender(this.vitrina);
    this.pecesR = new PecesRender(this.epoca.peces);
    for (const o of inv.carga) for (const p of o.piezas) this.taller.visto(`material:${p.material}`);
    if (partida) Object.assign(this.camara, partida.camara);
    else this.camara.yaw = i.rumbo;
    this.camara.colocar(estado.x, estado.y, estado.z);
    this.recordar();

    this.cuadrilla = new Cuadrilla(epocaId, semilla);
    const c = CALIDADES[op.calidad];
    this.terreno = new Terreno(this.cuadrilla, c.detalle);
    this.vegetacion = new Vegetacion(this.cuadrilla, elementos, this.solido, this.recursos, c);
    this.cielo = new Cielo(this.escena, this.epoca.info.tiempo.latitud);
    this.mancha = new Mesh(new CircleGeometry(0.42, 14), new MeshBasicMaterial({ color: '#1a1408', transparent: true, opacity: 0.34, depthWrite: false }));
    this.mancha.renderOrder = 1;
    this.escena.add(this.terreno.grupo, this.agua.grupo, this.vegetacion.grupo, this.nubes.malla, this.figura.raiz, this.mancha, this.sueltosR.malla, this.efectos.grupo, this.faunaR.grupo, this.lugaresR.grupo, this.pecesR.grupo, this.humo.grupo);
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
    this.terreno.detalle = c.detalle;
    this.vegetacion.cambiarCalidad(c);
    this.cielo.cambiarCalidad(c);
    this.mancha.visible = c.sombras === 0;
    this.redimensionar();
  }

  redimensionar(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const c = CALIDADES[this.op.calidad];
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, c.resolucion) * this.ritmo.escala);
    this.gl.setSize(w, h, false);
    this.lente.aspect = w / h;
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
    this.consejero.anotar(s);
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
    for (const l of this.vida.lugares.lista) if (l.guarda) fuera.push(...envejecer(l.guarda, dias, LUGARES[l.tipo].guarda!.ritmo, this.catalogo));
    for (let i = this.faena.sueltos.length - 1; i >= 0; i--) if (envejecer([this.faena.sueltos[i].o], dias, 1.3, this.catalogo).length) this.faena.sueltos.splice(i, 1);
    if (fuera.length) this.alSuceso({ tipo: 'pasada', objetos: fuera });
  }

  /** Duerme hasta el amanecer. La interfaz pone el fundido. */
  dormir(): void {
    this.vida.dormir();
    this.consejero.durmio();
    this.faena.parar();
    this.recordar();
  }

  /** Se despierta en el refugio después de caer. */
  recuperar(): void {
    const r = this.vida.recuperar();
    this.faena.parar();
    this.viajar(r.x, r.z);
  }

  /** Mira alrededor: descubre mapa y lugares, y deja que vuelva a crecer lo recogido. */
  private mirar(): void {
    const e = this.personaje.e;
    this.mapa.ver(e.x, e.z, 150 + limitar(e.y * 1.1, 0, 380));
    this.recursos.refrescar(e.x, e.z);
    this.vida.lugares.limpiar();
    this.pasarComida();
    // Lo que se ha tenido cerca pasa al cuaderno.
    const apuntes: string[] = [];
    const nuevo = (clave: string, nombre: string) => { if (this.taller.visto(clave)) apuntes.push(nombre); };
    for (const a of this.vida.fauna.vivos) if (Math.hypot(a.x - e.x, a.z - e.z) < 34) nuevo(`animal:${a.def.id}`, a.def.nombre);
    for (const p of this.vida.peces.vivos) if (Math.hypot(p.x - e.x, p.z - e.z) < 6) nuevo(`pez:${p.def.id}`, p.def.nombre);
    for (const b of this.recursos.alAlcance(e.x, e.y, e.z, 2.5)) if ('cientifico' in b.elemento) nuevo(`planta:${b.elemento.id}`, b.elemento.nombre);
    if (apuntes.length) this.alSuceso({ tipo: 'apunta', nombre: apuntes[0] + (apuntes.length > 1 ? ` y ${apuntes.length - 1} más` : '') });
    for (const h of this.epoca.mundo.hitos) {
      const c = this.gen.colocados.find((q) => q.hito === h.id) ?? h;
      if (Math.hypot(c.x - e.x, c.z - e.z) < ('radio' in h ? h.radio : 45) && this.taller.visto(`hito:${h.id}`)) {
        this.alSuceso({ tipo: 'aviso', texto: `Has llegado a ${h.nombre}.` });
      }
    }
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

    if (!this.pausado && this.listo) {
      entrada.leerTeclado();
      const yaw = this.camara.yaw;
      if (entrada.giroX || entrada.giroY) this.camara.girar(entrada.giroX, entrada.giroY, this.op);
      const giro = Math.abs(normalizarAngulo(this.camara.yaw - yaw));
      if (entrada.zoom !== 1) this.camara.acercarse(entrada.zoom);
      const s = Math.sin(this.camara.yaw);
      const c = Math.cos(this.camara.yaw);
      const orden = {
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
      this.acumulado = Math.min(this.acumulado + dt, PASO * 6);
      while (this.acumulado >= PASO) {
        this.recordar();
        this.personaje.paso(orden, PASO);
        this.faena.paso(PASO, entrada.fuerza > 0.05 || orden.saltar);
        this.vida.paso(PASO);
        if (this.obra && !this.faena.ocupado) {
          this.obra = null;
          this.alSuceso({ tipo: 'aviso', texto: 'Lo dejas a medias. No se ha gastado nada.' });
        }
        orden.saltar = false;
        this.acumulado -= PASO;
      }
      // Un salto pulsado en un fotograma sin paso de simulación no se pierde.
      if (orden.saltar) entrada.saltar();
      this.reloj.avanzar(dt, this.velocidadTiempo);
      this.consejero.paso(dt, giro);
      this.segundosJugados += dt;
      if (this.segundosJugados > this.proximaMirada) {
        this.proximaMirada = this.segundosJugados + 0.6;
        this.mirar();
      }
    }
    entrada.giroX = entrada.giroY = 0;
    entrada.zoom = 1;

    const t = this.acumulado / PASO;
    const x = mezclar(this.previa.x, e.x, t);
    const y = mezclar(this.previa.y, e.y, t);
    const z = mezclar(this.previa.z, e.z, t);
    const v = Math.hypot(e.vx, e.vz);
    if (!this.pausado || !this.listo) {
      this.camara.actualizar(dt, this.solido, x, y, z, {
        rumbo: e.rumbo, velocidad: v, alturaOjos: this.figura.alturaOjos(this.personaje), pendiente: this.personaje.pendiente,
      }, this.op);
    }

    const k = this.camara;
    // Al esprintar el campo de visión se abre un poco; al otear se cierra como un catalejo.
    const fov = mezclar(60 + limitar((v - 5) / 3, 0, 1) * 6, 26, k.oteo);
    if (Math.abs(fov - this.lente.fov) > 0.05) {
      this.lente.fov += (fov - this.lente.fov) * Math.min(1, dt * 7);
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
    this.lente.updateMatrixWorld();

    U.uTiempo.value = (U.uTiempo.value + dt) % 3600;
    U.uOjo.value.copy(this.lente.position);
    U.uJugador.value.set(x, y, z);

    this.cuadrilla.trabajar(5);
    const montado = this.terreno.montar(this.listo ? 2 : 24);
    if (montado || performance.now() - this.ultimaRevision > 180 || !this.listo) {
      this.ultimaRevision = performance.now();
      this.terreno.actualizar(x, z);
      this.vegetacion.actualizar(x, z);
      if (!this.listo) this.medirCarga(x, z);
    }

    this.cielo.actualizar(this.reloj, x, y, z);
    if (this.cuadro % 20 === 1) this.nubes.actualizar(this.reloj.dias);
    const mano = this.mochila.inv.mano;
    const der = this.obra ? this.obra.derecha : this.mochila.enMano;
    const izq = this.obra?.izquierda ?? null;
    const firma = this.obra ? `obra ${der && claveDe(der)} ${izq && claveDe(izq)}` : mano;
    if (firma !== this.enMano) {
      this.enMano = firma;
      const o = der;
      this.figura.sostener(izq && this.vitrina.de(izq));
      this.figura.empunar(o && this.vitrina.de(o), !!o && this.catalogo.objetos.get(o.def)!.forma === 'lanza');
    }
    this.figura.actualizar(this.personaje, x, y, z, e.rumbo, this.pausado ? 0 : dt, this.faena.gesto);
    this.figura.vestir(!!this.mochila.inv.puesto);
    this.faunaR.actualizar(this.vida.fauna.vivos, this.vida.entrePasos, U.uTiempo.value, this.pausado ? 0 : dt);
    this.lugaresR.actualizar(this.vida.lugares, x, z, U.uTiempo.value, limitar(0.5 - direccionSol(this.reloj)[1] * 2, 0, 1));
    this.humo.actualizar(this.consejero.g.humo, (a, b) => this.gen.altura(a, b), U.uTiempo.value, limitar(direccionSol(this.reloj)[1] * 2 + 0.5, 0.25, 1), x, z);
    this.lugaresR.volar(this.vida.proyectiles);
    this.lugaresR.levantar(this.obra?.lugar ?? null, this.avanceObra);
    this.pecesR.actualizar(this.vida.peces.vivos, this.vida.sedal, this.vida.entrePasos, U.uTiempo.value, this.figura.posicionMano(this.punta));
    this.sueltosR.actualizar(this.faena.sueltos);
    this.efectos.actualizar(this.pausado ? 0 : dt);
    this.efectos.senalar(this.pausado || k.oteando || this.aparte ? null : this.dondeSenalar(), U.uTiempo.value);
    // En primera línea de cueva o pared, mejor sin cuerpo que con la cámara dentro de la cabeza.
    this.figura.raiz.visible = Math.hypot(k.ox - x, k.oy - y - 1.1, k.oz - z) > 0.75;
    if (this.mancha.visible) this.ponerMancha(x, y, z);
    this.vegetacion.dibujar(this.lente, Math.hypot(k.ox - k.px, k.oy - k.py, k.oz - k.pz));
    // La sombra se renueva un fotograma sí y otro no: media factura y no se nota.
    this.gl.shadowMap.needsUpdate = this.cuadro % 2 === 0 || !this.listo;
    this.gl.render(this.escena, this.lente);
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
      this.camara.colocar(x, this.personaje.e.y, z);
    } else this.carga = Math.min(0.99, Math.max(this.carga, p));
  }

  agacharse(): void {
    const e = this.personaje.e;
    if (e.modo === 'suelo') e.agachado = !e.agachado;
  }

  /** Solo para depurar: aparece en otro lugar. */
  viajar(x: number, z: number): void {
    const e = this.personaje.e;
    Object.assign(e, { x, z, y: this.suelo.en(x, z), vx: 0, vy: 0, vz: 0, modo: 'aire', energia: 100 });
    this.recordar();
    this.vida.fauna.vaciar();
    this.carga = 0;
    this.faltaInicial = 0;
    this.camara.colocar(e.x, e.y, e.z);
  }

  partida(): Partida {
    const k = this.camara;
    return {
      juego: 'creciente', version: VERSION, epoca: this.epoca.info.id, semilla: this.gen.semilla, dias: this.reloj.dias,
      personaje: { ...this.personaje.e }, camara: { yaw: k.yaw, pitch: k.pitch, zoom: k.zoom },
      inventario: this.mochila.inv, saber: this.taller.saber, mapa: this.mapa.guardar(), cambios: this.recursos.cambios, sueltos: this.faena.sueltos,
      cuerpo: this.vida.cuerpo.e, lugares: this.vida.lugares.lista, cazados: this.vida.fauna.cazados, refugio: this.vida.refugio, guia: this.consejero.g,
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
  }
}
