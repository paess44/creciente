import {
  BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, Mesh, MeshLambertMaterial, RedFormat, Sphere, UnsignedByteType, Vector2, Vector3,
} from 'three';
import type { Andares } from '../sim/mundo/andares';
import { N, NIVEL_RAIZ, indicesParcela, ladoNivel, type DatosParcela } from '../sim/mundo/malla';
import { claveParcela, seleccionar } from '../sim/mundo/parcelas';
import type { Cuadrilla } from '../trabajador/cuadrilla';
import { U } from './comunes';
import { texturaMundo } from './textura';

/** Hierba, tierra o roca según el color y la cuesta que ya trae cada punto. No cambia nada del mundo: solo cómo se ve. */
const SUELO = `
  {
    vec2 q = vMundo.xz;
    float cerca = 1.0 - smoothstep( 40.0, 130.0, vViewPosition.z );
    float medio = 1.0 - smoothstep( 110.0, 300.0, vViewPosition.z );
    float verde = smoothstep( -0.015, 0.05, diffuseColor.g - diffuseColor.r );
    vec4 m = texture2D( uGrano, q * 0.021 + 0.37 );
    float lejana = texture2D( uGrano, q.yx * 0.0043 ).b;
    float mancha = m.b * 0.6 + lejana * 0.4;
    // Cada lectura cuesta: el grano solo se lee donde se va a notar, y el más fino si el móvil puede.
    vec4 g = vec4( 0.42 ), t = g, t2 = g;
    vec3 gx = dFdx( vMundo ), gy = dFdy( vMundo );
    float nivel = 0.5 * log2( max( max( dot( gx, gx ), dot( gy, gy ) ), 1e-9 ) ) + 8.0;
    if ( medio > 0.0 ) g = textureLod( uGrano, q.yx * 0.061 + 0.21, nivel - 4.03 );
    #ifdef GRANO_FINO
      if ( cerca > 0.0 ) {
        t = textureLod( uGrano, q * 0.27, nivel - 1.89 );
        t2 = textureLod( uGrano, q * 0.27 + uSol.xz * 0.012, nivel - 1.89 );
      }
    #endif
    // Hierba más seca o más fresca por zonas, y calvas de tierra con el borde deshilachado.
    diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.66, 0.84, 0.7 ), vec3( 1.32, 1.1, 0.78 ), smoothstep( 0.32, 0.66, lejana * 0.6 + m.b * 0.4 ) ), verde );
    float calva = verde * smoothstep( 0.57, 0.65, mancha + ( t.g - t.r ) * 0.16 * cerca + ( g.g - g.r ) * 0.16 * medio ) * 0.7;
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.32, 0.215, 0.115 ), calva );
    if ( medio > 0.0 ) {
      float claro = smoothstep( 0.55, 0.8, min( diffuseColor.r, diffuseColor.b ) );
      float hierba = verde * ( 1.0 - calva * 1.35 );
      float h = mix( t.g, t.r, hierba ), h2 = mix( t2.g, t2.r, hierba );
      // Las piedras asoman más claras que la tierra.
      float piedra = smoothstep( 0.6, 0.78, t.g ) * cerca + smoothstep( 0.68, 0.86, g.g ) * 0.75 * medio * smoothstep( 0.42, 0.62, m.b );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.43, 0.38, 0.31 ) * ( 0.8 + 0.7 * diffuseColor.r ), min( piedra, 1.0 ) * ( 1.0 - hierba ) * 0.6 );
      // Rizos del viento en la arena clara.
      float arena = smoothstep( 0.42, 0.62, diffuseColor.r ) * ( 1.0 - verde ) * ( 1.0 - smoothstep( 0.45, 0.6, diffuseColor.b ) );
      diffuseColor.rgb *= 1.0 + sin( dot( q, vec2( 3.1, 1.7 ) ) + m.b * 26.0 ) * 0.055 * arena * cerca;
      diffuseColor.rgb *= 1.0 + ( ( h - 0.42 ) * 0.95 + ( h - h2 ) * mix( 0.55, 1.4, smoothstep( 5.0, 16.0, vViewPosition.z ) ) ) * cerca * ( 1.0 - 0.45 * claro );
      diffuseColor.rgb *= 1.0 + ( mix( g.g, g.r, hierba ) - 0.42 ) * 0.62 * medio;
    }
    // Vetas en las cuestas de roca, también de lejos: es lo que da cuerpo a la sierra.
    vec3 plano = cross( gx, gy );
    float roca = smoothstep( 0.16, 0.42, 1.0 - abs( plano.y ) / max( length( plano ), 1e-9 ) ) * ( 1.0 - 0.6 * verde );
    if ( roca > 0.0 && vViewPosition.z < 1400.0 ) diffuseColor.rgb *= 1.0 + ( textureLod( uGrano, vec2( ( q.x + q.y ) * 0.035, vMundo.y * 0.16 ), nivel - 3.4 ).g - 0.42 ) * 1.6 * roca * ( 1.0 - smoothstep( 300.0, 1400.0, vViewPosition.z ) );
    // Senderos: tierra pisada, con el borde comido por la hierba.
    vec2 s = ( q - uSendaO ) / 320.0;
    if ( s.x > 0.0 && s.y > 0.0 && s.x < 1.0 && s.y < 1.0 ) {
      float pisado = textureLod( uSendas, s, 0.0 ).r;
      pisado = smoothstep( 0.12, 0.55, pisado + ( g.g - 0.42 ) * 0.5 * medio + ( m.b - 0.5 ) * 0.12 );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.47, 0.335, 0.2 ) * ( 0.86 + 0.32 * t.g ), pisado * 0.8 );
    }
    diffuseColor.rgb *= 0.8 + 0.4 * m.b;
  }`;

/** Cuadros por lado del dibujo de los senderos; cada uno son 2,5 m. */
const SENDAS = 128;

interface Pieza { malla: Mesh; uso: number }

/** Dibuja el terreno como un árbol de parcelas con fundido entre niveles. */
export class Terreno {
  readonly grupo = new Group();
  private piezas = new Map<number, Pieza>();
  private pedidas = new Set<number>();
  private porMontar: { clave: number; nivel: number; ix: number; iz: number; datos: DatosParcela }[] = [];
  private materiales: MeshLambertMaterial[] = [];
  private rangos: { value: Vector2Like }[] = [];
  private indice = new BufferAttribute(indicesParcela(), 1);
  private turno = 0;
  private sendas = new DataTexture(new Uint8Array(SENDAS * SENDAS), SENDAS, SENDAS, RedFormat, UnsignedByteType);
  private sendaO = { value: new Vector2(1e9, 1e9) };
  /** Parcelas que faltan para ver el entorno con todo el detalle. */
  faltan = 99;
  visibles = 0;
  detalle: number;

  constructor(private cuadrilla: Cuadrilla, detalle: number) {
    this.detalle = detalle;
    this.sendas.magFilter = this.sendas.minFilter = LinearFilter;
    this.sendas.unpackAlignment = 1;
    for (let n = 0; n <= NIVEL_RAIZ; n++) {
      const rango = { value: { x: 0, y: 1 } };
      this.rangos.push(rango);
      const m = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
      m.onBeforeCompile = (s) => {
        s.uniforms.uOjo = U.uOjo;
        s.uniforms.uCentro = U.uCentro;
        s.uniforms.uRango = rango;
        s.uniforms.uGrano = { value: texturaMundo() };
        s.uniforms.uSol = U.uSol;
        s.uniforms.uSendas = { value: this.sendas };
        s.uniforms.uSendaO = this.sendaO;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float fundido;\nuniform vec3 uOjo;\nuniform vec3 uCentro;\nuniform vec2 uRango;\nvarying highp vec3 vMundo;')
          .replace('#include <begin_vertex>', `
            vec3 transformed = position;
            float dOjo = distance( ( modelMatrix * vec4( position, 1.0 ) ).xz, uCentro.xz );
            transformed.y += fundido * smoothstep( uRango.x, uRango.y, dOjo );
            vMundo = transformed + modelMatrix[ 3 ].xyz;`)
          .replace('#include <project_vertex>', `
            // Restar la cámara antes de girar: dos parcelas vecinas dan exactamente el mismo punto.
            vec3 enOjo = ( transformed + modelMatrix[ 3 ].xyz ) - uOjo;
            vec4 mvPosition = vec4( mat3( viewMatrix ) * enOjo, 1.0 );
            gl_Position = projectionMatrix * mvPosition;
            // Los faldones van un pelo por detrás: solo se ven donde de verdad hay una rendija.
            if ( color.a < 0.5 ) gl_Position.z += 0.00006 * gl_Position.w;`)
          .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = pow( vColor.rgb, vec3( 2.2 ) );');
        // Los faldones (alfa 0) se iluminan como suelo llano para que no se distingan.
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying highp vec3 vMundo;\nuniform sampler2D uGrano;\nuniform vec3 uSol;\nuniform sampler2D uSendas;\nuniform vec2 uSendaO;')
          .replace('#include <color_fragment>', `#include <color_fragment>\n${SUELO}`)
          .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          if ( vColor.a < 0.9985 ) normal = normalize( mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 ) );`);
      };
      m.defines = { ...m.defines };
      this.grano(m);
      m.customProgramCacheKey = () => 'terreno';
      this.materiales.push(m);
    }
  }

  /** El grano fino del suelo se ahorra en la calidad baja. */
  private grano(m: MeshLambertMaterial): void {
    if (this.detalle < 1) delete m.defines!.GRANO_FINO; else m.defines!.GRANO_FINO = '';
    m.needsUpdate = true;
  }
  cambiarDetalle(d: number): void {
    const cambia = d < 1 !== this.detalle < 1;
    this.detalle = d;
    if (cambia) this.materiales.forEach((m) => this.grano(m));
  }

  /** Copia por dónde se ha pisado alrededor de casa. */
  senderos(a: Andares, c: { x: number; z: number }): void {
    const L = 320 / SENDAS, x0 = Math.floor(c.x / L - SENDAS / 2) * L, z0 = Math.floor(c.z / L - SENDAS / 2) * L, d = this.sendas.image.data as Uint8Array;
    let cambia = this.sendaO.value.x !== x0 || this.sendaO.value.y !== z0;
    this.sendaO.value.set(x0, z0);
    for (let j = 0; j < SENDAS; j++) for (let i = 0; i < SENDAS; i++) {
      const v = Math.min(255, Math.round(a.uso(x0 + (i + 0.5) * L, z0 + (j + 0.5) * L) * 255)), k = j * SENDAS + i;
      if (Math.abs(d[k] - v) > 3) { d[k] = v; cambia = true; }
    }
    if (cambia) this.sendas.needsUpdate = true;
  }

  /** Decide qué se ve y pide lo que falta. Se llama unas pocas veces por segundo. */
  actualizar(x: number, z: number): void {
    this.turno++;
    for (let n = 0; n <= NIVEL_RAIZ; n++) {
      const corte = this.detalle * ladoNivel(n + 1);
      this.rangos[n].value.x = n === NIVEL_RAIZ ? 1e8 : corte * 0.72;
      this.rangos[n].value.y = n === NIVEL_RAIZ ? 2e8 : corte * 0.98;
    }
    const s = seleccionar(x, z, this.detalle, (k) => this.piezas.has(k));
    for (const p of this.piezas.values()) p.malla.visible = false;
    for (const d of s.dibujar) {
      this.piezas.get(claveParcela(d.nivel, d.ix, d.iz))!.malla.visible = true;
      // Las madres se conservan: son el recambio inmediato si el jugador vuelve.
      for (let n = d.nivel, i = d.ix, j = d.iz; n <= NIVEL_RAIZ; n++, i >>= 1, j >>= 1) {
        const p = this.piezas.get(claveParcela(n, i, j));
        if (p) p.uso = this.turno;
      }
    }
    this.visibles = s.dibujar.length;
    this.faltan = s.pedir.length;
    for (const p of s.pedir) {
      if (this.cuadrilla.huecos <= 0) break;
      const clave = claveParcela(p.nivel, p.ix, p.iz);
      if (this.pedidas.has(clave)) continue;
      this.pedidas.add(clave);
      this.cuadrilla.encargar({ tipo: 'parcela', nivel: p.nivel, ix: p.ix, iz: p.iz }, (e) => {
        if (e.tipo === 'parcela') this.porMontar.push({ clave, nivel: p.nivel, ix: p.ix, iz: p.iz, datos: e.datos });
      });
    }
    if (this.piezas.size > 420) {
      const viejas = [...this.piezas].filter(([, p]) => this.turno - p.uso > 60).sort((a, b) => a[1].uso - b[1].uso);
      for (const [k, p] of viejas.slice(0, this.piezas.size - 360)) {
        p.malla.geometry.dispose();
        this.grupo.remove(p.malla);
        this.piezas.delete(k);
      }
    }
  }

  /** Sube a la GPU como mucho `max` parcelas por fotograma, para no dar tirones. */
  montar(max: number): boolean {
    let algo = false;
    for (let k = 0; k < max && this.porMontar.length; k++) {
      const { clave, nivel, ix, iz, datos } = this.porMontar.shift()!;
      this.pedidas.delete(clave);
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(datos.posiciones, 3));
      g.setAttribute('fundido', new BufferAttribute(datos.fundido, 1));
      g.setAttribute('color', new BufferAttribute(datos.colores, 4, true));
      g.setIndex(this.indice);
      const l = ladoNivel(nivel);
      const my = (datos.min + datos.max) / 2;
      g.boundingSphere = new Sphere(new Vector3(l / 2, my, l / 2), Math.hypot(l / 2, l / 2, (datos.max - datos.min) / 2 + l / N));
      const malla = new Mesh(g, this.materiales[nivel]);
      malla.position.set(ix * l, 0, iz * l);
      malla.matrixAutoUpdate = false;
      malla.updateMatrix();
      malla.visible = false;
      malla.receiveShadow = nivel === 0;
      this.grupo.add(malla);
      this.piezas.set(clave, { malla, uso: this.turno });
      algo = true;
    }
    return algo;
  }

  liberar(): void {
    for (const p of this.piezas.values()) p.malla.geometry.dispose();
    this.materiales.forEach((m) => m.dispose());
    this.sendas.dispose();
  }
}

interface Vector2Like { x: number; y: number }
