import {
  Box3, BufferGeometry, DynamicDrawUsage, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh,
  MeshDepthMaterial, MeshLambertMaterial, PerspectiveCamera, RGBADepthPacking, Vector2, Vector3,
} from 'three';
import type { ElementoMundo } from '../sim/datos/tipos';
import { CAPAS, type Capa, type CeldaPlantas } from '../sim/mundo/plantas';
import type { MundoSolido } from '../sim/mundo/obstaculos';
import type { Recursos } from '../sim/mundo/recursos';
import type { Cuadrilla } from '../trabajador/cuadrilla';
import { limitar } from '../sim/nucleo/mates';
import type { Calidad } from './calidad';
import { U } from './comunes';
import { crearModelo } from './modelos';
import { texturaMundo } from './textura';

interface Celda { datos: CeldaPlantas; caja: Box3; cx: number; cz: number; centroX: number; centroZ: number }
interface Lote { malla: Mesh; atributo: InstancedBufferAttribute; n: number }

const SOMBREADOR_COMUN = `
  attribute vec4 ejemplar;
  uniform vec3 uJugador;
  uniform float uTiempo;
  uniform float uAlcance;
  uniform float uVaiven;
  uniform float uMengua;
  uniform vec2 uViento;
  vec2 girar( vec2 p ) {
    float g = fract( ejemplar.w ) * 6.2831853;
    float c = cos( g ), s = sin( g );
    return vec2( p.x * c + p.y * s, p.y * c - p.x * s );
  }
  vec3 plantar( vec3 p ) {
    // Al borde del alcance encoge en vez de aparecer de golpe.
    float k = 1.0 - smoothstep( uAlcance * 0.8, uAlcance, distance( ejemplar.xz, uJugador.xz ) );
    k *= uMengua;
    vec3 q = p * floor( ejemplar.w ) * 0.01 * k;
    q.xz = girar( q.xz );
    float fase = uTiempo * 1.7 + ejemplar.x * 0.21 + ejemplar.z * 0.17;
    q.xz += uViento * ( sin( fase ) + 0.4 * sin( fase * 2.7 ) ) * uVaiven * max( q.y, 0.0 ) * k;
    return q + ejemplar.xyz;
  }`;

/** Árboles, matas, hierba y rocas con instancias, tres detalles y recorte por celdas. */
export class Vegetacion {
  readonly grupo = new Group();
  private celdas: Record<Capa, Map<number, Celda>> = { alta: new Map(), baja: new Map() };
  private pedidas = new Set<string>();
  private lotes = new Map<string, Lote>();
  private firma = 0;
  private alcance = { alta: { value: 600 }, baja: { value: 50 } };
  private uDistancia = { value: 6 };
  /** Entre qué partes de esa distancia se desvanecen. Desde fuera, casi de golpe: a medias ensucia. */
  private uTramo = { value: new Vector2(0.45, 0.95) };
  /** La hierba se recoge al alejarse hacia arriba: a esa altura no se distingue y pesa mucho. */
  private mengua = { value: 1 };
  private frustum = new Frustum();
  private m = new Matrix4();
  private lente = new PerspectiveCamera();
  private sucio = true;
  faltan = 99;
  ejemplares = 0;

  constructor(private cuadrilla: Cuadrilla, private elementos: ElementoMundo[], private solido: MundoSolido, private recursos: Recursos, private calidad: Calidad) {
    recursos.alCambiar = (c) => {
      this.sucio = true;
      if (c.capa === 'alta') this.solido.poner(c);
    };
    this.cambiarCalidad(calidad);
  }

  cambiarCalidad(c: Calidad): void {
    this.calidad = c;
    this.alcance.alta.value = c.arboles;
    this.alcance.baja.value = c.hierba;
    this.sucio = true;
    for (const [k, l] of this.lotes) l.malla.castShadow = c.sombras > 0 && this.daSombra(k);
  }

  private daSombra(clave: string): boolean {
    const [e, n] = clave.split(':').map(Number);
    return n === 0 && this.elementos[e].capa === 'alta';
  }

  private lote(e: number, nivel: 0 | 1 | 2, minimo: number): Lote {
    const clave = `${e}:${nivel}`;
    let l = this.lotes.get(clave);
    if (l && l.atributo.count >= minimo) return l;
    const def = this.elementos[e];
    const cabida = Math.max(64, Math.ceil(minimo * 1.5));
    const atributo = new InstancedBufferAttribute(new Float32Array(cabida * 4), 4);
    atributo.setUsage(DynamicDrawUsage);
    const modelo: BufferGeometry = l ? l.malla.geometry : crearModelo(def, nivel);
    const g = new InstancedBufferGeometry();
    for (const n of ['position', 'normal', 'color']) g.setAttribute(n, modelo.getAttribute(n));
    g.setAttribute('ejemplar', atributo);
    if (l) {
      l.malla.geometry.dispose();
      l.malla.geometry = g;
      l.atributo = atributo;
      return l;
    }
    const malla = new Mesh(g, this.material(def, nivel));
    malla.frustumCulled = false;
    malla.matrixAutoUpdate = false;
    malla.receiveShadow = nivel === 0;
    malla.castShadow = this.calidad.sombras > 0 && this.daSombra(clave);
    if (nivel === 0 && def.capa === 'alta') malla.customDepthMaterial = this.materialSombra(def);
    this.grupo.add(malla);
    l = { malla, atributo, n: 0 };
    this.lotes.set(clave, l);
    return l;
  }

  private uniformes(def: ElementoMundo) {
    const quieto = def.modelo === 'penasco' || def.modelo === 'aguja' || def.modelo === 'abrigo' || def.modelo === 'canto' || def.modelo === 'rama';
    return {
      uJugador: U.uJugador, uTiempo: U.uTiempo, uViento: U.uViento, uAlcance: this.alcance[def.capa],
      uMengua: def.capa === 'baja' ? this.mengua : { value: 1 },
      uVaiven: { value: quieto ? 0 : def.capa === 'baja' ? 0.13 : def.modelo === 'carrizo' ? 0.05 : 0.012 },
    };
  }

  private material(def: ElementoMundo, nivel: number): MeshLambertMaterial {
    const m = new MeshLambertMaterial({ vertexColors: true });
    // Solo los árboles cercanos se vuelven translúcidos si tapan al personaje.
    const trama = nivel === 0 && def.capa === 'alta' && def.modelo !== 'abrigo';
    const grano = nivel < 2 && def.capa === 'alta';
    const uni = this.uniformes(def);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni, { uDistancia: this.uDistancia, uTramo: this.uTramo });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${SOMBREADOR_COMUN}`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;\nobjectNormal.xz = girar( objectNormal.xz );')
        .replace('#include <begin_vertex>', 'vec3 transformed = plantar( position );')
        .replace('#include <color_vertex>', `#include <color_vertex>
          float tinte = fract( sin( dot( floor( ejemplar.xz * 7.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
          vColor.rgb *= 0.86 + 0.28 * tinte;`);
      if (grano) {
        // Copas con hojas y piedra con grano: más claras por arriba y en sombra por debajo.
        s.uniforms.uGrano = { value: texturaMundo() };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying highp vec2 vHoja;\nvarying float vAlto;')
          .replace('#include <project_vertex>', 'vHoja = ( transformed.xz + vec2( transformed.y * 0.8, transformed.y * -0.7 ) ) * 0.21;\nvAlto = objectNormal.y;\n#include <project_vertex>');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying highp vec2 vHoja;\nvarying float vAlto;\nuniform sampler2D uGrano;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            vec4 hoja = texture2D( uGrano, vHoja );
            float follaje = smoothstep( -0.01, 0.03, diffuseColor.g - diffuseColor.r );
            diffuseColor.rgb *= ( 1.0 + ( mix( hoja.g - 0.42, hoja.a - 0.6, follaje ) ) * 0.85 ) * ( 0.94 + 0.2 * vAlto );`);
      }
      if (trama) {
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uDistancia;\nuniform vec2 uTramo;')
          .replace('#include <logdepthbuf_fragment>', `#include <logdepthbuf_fragment>
            {
              float a = smoothstep( uTramo.x, uTramo.y, vViewPosition.z / uDistancia ) * 1.02;
              vec2 q = mod( floor( gl_FragCoord.xy ), 4.0 );
              float umbral = fract( ( q.x * 5.0 + q.y * 7.0 + q.x * q.y * 3.0 ) / 16.0 + 0.03 );
              if ( a <= umbral ) discard;
            }`);
      }
    };
    m.customProgramCacheKey = () => `planta-${trama}-${grano}`;
    return m;
  }

  private materialSombra(def: ElementoMundo): MeshDepthMaterial {
    const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    const uni = this.uniformes(def);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${SOMBREADOR_COMUN}`)
        .replace('#include <begin_vertex>', 'vec3 transformed = plantar( position );');
    };
    m.customProgramCacheKey = () => 'sombra-planta';
    return m;
  }

  /** Pide las celdas que faltan y suelta las lejanas. Unas pocas veces por segundo. */
  actualizar(x: number, z: number, focos: { x: number; z: number; r: number }[] = []): void {
    this.faltan = 0;
    for (const capa of ['baja', 'alta'] as Capa[]) {
      const { lado } = CAPAS[capa];
      const R = (capa === 'alta' ? this.calidad.arboles : this.calidad.hierba) + 6;
      const n = Math.ceil(R / lado);
      const cx = Math.floor(x / lado);
      const cz = Math.floor(z / lado);
      const mapa = this.celdas[capa];
      const quiero: { cx: number; cz: number; d: number }[] = [];
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const d = distanciaCelda(x, z, cx + i, cz + j, lado);
        if (d > R) continue;
        if (!mapa.has(clave(cx + i, cz + j))) quiero.push({ cx: cx + i, cz: cz + j, d });
      }
      this.faltan += quiero.length;
      quiero.sort((a, b) => a.d - b.d);
      this.pedir(capa, quiero);
      for (const [k, c] of mapa) {
        if (distanciaCelda(x, z, c.cx, c.cz, lado) > R + lado * 1.5 && !focos.some((f) => distanciaCelda(f.x, f.z, c.cx, c.cz, lado) < f.r + lado)) {
          mapa.delete(k);
          this.recursos.quitar(capa, c.cx, c.cz);
          if (capa === 'alta') this.solido.quitar(c.cx, c.cz);
          this.sucio = true;
        }
      }
    }
    // Donde hay gente hace falta el mundo aunque no se mire: obstáculos y cosas que coger. Va detrás de lo que se ve.
    if (this.faltan > 6) return;
    for (const capa of ['alta', 'baja'] as Capa[]) for (const f of focos) {
      const { lado } = CAPAS[capa];
      const m = Math.ceil(f.r / lado);
      const quiero: { cx: number; cz: number }[] = [];
      for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) {
        const cx = Math.floor(f.x / lado) + i, cz = Math.floor(f.z / lado) + j;
        if (!this.celdas[capa].has(clave(cx, cz)) && distanciaCelda(f.x, f.z, cx, cz, lado) < f.r) quiero.push({ cx, cz });
      }
      this.pedir(capa, quiero);
    }
  }

  private pedir(capa: Capa, quiero: { cx: number; cz: number }[]): void {
    for (const q of quiero) {
      if (this.cuadrilla.huecos <= 0) break;
      const id = `${capa}${q.cx},${q.cz}`;
      if (this.pedidas.has(id)) continue;
      this.pedidas.add(id);
      this.cuadrilla.encargar({ tipo: 'plantas', capa, cx: q.cx, cz: q.cz }, (e) => {
        this.pedidas.delete(id);
        if (e.tipo === 'plantas') this.recibir(e.celda);
      });
    }
  }

  recibir(datos: CeldaPlantas): void {
    const { lado } = CAPAS[datos.capa];
    const caja = new Box3();
    const v = new Vector3();
    for (let i = 0; i < datos.datos.length; i += 4) caja.expandByPoint(v.fromArray(datos.datos, i));
    const alto = datos.capa === 'alta' ? 20 : 2;
    caja.expandByVector(v.set(datos.capa === 'alta' ? 9 : 1, 2, datos.capa === 'alta' ? 9 : 1));
    caja.max.y += alto;
    this.celdas[datos.capa].set(clave(datos.cx, datos.cz), {
      datos, caja, cx: datos.cx, cz: datos.cz, centroX: (datos.cx + 0.5) * lado, centroZ: (datos.cz + 0.5) * lado,
    });
    this.recursos.poner(datos);
    if (datos.capa === 'alta') this.solido.poner(datos);
    this.sucio = true;
  }

  /** Reúne lo visible. Solo reescribe los datos de la GPU cuando cambia el conjunto. */
  dibujar(camara: PerspectiveCamera, distancia: number, alto = 0, radioSombra = this.calidad.radioSombra): void {
    if (alto) this.uTramo.value.set(0.74, 0.84); else this.uTramo.value.set(0.45, 0.95);
    this.mengua.value = 1 - limitar((alto - 34) / 26, 0, 1);
    this.uDistancia.value = distancia;
    // Lente algo más ancha que la real: así girar un poco no obliga a rehacer nada.
    this.lente.copy(camara);
    this.lente.fov = Math.min(110, camara.fov * 1.25);
    this.lente.updateProjectionMatrix();
    this.lente.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(this.lente.projectionMatrix, this.lente.matrixWorldInverse));
    const jx = U.uJugador.value.x;
    const jz = U.uJugador.value.z;
    const c = this.calidad;
    const elegidas: { celda: Celda; nivel: 0 | 1 | 2 }[] = [];
    let firma = 17;
    for (const capa of ['alta', 'baja'] as Capa[]) {
      const { lado } = CAPAS[capa];
      for (const [k, celda] of this.celdas[capa]) {
        if (!celda.datos.tipos.length) continue;
        const d = distanciaCelda(jx, jz, celda.cx, celda.cz, lado);
        if (capa === 'baja' && this.mengua.value <= 0) break;
        if (d > (capa === 'alta' ? c.arboles : c.hierba)) continue;
        const sombra = capa === 'alta' && c.sombras > 0 && d < radioSombra && alto < 60;
        if (!sombra && !this.frustum.intersectsBox(celda.caja)) continue;
        const lejos = Math.hypot(d, alto * 0.8);
        const nivel = capa === 'baja' || lejos < c.cerca ? 0 : lejos < c.medio ? 1 : 2;
        elegidas.push({ celda, nivel });
        firma = (Math.imul(firma, 31) + k * 4 + nivel) | 0;
      }
    }
    if (firma === this.firma && !this.sucio) return;
    this.firma = firma;
    this.sucio = false;

    const cuenta = new Map<string, number>();
    for (const { celda, nivel } of elegidas) for (const t of celda.datos.tipos) {
      const k = `${t.elemento}:${nivel}`;
      cuenta.set(k, (cuenta.get(k) ?? 0) + t.cuantos);
    }
    for (const l of this.lotes.values()) l.n = 0;
    for (const [k, n] of cuenta) {
      const [e, nivel] = k.split(':').map(Number);
      this.lote(e, nivel as 0 | 1 | 2, n);
    }
    this.ejemplares = 0;
    for (const { celda, nivel } of elegidas) for (const t of celda.datos.tipos) {
      const l = this.lotes.get(`${t.elemento}:${nivel}`)!;
      (l.atributo.array as Float32Array).set(celda.datos.datos.subarray(t.desde * 4, (t.desde + t.cuantos) * 4), l.n * 4);
      l.n += t.cuantos;
      this.ejemplares += t.cuantos;
    }
    for (const l of this.lotes.values()) {
      l.malla.visible = l.n > 0;
      (l.malla.geometry as InstancedBufferGeometry).instanceCount = l.n;
      if (l.n) {
        l.atributo.clearUpdateRanges();
        l.atributo.addUpdateRange(0, l.n * 4);
        l.atributo.needsUpdate = true;
      }
    }
  }

  liberar(): void {
    for (const l of this.lotes.values()) {
      l.malla.geometry.dispose();
      (l.malla.material as MeshLambertMaterial).dispose();
    }
  }
}

const clave = (cx: number, cz: number) => (cx + 4096) * 16384 + cz + 4096;
const distanciaCelda = (x: number, z: number, cx: number, cz: number, lado: number) =>
  Math.hypot(Math.max(cx * lado - x, 0, x - (cx + 1) * lado), Math.max(cz * lado - z, 0, z - (cz + 1) * lado));
