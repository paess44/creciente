# Creciente (título provisional)

Juego web 3D para móvil Android, de uso personal: sin cuentas, anuncios, tienda ni multijugador. Se lleva **una tribu desde fuera**: se toca la cosa, va quien mejor lo hace, y la tribu te pregunta y a veces se niega. Empieza hacia el 10.000 a. C. en un territorio inspirado en el Creciente Fértil, justo antes de la agricultura. El avance es lento y se gana con conocimiento. Más adelante habrá otras épocas: **los datos de cada época van separados del motor**.

Qué queremos: `VISION.md` (manda el cuarto documento del usuario). Orden y estado: `PLAN.md`. Rigor, fuentes y licencias: `REALISMO.md`. Las ocho etapas: `CRONOLOGIA.md`, que **manda en fechas y progresión**.

## Prioridades, por este orden

1. Moverse es fluido y agradable con los pulgares.
2. El mundo se siente grande y apetece explorarlo.
3. Hay muchas cosas que hacer y el mundo responde con lógica.
4. Técnicas y desarrollo se corresponden con lo que se sabe de la realidad.
5. Se ve bonito dentro de lo sencillo.

Si dos chocan, gana la de número más bajo.

## Cómo se trabaja

- **Un paso cada vez** (los de `PLAN.md`): se espera a que el usuario diga «sigue». No se adelanta nada de los siguientes; se para al acabar cada uno y se espera el visto bueno del usuario.
- Al acabar un bloque: compila, pasan los tests, va con táctil, **carga la partida anterior** y no baja de 30 fps. Se enseñan capturas de antes y después y una lista corta de qué probar.
- No se rompe el guardado. Si un cambio obliga, se avisa antes y se guarda copia.
- Nada histórico sin fuente. Si no se encuentra, `pendiente: true`; nunca se inventa.
- Código, comentarios y textos en español.
- Antes de dar algo por hecho: `npm test`, `npm run build` y probarlo en un navegador táctil, mirando capturas.

```
npm run dev        desarrollo, visible en la red local
npm test           tests de la simulación (incluye cruzar el mundo entero)
npm run cronologia rehace CRONOLOGIA.md desde los datos y pasa su test
npm run motor      20 mundos de 3.000 años y sus gráficas en salida-motor/informe.html
npm run build      comprueba tipos y genera dist/
npm run preview    sirve dist/ en la red local (puerto 4173)
```

`?depurar` en la dirección deja `window.juego` en la consola, para viajar o cambiar la hora.

## Arquitectura

| Carpeta | Qué hay | Regla |
|---|---|---|
| `src/sim/` | Mundo, física, tiempo, tipos de datos | No importa Three.js ni toca el DOM. Con tests |
| `src/sim/objetos/` | `mochila.ts` (carga, eficacia y desgaste según el material) y `taller.ts` (fabricar), `deposito.ts` (pasar cosas a un cesto u hoyo) y `comida.ts` (se pasa con los días) | Los resultados salen de propiedades |
| `src/sim/vida.ts` | Junta cuerpo (`cuerpo.ts`: hambre, sed, frío, heridas), animales (`fauna.ts`) y sitios puestos por el jugador (`lugares.ts`: hoguera, cama, choza, cesto, hoyo) y peces (`peces.ts`). Quemarse y pescar se deciden aquí | |
| `src/sim/guia.ts` | Lo que el inventario explica de cada cosa (no es la guía del principio), sacado de los datos | Nada escrito a mano por objeto |
| `src/sim/consejero.ts` | La guía de la vista de antes: el aviso único, los pasos del primer día y los objetivos | Textos y pasos en `guia.json` de la época. Un solo aviso a la vez, y solo señala sitios ya vistos |
| `src/sim/cronologia.ts` | Revisa el árbol de técnicas y escribe `CRONOLOGIA.md` | El juego aún no lo usa |
| `src/epocas/<época>/cronologia/` | Etapas, técnicas, recursos y fuentes de la progresión. 1 y 2 completas; de la 3 a la 8, esquema | Los ids de `juego` enlazan con `tecnicas.json` |
| `src/epocas/<época>/` | JSON: mundo, biomas, flora, rocas, sueltos, materiales, objetos, técnicas, animales, fuentes | Aquí vive lo histórico. El motor no nombra especies ni lugares |
| `src/sim/tribu/` | `persona.ts` (cada una, con su física, mochila y cuerpo) y `tribu.ts` (campamento, qué decide cada cual, encargos y negativas) | Las doce primeras salen de `tribu.json` de la época; quien llega o nace se inventa con los nombres de `pueblos.json`. Con tests |
| `src/sim/tribu/sociedad.ts`, `src/sim/mundo/caminos.ts` | Lo común: comida, ánimo, metas, quién llega o se va, salidas en grupo, trato con las otras tribus, fiesta y mudanza. `caminos.ts` busca por dónde llegar andando | Tribus, metas, rumores y hallazgos en `pueblos.json`. No funciona en la vista de antes. Con tests |
| `src/sim/tribu/cosas.ts`, `caracter.ts`, `pedidos.ts`, `asuntos.ts` | Qué hay donde se toca y quién va; carácter, confianza, práctica y negarse; pedir una herramienta de principio a fin; las preguntas de la tribu | Textos, caracteres y situaciones en `trato.json`. Nunca pesa la etnia ni el aspecto. Con tests |
| `src/sim/tribu/razon.ts`, `src/sim/mundo/andares.ts` | Qué hacer: lista de ideas con su peso, la elegida y por qué no las otras (`persona.piensa`), memoria de sitios. Por dónde ir: rutas en cuadros de 2,5 m, senderos y coste desde casa | Quien decide es siempre `pensar`/`escoger`; las urgencias (sed, sueño, miedo) van antes en `decidir`. Con tests |
| `src/sim/tribu/ingenio.ts`, `parajes.ts` | De la necesidad al invento: mide problemas, reparte ideas, busca sitio, obra, fallo y mantenimiento | Datos en `ingenio.json`; cada invento lleva su `ficha` de la cronología. Nunca se mira la fecha. Mirar el terreno es caro: `estudiar()` lo hace a trozos |
| `src/sim/salto.ts`, `src/ui/salto.ts` | Dejar pasar el tiempo: `Tribu.aLoLejos` cuenta por encima y se para con los sucesos `gran` | Saltar y vivir tienen que dar parecido: si se toca una economía, se toca la otra |
| `src/sim/aprende.ts` | La guía de ahora: capítulos y pasos que se hacen jugando, avisos de primera vez y ayuda | Todo en `aprender.json`; la interfaz solo dice «ha pasado esto» con `pasa()` |
| `src/ui/asunto.ts`, `src/ui/pedir.ts` | La pregunta abierta (para el juego) y la pantalla de pedir herramientas | Solo una cosa abierta a la vez (`main.ts`) |
| `src/ui/tribu.ts`, `src/render/pueblos.ts` | Guía o meta a la vista, panel Tribu (con la ficha de cada cual), encuentros y noticias; campamentos de las otras tribus | El encuentro para el juego; todo lo demás no |
| `src/camara/alta.ts`, `src/entrada/alta.ts`, `src/ui/alta.ts`, `src/render/gente.ts` | La vista desde fuera: cámara, gestos, rótulos y ficha, figuras | Un dedo mueve, dos giran o acercan, un toque elige |
| `src/sim/mundo/real/`, `herramientas/empaquetar-mapa.ts` | El mapa real: `atlas.ts` prepara los datos y los ríos; `generador-real.ts` da alturas, agua y paisajes; `laminas-reales.ts`, el agua que se ve | Misma forma que el mapa de siempre (`MundoGenerado`); se crea con `crearMundo` |
| `src/sim/motor/` | El mundo de lejos, año a año, por zonas y grupos: `motor.ts` (reglas), `gente.ts` (cuentas por edad y paso a personas), `zonas.ts`, `clima.ts`, `sucesos.ts` (causas) | El juego aún no lo usa. Todo el estado es JSON. Nadie aparece ni desaparece: solo nacer, morir y `pasar()`. Las reglas no miran el año, ni la tribu, ni `raices`. Datos en `motor.json`. Con tests; si se tocan los números, mirar las 20 semillas, no una |
| `src/render/` | Three.js: terreno, agua, vegetación, cielo, figura | Solo lee de la simulación |
| `src/trabajador/` | Web workers que generan terreno y plantas | Si no hay workers, sigue en el hilo principal |
| `src/entrada/`, `src/camara/`, `src/ui/` | Dedos, cámara, interfaz | |
| `src/guardado/` | Partida versionada, dos ranuras alternas | Si cambia el formato, sube la versión y escribe la migración |
| `src/juego.ts` | Une todo; física a 60 Hz fijos con interpolación | |

Decisiones que no hay que deshacer sin motivo:

- El mundo es una función pura `(semilla, x, z)`. No se guarda el terreno, solo la semilla, y existe también más allá del límite: nunca se ve un borde vacío.
- El terreno es un quadtree: una parcela se dibuja hasta que sus cuatro hijas están listas. Por eso no puede haber huecos.
- La física pisa exactamente los triángulos que se ven de cerca (`SueloVisible`), no la función matemática.
- Las medidas de rocas y abrigos están en `obstaculos.ts` y las comparten física y dibujo.
- Los elementos nuevos del mundo van en `sueltos.json` o al final de las listas: el orden decide dónde crece cada especie y cambiarlo cambia los mundos ya empezados.
- Lo recogido se guarda por su posición (`Recursos`), no por su orden en la celda.
- `Faena` decide qué hacen los dos botones: el grande usa lo empuñado (`conLaHerramienta`) y «Usar» es la mano (`conLaMano`). La interfaz solo los pinta y escucha sucesos.
- Al fabricar desde el panel, este se recoge, la cámara rodea al personaje (`camara.obra`) y vuelve al acabar. Moverse cancela sin gastar nada. Lo pidió el usuario: que se vea el trabajo.
- `Mochila.aMano` es lo guardado al alcance; `disponible` y `tomar` lo juntan con la carga. Fabricar usa siempre esas dos, no `inv.carga`.
- No hay botón de correr (lo pidió el usuario): se esprinta empujando el joystick más allá del aro.
- El personaje de siempre es hombre y barrigón (lo pidió el usuario) y ahora es uno más de la tribu. Su aspecto y el de todos sale de `src/render/vestuario.ts`: piezas por hueso y tres estilos (`ESTILOS`). A quien no trae ropa apuntada se le elige siempre la misma (`completar`), así las partidas viejas no cambian. **El usuario tiene que elegir estilo**; luego se quitan los otros dos.
- La textura del suelo y de las copas es una sola, hecha por código (`textura.ts`). En el sombreador del terreno, dentro de un `if` se lee con `textureLod` y el nivel ya calculado: con `textureGrad` se quedaba colgado al abrir.
- De lejos la gente se dibuja hasta un tercio mayor (`Gente.aumento`) para que se la distinga; la física no cambia.
- `Juego.dentro` es la persona que se lleva en la vista de antes. En el juego de ahora es siempre nadie: **no se entra en la gente** (lo pidió el usuario).
- Las plantas y obstáculos se cargan alrededor de cada persona, detrás de lo que se ve: si no, atravesarían árboles lejos de la cámara.
- La versión 6 del guardado añadió la tribu, la 7 la sociedad y el mapa de 12 km, la 8 qué mapa usa cada partida, y la 9 la confianza, los recuerdos, los encargos, las preguntas y la guía, y la 10 los años, la memoria, los senderos y los inventos (`lugar.dato`, `tribu.ingenio`). Al abrir una de antes se avisa (`almacen.venia`). La que se deja al empezar otro mundo queda en `creciente.partida.apartada`. La partida anterior queda intacta en `creciente.partida.antes`; si ya había una de otra versión, pasa a `creciente.partida.antes.<versión>`.
- Hay dos mapas. `tierra: 'antigua'` es el inventado, de 12.288 m, y **no puede cambiar**: `tests/huella.json` guarda cómo era. `tierra: 'real'` es el Creciente Fértil, de 12.000 m, y lo usan las partidas nuevas. `epocaDe(id, tierra)` da la época con sus lugares ya puestos.
- En el mapa real la geografía es fija y la semilla solo pone detalle. Donde no hay agua, el nivel es `SECO`: el Mar Muerto y Jericó están bajo el nivel del mar.
- Los lugares con `desde` no existen para quien juega hasta ese año (`enUso`). Son oportunidades, nunca edificios que aparecen.
- Los tests de la tribu y la sociedad se pasan en los dos mapas (`*-real.test.ts`).
- La vista de antes (tercera persona) ya no sale en el menú; queda con `?vista-antes` en la dirección, para comparar, hasta que se quite.
- Con una pregunta abierta el juego está parado (`juego.pausado`) pero la cámara se mueve (`juego.preguntando`). Al cerrar cualquier ventana se usa `reanudar()` de `main.ts`, que no sigue si alguien espera respuesta.
- Pantalla de referencia: **798×275**, lo que queda dentro de la app de Claude. Nada se corta ahí y los botones miden 44 px o más.
- Un día son 600 s (`segundosPorDia`): lo que dependa del día se escala con ese dato, nunca con un número fijo.
- La gente que llega sale siempre de una tribu (`sociedad.gente(id)`), y la que se va, entra en otra. La edad es `p.anios`, no `p.def.anios`.
- Norte = −Z, este = +X. Unidades en metros y segundos.

## Progresión (segundo documento del usuario)

- Bloque = orden en que se programa. Etapa = avance dentro del juego. No mezclarlos.
- Nada se desbloquea por fecha ni por puntos: material, herramienta, temperatura, atmósfera, conocimiento, gente y excedente.
- Tres niveles por técnica: descubierta, dominada, extendida. Cambio de etapa por hito con varias condiciones; lo anterior sigue siendo útil.
- Dos relojes (año de la partida y época real), sin castigo. Salto de generación opcional.
- Cada avance trae un coste. Ritmo de 10-20 horas por etapa, configurable; cada rato de 20 minutos deja algo.
- Reducir mineral y fundir metal son procesos distintos.
- Una técnica nueva entra primero en `cronologia/`, con fuente o `pendiente`, y el test tiene que pasar.
