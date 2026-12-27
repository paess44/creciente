import { BufferAttribute, BufferGeometry, Color, Group, Mesh, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';
import type { LaminaAgua } from '../sim/mundo/laminas';
import { U } from './comunes';

/** Agua transparente: color por profundidad, reflejo del cielo, destellos y espuma en la orilla. */
export class AguaRender {
  readonly grupo = new Group();
  private material: ShaderMaterial;

  constructor() {
    this.material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: {
        ...UniformsUtils.clone(UniformsLib.fog),
        uHondo: { value: new Color('#1d4a55') },
        uSomero: { value: new Color('#5d8f83') },
      },
      vertexShader: /* glsl */ `
        attribute vec3 datos;
        varying vec3 vPos;
        varying vec3 vDatos;
        #include <fog_pars_vertex>
        uniform vec3 uOjo;
        void main() {
          vec3 p = position;
          float d = distance( p.xz, uOjo.xz );
          // De lejos el terreno pierde detalle: el agua sube un poco para no quedar tapada.
          p.y += smoothstep( 250.0, 2500.0, d ) * 5.0;
          vPos = p;
          vDatos = datos;
          vec4 mvPosition = viewMatrix * vec4( p, 1.0 );
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTiempo;
        uniform float uLuz;
        uniform vec3 uOjo;
        uniform vec3 uCielo;
        uniform vec3 uHorizonte;
        uniform vec3 uSol;
        uniform vec3 uSolColor;
        uniform vec3 uHondo;
        uniform vec3 uSomero;
        varying vec3 vPos;
        varying vec3 vDatos;
        #include <fog_pars_fragment>
        vec2 onda( vec2 p, float t ) {
          return vec2(
            cos( p.x * 1.1 + p.y * 0.6 + t * 1.3 ) + 0.6 * cos( p.x * 2.3 - p.y * 1.9 - t * 1.9 ),
            cos( p.y * 1.2 - p.x * 0.5 + t * 1.1 ) + 0.6 * cos( p.y * 2.6 + p.x * 1.7 - t * 2.1 ) );
        }
        void main() {
          float prof = vDatos.x;
          if ( prof < -0.35 ) discard;
          vec3 v = uOjo - vPos;
          float d = length( v );
          v /= d;
          // El dibujo de las ondas viaja con la corriente: dos fases que se relevan.
          float f1 = fract( uTiempo * 0.12 );
          float f2 = fract( uTiempo * 0.12 + 0.5 );
          vec2 a = onda( vPos.xz - vDatos.yz * f1 * 8.0, uTiempo );
          vec2 b = onda( vPos.xz - vDatos.yz * f2 * 8.0 + 13.0, uTiempo );
          vec2 g = mix( a, b, abs( f1 * 2.0 - 1.0 ) ) * 0.075 / ( 1.0 + d * 0.02 );
          vec3 n = normalize( vec3( -g.x, 1.0, -g.y ) );
          float fres = 0.04 + 0.78 * pow( 1.0 - max( dot( n, v ), 0.0 ), 4.0 );
          vec3 agua = mix( uSomero, uHondo, smoothstep( 0.1, 1.9, prof ) ) * uLuz;
          vec3 r = reflect( -v, n );
          vec3 cielo = mix( uHorizonte, uCielo, smoothstep( 0.0, 0.6, r.y ) );
          vec3 c = mix( agua, cielo, fres );
          c += uSolColor * pow( max( dot( r, uSol ), 0.0 ), 220.0 ) * 1.6;
          float espuma = smoothstep( 0.3, 0.02, prof + 0.09 * sin( uTiempo * 1.2 + vPos.x * 0.07 + vPos.z * 0.09 - prof * 9.0 ) );
          c = mix( c, vec3( 0.92, 0.95, 0.92 ) * uLuz, espuma * 0.35 );
          float alfa = mix( 0.5, 0.94, smoothstep( 0.05, 1.5, prof ) );
          alfa = max( alfa, fres ) * smoothstep( -0.12, 0.08, prof );
          alfa = mix( alfa, 1.0, smoothstep( 300.0, 900.0, d ) );
          gl_FragColor = vec4( c, alfa );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    Object.assign(this.material.uniforms, {
      uTiempo: U.uTiempo, uLuz: U.uLuz, uOjo: U.uOjo, uCielo: U.uCielo, uHorizonte: U.uHorizonte, uSol: U.uSol, uSolColor: U.uSolColor,
    });
  }

  poner(laminas: LaminaAgua[]): void {
    for (const l of laminas) {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(l.posiciones, 3));
      g.setAttribute('datos', new BufferAttribute(l.datos, 3));
      g.setIndex(new BufferAttribute(l.indices, 1));
      g.computeBoundingSphere();
      const m = new Mesh(g, this.material);
      m.matrixAutoUpdate = false;
      m.renderOrder = 2;
      this.grupo.add(m);
    }
  }

  liberar(): void {
    for (const m of this.grupo.children) (m as Mesh).geometry.dispose();
    this.material.dispose();
  }
}
