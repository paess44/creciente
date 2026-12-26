# Creciente (título provisional)

Juego web 3D de mundo abierto para móvil Android, de uso personal: sin cuentas, anuncios, tienda ni multijugador. Aventura en tercera persona, low poly, que empieza hacia el 10.000 a. C. en un territorio inspirado en el Creciente Fértil, justo antes de la agricultura. El avance es lento y se gana con conocimiento. Más adelante habrá otras épocas: **los datos de cada época van separados del motor**.

El plan y el estado están en `PLAN.md`. Las normas de rigor, las fuentes y las licencias, en `REALISMO.md`. Las ocho etapas del avance dentro del juego, en `CRONOLOGIA.md`: **en fechas y progresión manda ese documento**.

## Prioridades, por este orden

1. Moverse es fluido y agradable con los pulgares.
2. El mundo se siente grande y apetece explorarlo.
3. Hay muchas cosas que hacer y el mundo responde con lógica.
4. Técnicas y desarrollo se corresponden con lo que se sabe de la realidad.
5. Se ve bonito dentro de lo sencillo.

Si dos chocan, gana la de número más bajo.

## Cómo se trabaja

- **Una fase cada vez.** No se adelantan sistemas de fases futuras; se para al acabar cada una y se espera a que el usuario la pruebe.
- Nada histórico sin fuente. Si no se encuentra, `pendiente: true`; nunca se inventa.
- Código, comentarios y textos en español.
- Antes de dar algo por hecho: `npm test`, `npm run build` y probarlo en un navegador táctil, mirando capturas.

```
npm run dev        desarrollo, visible en la red local
npm test           tests de la simulación (incluye cruzar el mundo entero)
npm run cronologia rehace CRONOLOGIA.md desde los datos y pasa su test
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
| `src/sim/consejero.ts` | La guía del principio: el aviso único, los pasos del primer día y los objetivos | Textos y pasos en `guia.json` de la época. Un solo aviso a la vez, y solo señala sitios ya vistos |
| `src/sim/cronologia.ts` | Revisa el árbol de técnicas y escribe `CRONOLOGIA.md` | El juego aún no lo usa |
| `src/epocas/<época>/cronologia/` | Etapas, técnicas, recursos y fuentes de la progresión. 1 y 2 completas; de la 3 a la 8, esquema | Los ids de `juego` enlazan con `tecnicas.json` |
| `src/epocas/<época>/` | JSON: mundo, biomas, flora, rocas, sueltos, materiales, objetos, técnicas, animales, fuentes | Aquí vive lo histórico. El motor no nombra especies ni lugares |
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
- El personaje es hombre, barrigón y de dibujos animados (lo pidió el usuario). `Aspecto` en `figura.ts` permite otros para la gente que vendrá.
- Norte = −Z, este = +X. Unidades en metros y segundos.

## Progresión (segundo documento del usuario)

- Fase = orden en que se programa. Etapa = avance dentro del juego. No mezclarlas.
- Nada se desbloquea por fecha ni por puntos: material, herramienta, temperatura, atmósfera, conocimiento, gente y excedente.
- Tres niveles por técnica: descubierta, dominada, extendida. Cambio de etapa por hito con varias condiciones; lo anterior sigue siendo útil.
- Dos relojes (año de la partida y época real), sin castigo. Salto de generación opcional.
- Cada avance trae un coste. Ritmo de 10-20 horas por etapa, configurable; cada rato de 20 minutos deja algo.
- Reducir mineral y fundir metal son procesos distintos.
- Una técnica nueva entra primero en `cronologia/`, con fuente o `pendiente`, y el test tiene que pasar.

## Visión completa (para las fases que vienen)

**Rigor.** El juego no bloquea por fecha: con materiales, temperatura y conocimiento se puede adelantar a la historia, pero nunca saltarse la física, la química o la biología. El cuaderno explica por qué algo ha funcionado y, una vez descubierto, cuándo y dónde se usó de verdad.

**Movilidad.** Joystick a la izquierda, arrastrar a la derecha gira la cámara, pellizco para el zoom. Andar, correr, saltar, agacharse, nadar y trepar, con resistencia. Un botón grande para golpear con lo empuñado y otro de usar según lo que haya delante; pulsación larga para ver todas las opciones. La cámara no atraviesa el terreno ni marea. Sensibilidad ajustable, modo zurdo, botones grandes dentro de los bordes seguros.

**Mundo.** Unos 4 × 4 km desde una semilla. Valle con río, bosque de robles y pistachos, estepa, marisma, colinas y montaña con cuevas y vetas. Los recursos dependen del lugar: arcilla junto al río, sílex en caliza, malaquita y obsidiana lejos. Día y noche, clima y estaciones que afectan a plantas, animales y personaje. Puntos reconocibles a lo lejos. El mapa se dibuja según se explora.

**Materiales y experimentación (el corazón del juego).** Cada material tiene propiedades (dureza, fragilidad, humedad, plasticidad, densidad, ignición, fusión, toxicidad, valor nutritivo…). Acciones: golpear, tallar, moler, calentar, mojar, secar, mezclar, atar, fermentar, enterrar. El resultado sale de reglas sobre propiedades y condiciones, **no de una lista de recetas**: la arcilla húmeda se agrieta si se calienta deprisa; seca y con temperatura suficiente se vuelve cerámica. El fuego tiene temperatura real según combustible, aire y hogar u horno. Los fallos también enseñan: siempre hay un resultado y una observación.

**Inventario.** Límite por peso y volumen; al principio solo las manos, y cestas, bolsas, odres y vasijas amplían cuánto y qué se lleva. Objetos con calidad, desgaste, filo, humedad, temperatura y frescura. Cualquier objeto se empuña y se usa sobre el mundo, otro objeto, un animal o uno mismo. Herramientas por piezas (cabeza, mango, atadura, adhesivo), reparables y desmontables. Barra rápida de 5, cuadrícula con arrastrar y soltar, filtros, orden y ficha con las propiedades conocidas. Se puede soltar, colocar y guardar en depósitos; la conservación depende del sitio (seco, húmedo, enterrado, ahumado, salado).

**Técnicas de vida.** Varios caminos válidos para cada necesidad.
- Comida: recolección, caza, trampas, pesca, molienda, piedras calientes, asado, secado, ahumado, salazón, fermentación.
- Agua y salud: fuentes, transporte, agua en mal estado, plantas útiles o tóxicas, heridas.
- Abrigo: cueva, paravientos, choza, adobe, piedra; pieles, curtido, cordelería, cestería, tejido.
- Materiales: sílex, hueso, asta, madera, fibras, betún, resina, arcilla, yeso, cal, pigmentos, metales.
- Producción: siembra, riego, almacenamiento, cría, selección de semillas.

**Conocimiento.** El árbol empieza casi vacío y se revela con lo que se observa y se prueba. El cuaderno da pistas, no soluciones. Dominar algo mejora la calidad, ahorra tiempo y permite enseñarlo. No hay puntos que gastar.

**Seres vivos.** Cadena alimentaria con población, hambre, reproducción y migración; las zonas lejanas se simulan de forma simplificada. Cazar o recolectar de más tiene consecuencias. Rasgos heredables: seleccionar semillas o crías lleva poco a poco a la domesticación. Especies iniciales: gacela, uro, oveja y cabra salvajes, jabalí, lobo, perro, peces, trigo y cebada silvestres, legumbres, roble y pistacho.

**Personaje y grupo.** Se maneja a una persona con libertad para vivir como quiera. Más adelante se une gente a la que enseñar y encargar tareas. Se envejece; al morir se sigue con otra persona del grupo, que conserva lo enseñado o registrado.

**Tiempo.** Tiempo real con pausa. Un día son 20 minutos y un año, 12 días, configurables. Dormir y las tareas largas aceleran el tiempo, que se detiene si pasa algo importante. Más adelante, con reservas, se podrá dejar pasar una estación o varios años. Con la app cerrada, el juego está en pausa.

**Técnica.** TypeScript, Vite, Three.js. PWA en horizontal y a pantalla completa, sin conexión una vez instalada. Guardado local automático, con exportar e importar. 60 fps en un móvil de gama media y nunca menos de 30. Panel de depuración con fps, llamadas de dibujado y memoria.
