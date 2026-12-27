# Plan

Manda el cuarto documento del usuario: **un mundo cerrado que avanza solo**. Se hace un paso, se prueba en el móvil y solo cuando dice «sigue» empieza el siguiente. Los bloques de antes quedan debajo; lo que falta de ellos entra en estos pasos.

| Paso | Qué | Estado |
|---|---|---|
| 1 | **El mapa real,** guardado versión 8 y pruebas | Hecho; falta medirlo en tu móvil |
| 2 | Motor del mundo por zonas y grupos, que se ejecuta solo, sin tocar la partida: seis tribus, unas diez técnicas, 3.000 años, 20 semillas y gráficas | Hecho y aprobado |
| 3 | Conectar el motor a la partida: población cerrada, tribus que avanzan, desgaste | Vecinos cerrados y edades, hechos; el motor de lejos, en la segunda parte de la entrega 2 |
| 3 b | **La mecánica nueva** (`VISION.md`, «Quien los guía»): la tribu pregunta, se toca la cosa y no a la persona, pedir herramientas, problemas de verdad, carácter y recuerdos | Repartida en cinco entregas, abajo. **La primera y media segunda, hechas** |
| 4 | Tres ritmos, línea del tiempo, capas del mapa y el bloque 3 (menús, tareas, construir, marcas) | |
| 5 | Nuevo aspecto (bloque 4): tres estilos y se elige | Adelantado porque lo pediste: suelo con textura y gente nueva. **Falta que elijas estilo** |

## La mecánica nueva, en entregas que se juegan

Aprobadas. Cada una se prueba en el móvil antes de seguir.

1. **Mandar y que te pregunten.** Tocar la cosa y va quien mejor lo hace; cámara nueva; tres botones (Tribu, Pedir, Mapa); se deja de entrar en la gente. Preguntas urgentes con el juego en pausa, carácter, confianza y negarse. Pedir qué herramienta y con qué. Guardado versión 9: antes de pasar tu partida, aviso y copia. **Hecha; falta que la pruebes.**
2. **Un mundo que vive.** El motor conectado y la población cerrada; nacer, crecer y morir con aviso; saltos de tiempo que se paran si pasa algo; consejo de noche; la tribu elige quién habla por ella; al volver, un poco de tiempo ha pasado. **Primera parte hecha; falta que la pruebes.** Detalle abajo.
3. **Familias y tratos.** Parejas, faltas y consejo, los cuatro pactos, exploraciones contadas y rumores.
4. **Conflictos.** Agravios y señales, la pelea con tres órdenes, heridas que dejan marca, cautivos, paz, rencor y bandos.
5. **Creencias y clanes.** Muertos, animales sagrados, fiestas y piedras; grupos hermanos; el poblado que levantan solos.

## Entrega 2, primera parte. Gente que razona, inventos y tiempo

- **Razonan.** Cada cual pesa lo que falta en casa, la luz que queda, lo lejos que está, quién va ya, su cansancio y su maña, y elige. En su tarjeta se lee por qué y qué ha descartado. Recuerdan dónde había cosas, no vuelven adonde se acabó y se lo cuentan al charlar. Beben antes de alejarse y guardan más en otoño.
- **Se mueven.** Buscan por dónde rodear agua, cuestas, chozas y rocas; van en compañía si es lejos; lo muy pisado se vuelve sendero, se ve en el suelo y se anda más deprisa.
- **Inventan por necesidad.** Seis problemas (agua, riego, comida, comida que se pasa, leña, piedra) suben y bajan solos. Cuando uno aprieta, alguien tiene una idea y te la cuenta con dos planes: el que más cuenta sale y el más ambicioso. Si no contestas, se deciden ellos. Puede fallar, y el fallo enseña. Diez inventos: odres, pozo, balsa, zanja, sembrado, lazos, secadero, granero, leñera y cantera. Cada uno pide su sitio (la zanja solo si el agua baja), su material y su gente, y trae otro trabajo.
- **El sitio se gasta.** Cuanto más tiempo y más gente, más lejos hay que ir. Por eso se inventa, y por eso a veces conviene mudarse.
- **Tiempo.** Un día dura diez minutos, la mitad que antes. Rápido, ×5. Saltos hasta mañana, una estación o un año, que se paran si nace, muere o enferma alguien, si algo se logra o si falta comida.
- **Vida.** Cumplen años, crecen, nacen y mueren con días de aviso; se les entierra cerca. Quien llega sale de otra tribu, que lo pierde, y quien se va, llega a otra. La persona de partida no muere por ahora.
- **Si no caben,** a los tres días levantan otra choza por su cuenta.
- **Guardado 10,** con aviso y copia.

Un año saltado y un año vivido dan resultados parecidos (prueba en `entrega2.test.ts`). Un año saltado cuesta unos 150 ms de cálculo.

Medido igual que antes (mediana y p95 por fotograma, en ms, antes → ahora): campamento 8,9 y 11,1 → 11,4 y 14,0; en rápido 9,4 y 11,3 → 10,0 y 17,4; media distancia 7,6 y 9,9 → 7,9 y 10,4; de lejos 6,2 y 8,4 → 6,8 y 9,6. Los mismos triángulos. **Falta medirlo en un móvil de verdad.**

**Segunda parte, sin hacer:** consejo de noche junto al fuego, elegir quién habla por ti, que pase un poco de tiempo al volver, el motor para las tierras lejanas y qué pasa si quedan muy pocos.

## Entrega 1. Mandar y que te pregunten

- **Tocar la cosa.** Sale qué es, qué se puede hacer y quién iría, con su motivo. Se puede cambiar de persona o mandar a tres o a todos. Si falta la herramienta, se pide desde ahí.
- **Tres botones:** Tribu, Pedir y Mapa. «Casa» solo sale cuando la cámara está lejos. Fuera «Varios», «Gente», «Entrar» y la vista de antes.
- **Pedir:** diez cosas; cinco se conocen y cinco hay que descubrirlas trayendo el material. Se elige piedra y persona, buscan lo que falte y se ve cómo la hacen.
- **Preguntas:** el juego espera, se ve a quien habla y hay dos o tres respuestas. No contestar también es contestar.
- **Carácter y confianza:** cada persona es de una manera, recuerda lo que decidiste y puede decir que no. Insistir funciona, pero cuesta confianza.
- **Menús:** Tribu empieza por la gente, con una ficha de cada cual; Pausa va en cuatro pestañas.
- **Guía:** cinco capítulos que se hacen jugando, con flecha, avisos la primera vez que pasa algo, y ayuda por temas. Se puede saltar, apagar y repetir.
- **Guardado 9:** aviso al abrir y copia intacta de la partida anterior.

Medido en las mismas condiciones que antes (mediana y p95 por fotograma, en ms): campamento 11,1 y 12,5 → 10,7 y 13,2; en rápido 10,9 y 13,8 → 11,1 y 13,1; media distancia 9,9 y 15,2 → 10,1 y 15,0; de lejos 7,5 y 10,6 → 8,8 y 11,4. **Falta medirlo en un móvil de verdad.**

Sin hacer, a propósito: nadie muere todavía, no hay saltos de tiempo ni consejo de noche.

## Paso 2. El motor del mundo

`src/sim/motor/`, con los datos en `motor.json` de la época. No toca la partida ni el juego lo usa todavía.

- **256 zonas** de 750 m sacadas del mapa, con caza, pesca, plantas, bosque y suelo. Lo que se gasta vuelve poco a poco; donde se acaba, solo vuelve si queda al lado.
- **Grupos** con cuántas personas hay de cada edad. Cada año eligen lo que mejor les sale (cazar, pescar, recolectar, sembrar o cuidar el rebaño), nacen y mueren, se tratan con los vecinos, se casan fuera, comparten comida, y se quedan, se van, se parten o se juntan.
- **Diez técnicas:** lazos, guardar comida, casa redonda, trueque, hachas para talar, sembrar cereal, guardar semilla, granero, legumbres y cabras. Aparecen si coinciden material, gente, tiempo, práctica y un motivo; verlas en otros acelera; sin uso se olvidan.
- **Cada suceso guarda sus causas:** `cadena()` va hacia atrás y `efectos()` hacia delante.
- **De cerca, personas:** `aPersonas()` pone nombre a todo un grupo sin cambiar cifras ni lo que vaya a pasar; `aGrupo()` vuelve.

`npm run motor` lanza 20 semillas en menos de un minuto y deja las gráficas en `salida-motor/informe.html`.

**Qué se aprovecha:** el mapa por zonas y las posiciones; paisajes, animales y plantas; las seis tribus; el árbol de técnicas con sus fuentes; el trato, las salidas y las mudanzas; el azar con semilla.

**Qué choca con la población cerrada** (se arregla en el paso 3):

| Hoy en el juego | Tiene que ser |
|---|---|
| `llegar()`: gente que ve el humo y aparece, también como premio de una meta | Sale de una tribu concreta, que la pierde |
| Al visitar o explorar se une alguien inventado; el que «vagaba sin compañía» | Lo mismo |
| Quien se va por hambre desaparece | Llega a otro grupo |
| Nadie muere ni cumple años, y las criaturas crecen en seis días | Edades y muertes con aviso |
| Tope de 24 personas para todo el mundo | Solo cuántas se dibujan de cerca |
| Las otras tribus tienen un número fijo de gente y nunca cambian | El grupo del motor |
| Caza, plantas y piedra vuelven a los pocos días, haya lo que haya | Vuelven si queda de dónde, según la zona |

**Lo que hay que saber antes del paso 3**

- Sin nadie que los guíe, un grupo dura unos 400 años de media y luego se une a otro. **El campamento de tu tribu llegó entero al final en 2 de 20;** en las demás siguieron sus descendientes con otro nombre. En la partida, eso tendrá que verse y poder evitarse.
- La caza cae deprisa alrededor de cada campamento y ahí se queda. Está bien como presión, pero quizá haya que suavizarla al jugarlo.

## Paso 1. El mapa real

- **Datos** en `src/epocas/creciente-fertil/mapa/`, tal como llegaron. Al compilar se comprimen de 4 MB a unos 0,8, y también funcionan sin conexión.
- **Terreno:** la forma sale del mapa; la semilla pone relieve fino, dunas, árboles, rocas y animales, sin tocar ríos ni lugares. Dieciocho ríos con vados cada 330-500 m, lagos a su nivel, oasis y marismas con charcas.
- **Lugares:** los dieciséis de antes más los del mapa, unidos cuando son el mismo. Uno que aún no se usaba no se nombra ni se descubre: solo hay terreno.
- **Tribus:** las seis, en sus posiciones. La gente de la Sombra pasa al Zagros, como dice el mapa.
- **El mar que subirá:** los datos ya están (`seraMar`). El Golfo empieza seco. Que suba llega con los ritmos largos.
- **Guardado 8:** cada partida recuerda su mapa. Las de antes siguen en el suyo, con copia. Al empezar otro mundo, la partida de ahora se guarda aparte y se puede volver a ella.
- **Medidor** en Menú → Medir cómo va en este móvil.

**Medido** en un navegador a tamaño de móvil con el procesador frenado cuatro veces, alternando los dos mapas (trabajo del juego por imagen, mediana y p95; 30 fps son 33 ms):

| | Mapa de siempre | Mapa real |
|---|---|---|
| Campamento | 10,3 / 14,9 ms | 10,8 / 15,6 ms |
| Campamento ×4 | 9,8 / 12,5 | 10,7 / 14,6 |
| A media distancia, moviendo | 8,9 / 13,5 | 9,8 / 14,0 |
| De lejos, moviendo | 8,0 / 14,0 | 7,9 / 13,2 |
| Memoria de JavaScript | 41 MB | 53 MB |

| Mapa real, moviendo la vista | Mediana / p95 |
|---|---|
| Éufrates | 7,5 / 12,1 ms |
| Tauro | 7,0 / 10,5 |
| Costa | 10,5 / 14,7 |
| Desierto | 4,9 / 7,9 |
| Marisma | 6,6 / 11,4 |

De una vez a otra bailan un 20-30 %. No incluye lo que tarda la gráfica: **falta medirlo en un móvil de verdad.**

## Bloques de antes

| Bloque | Qué | Estado |
|---|---|---|
| 0 | Revisión, sin cambiar nada | Hecho |
| 1 | Prueba rápida de la vista desde fuera, con doce personas | Hecho y probado: le faltaba un para qué |
| 2 | **Un para qué:** metas de tribu, crecer, mundo de 12 km con climas, cinco tribus más y salidas en grupo | Hecho |
| 3 | Menús, tareas, construir donde se quiera, marcas y senderos | |
| 4 | Tres estilos visuales en la misma escena; el usuario elige | |
| 5 | Gente que vive por su cuenta | |
| 6 | Otros grupos, a fondo: que vivan aunque no los mires | |
| 7 | Agricultura y ganadería | |
| Después | Experimentar con materiales, hornos y metales, agua y oficios, bronce | Sin orden cerrado |

**Bloque no es etapa.** Bloque: orden en que se programa. Etapa: avance dentro del juego (`CRONOLOGIA.md`). Las etapas 1 a 3 quedan muy completas antes de tocar las demás.

## Bloque 0. Lo que se encontró

Medido en un navegador a tamaño de móvil, con el procesador frenado cuatro veces. No es un móvil: sirve para comparar antes y después.

| | Antes de la vista nueva |
|---|---|
| Quieto en el campamento, calidad media | 9,3 ms por fotograma (p95 14,2) |
| Esprintando por el bosque | 9,7 ms (p95 15,5) |
| Dibujado | 113 llamadas, 311.000 triángulos |
| Memoria de JavaScript | 21 MB, 134 geometrías |

**Hecho:** mundo, física, cámara en tercera persona, recoger, fabricar, cazar, pescar, fuego, almacén, animales y peces, guía del principio, guardado con copia doble, exportar e importar.

**A medias:** conocimiento (hay técnicas sueltas, sin niveles), estaciones (solo cambian la temperatura), animales (solo existen cerca del personaje), mapa (marcas sin nombre).

**Fallos:**

- Menús: 14 botones a la vez en pantalla; las cosas, fabricar y la guía están en el mismo panel.
- Construcción: sale siempre a 1,7 m delante del personaje, sin elegir sitio ni giro; no se desmonta. **La séptima choza borraba la primera sin avisar** (también camas y hogueras).
- Mapa: abrirlo para el juego; las marcas no tienen nombre ni nota, y un segundo toque las borra sin preguntar.
- Desplazamiento: solo a pie y mirando; no hay ir a una marca, saltar a un sitio ni senderos.

**Se aprovecha:** mundo, física (cada persona usa la misma que el personaje), vegetación por distancias, figura (admite otros aspectos), fuego, almacenes, objetos, animales, minimapa y guardado. **Entrar en alguien es la vista de antes, con otra persona dentro.**

**Hay que cambiar:** la cámara, los dedos, cargar mundo alrededor de cada persona y no solo de una, que los animales noten a cualquiera, y que el centro de la partida sea la tribu.

## Bloque 1. Prueba rápida de la nueva vista

- **Cámara:** un dedo desplaza, pellizco, dos dedos giran, límites y botón de campamento. Cerca, caras y gestos; a media distancia, el campamento; lejos, el territorio con iconos.
- **Selección:** tocar a alguien y después el destino. «Varios» rodea a un grupo con el dedo.
- **Seguir y entrar**, con un botón siempre visible para salir.
- **Tiempo:** pausa, normal y rápido. Se manda también en pausa.
- **Doce personas** con tareas sencillas: buscar leña, fibra, piedra y comida, cuidar el fuego, beber, trabajar junto al fuego, descansar y dormir.
- La vista de antes sigue en el menú.

**No entra, a propósito:** prioridades de la tribu, carácter, relaciones, hambre de cada persona (bloque 4), construir con silueta y tareas (bloque 2), otro aspecto (bloque 3). El perro del comienzo no tiene bloque asignado: se propone el 4.

**Medido después** (mismas condiciones que en el bloque 0, por fotograma):

| | Mediana | p95 |
|---|---|---|
| Desde fuera, campamento con las doce personas | 10,0 ms | 14,0 |
| Lo mismo en rápido (×4) | 13,3 ms | 21,0 |
| Recorriendo a media distancia | 8,7 ms | 15,5 |
| Recorriendo de lejos | 8,4 ms | 12,9 |
| Vista de antes, ahora con doce personas alrededor | 12,5 ms | 22,4 |

30 fps son 33 ms. Memoria: 34 MB. Abrir tarda unos dos segundos más en ese mismo navegador (de 8,5 a 10,6). **Falta medirlo en un móvil de verdad.**

**Guardado:** formato 6, con las doce personas. Una partida anterior conserva posición, cosas, sitios y marcas, y el campamento sale junto a su refugio. Antes de pasarla se guarda una copia intacta: Menú → Copia de antes de la tribu.

**Se nota y queda para después:** los cestos y hoyos a menos de 15 m del campamento los usa toda la tribu, también los que ya tenías puestos.

**Terminado cuando:** recorres el territorio, encuentras a cualquiera, le mandas algo y te metes en su piel sin leer instrucciones.

## Bloque 2. Un para qué

Lo que dijiste al probar el bloque 1: no se le ve sentido, hace falta algo que hacer, crecer como sociedad, explorar, un mapa más grande con climas y animales distintos, más tribus y acciones con la tribu.

La vuelta entera: **salir → encontrar algo o a alguien → volver con ello → vivir mejor → ser más → necesitar más → salir más lejos.**

1. **Una meta a la vista.** Siete, por orden, siempre con lo que falta y lo que se gana. De un campamento de doce a una banda grande que reúne a las demás tribus. Siempre se puede hacer otra cosa.
2. **Crecer.** La tribu come de lo guardado. Con comida, techo y buen ánimo llega gente o nace alguien; con hambre de varios días, alguien se va. Hasta 24 personas por ahora, por rendimiento.
3. **Mundo de 12 × 12 km.** Los 4 km de siempre no cambian ni una piedra; alrededor hay cuatro paisajes nuevos: desierto al sur, costa y mar al oeste, bosque de cedros al noroeste y meseta fría con un lago al nordeste. Cada uno con su clima, sus plantas, sus animales y lugares con nombre.
4. **Cinco tribus más,** una por paisaje. A cada una le sobra algo y le falta algo. Recuerdan cómo las tratas: se pasa de desconocidos a amigos hablando, regalando y cambiando. Cada una enseña una cosa que mejora la vida.
5. **Acciones de tribu.** Explorar, cazar en grupo, visitar, levantar entre varios, hacer fiesta, mudarse y decidir en qué se trabaja más.

**Lo que no entra:** senderos, provisiones a elegir, construir donde se quiera (bloque 3); que las otras tribus vivan sin que las mires (bloque 6); sembrar (bloque 7).

**Guardado:** formato 7. Se conserva todo; el mapa explorado se pasa a la cuadrícula nueva y se guarda copia de la partida anterior.

**Terminado cuando:** al abrir el juego sabes qué toca, mandas una expedición, conoces a otra tribu y la tuya ha crecido, sin explicaciones.

## Bloque 3. Lo que ahora molesta

- **Menús:** cuatro accesos (Tribu, Construir, Tareas, Cuaderno); el inventario se abre desde una persona o un almacén, el mapa desde el minimapa. Todo a dos toques. Cerrar, volver y confirmar, siempre en el mismo sitio. Lo que no se puede usar se ve apagado y dice qué falta. Ayudas breves, repetibles y desactivables.
- **Tareas:** prioridades de la tribu, encargos y mis objetivos. Cada una con qué, por qué, qué falta, quién y progreso. Una fijada como máximo. Encargos sin elegir persona.
- **Construir donde quiera:** silueta que se arrastra y se gira; verde o rojo con el motivo escrito; nada se gasta hasta confirmar. Marcar, llevar materiales, levantar; ayudan otros. Mover antes de empezar, desmontar después. El sitio importa.
- **Mapa y marcas:** nombres propios; marcas con icono, color, nombre y nota; filtros; brújula con la activa; fecha de lo que cambia.
- **Viajes:** saltar a cualquier marca o persona; provisiones que se eligen; senderos que salen con el uso; vados, balsas y canoas; ir hasta una marca con el tiempo acelerado. Animales de carga y carros, solo cuando toque y con la fecha comprobada.

**Terminado cuando:** colocas una cabaña donde quieres, la giras, encargas la obra, marcas un sitio con nombre y vas a él, sin explicaciones.

## Bloque 4. Nuevo aspecto

**Hecho antes de tiempo:** suelo con hierba, tierra, piedras, arena rizada y vetas; copas con hojas; y gente con ropa, tocado, pintura y carga propios. Tres estilos en el menú, «Aspecto de la gente»: **redondos** (con contorno, como un tebeo), **tallados** (caras planas) y **curtidos** (cabeza pequeña, piernas largas y espalda ancha). Sustituyen a los tres de abajo. Cuando elijas, los otros dos se quitan.

La misma escena (campamento, río, árboles, tres personas y una gacela) en tres estilos: **naturalista estilizado**, **pintado a mano** y **maqueta artesanal**. Capturas de día, al atardecer y de noche, con sus fps. **Se espera a que elija.** En los tres, personas de verdad y no muñecos: edades, cuerpos, peinados y ropa distintos, manos y herramientas visibles y animaciones propias. Sin tópicos de cavernícola.

## Bloque 5. Gente que vive por su cuenta

- Necesidades, salud, edad, habilidades, carácter, gustos, relaciones, recuerdos y objetivos. Nadie es bueno en todo. Solo saben lo que han visto, vivido o les han contado. Al tocarlos, qué hacen y **por qué**, en una frase.
- Familia, amistad, rivalidad, reparto, cuidados, música, duelo. El conocimiento pasa por imitación y enseñanza, y puede perderse. Las creencias, con respeto y como hipótesis.
- Mi tribu, siempre persona a persona; los demás, simplificados a lo lejos y sin saltos.
- **Test de un año** que detecte gente atascada, sin comer teniendo comida o repitiendo sin fin.

## Bloque 6. Otros grupos, a fondo

El bloque 2 los pone en el mundo: se encuentran, se tratan, cambian y enseñan. Aquí pasan a vivir aunque yo no haga nada: se mudan con la estación, crecen o pasan hambre, se tratan entre ellos y vienen por su cuenta. Costumbres propias, señas al principio, conflictos con motivo, como dice `VISION.md`. Lo descubierto se extiende por contacto. Las diferencias salen del entorno y la experiencia, nunca de ser más listos.

## Bloque 7. Agricultura y ganadería

Un cereal, una legumbre y la cabra. Cultivo completo, con plagas, sequía y suelo agotado; ganado observado, acercado, cercado y criado. Se puede probar desde el principio; lo que tarda son los resultados. Fechas de partida del usuario (Zeder, 2011): cultivo desde hacia el 9550 a. C., oveja manejada hacia el 8550 y cabra hacia el 7950. **Se cotejan con `CRONOLOGIA.md` y con la fuente al empezar el bloque.**

## Etapas del juego

Los números de fase de esta tabla son del plan antiguo; se reordenan al acabar el bloque 6.

| Etapa del juego | Se programa en | Qué falta para jugarla entera |
|---|---|---|
| 1. Últimos cazadores-recolectores | Fases 2 y 3 | Arco, trampas, redes, siega y cal; perro (fase 4); el hito del año entero, con gente (2D) y estaciones (fase 4) |
| 2. Primeras aldeas y cultivo | Fases 4 y 5 | Siembra y estaciones en la 4; granero y obra en grupo en la 5 |
| 3. Domesticación | Fases 4 y 5 | Rasgos heredables en la 4; paso de generaciones en la 5 |
| 4. Cerámica y leche | Fase 6 | Hornos, vasijas y conservación |
| 5. Riego y oficios | Fase 7 (nueva) | Agua que corre, oficios con gente, barco |
| 6. Cobre | Fase 6 | Carbón, aire forzado, reducir y fundir por separado |
| 7. Rueda, arado y ciudades | Fase 7 (nueva) | Transporte, almacenes y cuentas |
| 8. Bronce | Fase 8 (nueva) | Rutas largas y aleaciones |


## Lo que ya estaba hecho y lo aplazado (plan antiguo por fases)

Las fases 1 a 2C están hechas. De la 2D en adelante, lo que sigue vale como lista de ideas: lo sustituyen los bloques 4 a 6 y, si chocan, ganan los bloques.

### Fase 1. Moverse por el mundo — hecha y probada por ti

**Terminada cuando:** cruzas el mundo de punta a punta corriendo, nadando y trepando, sin tirones ni huecos en el terreno, y al cerrar y volver a abrir sigues donde estabas.

| | Comprobado | Cómo |
|---|---|---|
| Cruzar el mundo | Sí, en simulación | Un caminante automático lo cruza de oeste a este, de norte a sur y de la cumbre a la marisma, con varias semillas (15-34 min cada viaje), nadando y trepando |
| Terreno sin huecos | Sí | Los tests comparan los bordes de las parcelas y el relevo entre niveles de detalle |
| Seguir donde estabas | Sí | Cerrar y abrir sin conexión en un navegador táctil emulado |
| Controles táctiles | Sí, emulados | 18 comprobaciones con varios dedos a la vez |
| **Sin tirones (60 fps)** | **No** | Aquí no hay un móvil ni una gráfica reales. Es lo primero que hay que mirar |

Incluye: 6 biomas, 2 ríos, lago y marisma, volcán, mesa, picos, agujas y 3 abrigos rocosos; vegetación, día y noche, nubes; andar, trotar, esprintar, saltar, agacharse, nadar y trepar con resistencia; cámara, modo zurdo, calidad ajustable, panel de depuración, guardado, exportar e importar.

**Qué mirar al probarla:** ¿el pulgar llega bien a todo?, ¿marea la cámara?, ¿son buenas las velocidades?, ¿el mundo se hace grande o vacío?, ¿qué fps marca el panel en el bosque y en el valle?

### Fase 2. Hacer cosas y sobrevivir

A petición tuya va en tres entregas, y los animales y la gente se adelantan desde las fases 4 y 5.

#### 2A. Que el muñeco haga cosas — hecha, pendiente de tu prueba en el móvil

- Personaje de dibujos animados: cabezón, barrigón, con barba y gestos exagerados.
- Controles en abanico alrededor del pulgar: golpear, usar, saltar y agacharse; correr va en el joystick. Además, barra rápida de 5 huecos y mochila.
- Recoger con la mano, picar roca y talar. Lo cogido desaparece y vuelve a crecer a los días.
- Fabricar por piezas: lascas, cordel, cuchillo, hacha, lanza y cesta. El material de la cabeza y el del mango cambian cuánto corta y cuánto dura.
- Mapa que se dibuja al explorar, con marcas propias y minimapa.
- Límite de carga por peso y volumen; una cesta lo amplía.

**Qué mirar al probarla:** ¿llegas a todo sin recolocar la mano?, ¿aciertan Golpear y Usar con lo que querías hacer?, ¿se entiende cómo fabricar sin que nadie lo explique?, ¿cuántos fps marca el panel?

#### 2B. Que el mundo responda — hecha, pendiente de tu prueba en el móvil

- Ocho animales de la época y la zona: gacela, oveja y cabra salvajes, jabalí, uro, liebre, zorro y lobo. Cada uno ve, oye y reacciona a su manera.
- Caza agachado o con lanza, cuerpo a cuerpo o lanzándola. Despiece en carne, piel, hueso y cuerno.
- Hambre, sed, frío y heridas. Fuego que gasta leña, da calor y aleja a los lobos. Cama y choza para dormir.
- 27 cosas que fabricar, entre ellas zurrón, odre, capa y torta de pan.
- Inventario por grupos: para qué sirve cada cosa, qué puedes hacer con ella, de dónde sale y en qué fuente se apoya. Cuaderno con lo que vas viendo.

**No está, y queda para más adelante:** lluvia y mal tiempo, y aves.

**Terminada cuando:** sobrevives varios días empezando con las manos vacías, por más de un camino.

**Qué mirar al probarla:** ¿se entiende el inventario sin explicación?, ¿el hambre y la sed agobian o se olvidan?, ¿cazar es difícil pero posible?, ¿cuántos fps con animales y fuego?

#### 2C. Guía del principio — hecha, pendiente de tu prueba en el móvil

- Un solo aviso con lo que más falta hace: peligro, salud, frío, sed, hambre, sueño y, si nada corre prisa, el siguiente objetivo. Se entiende por icono y color, dice la distancia y sale en el minimapa y en el mapa.
- Solo señala sitios que ya has visto. Si no conoces ninguno, da una pista.
- Primer día en siete pasos, en el orden que quieras y sin parar el juego. Se salta, se apaga y se repite. Las partidas de antes no lo repiten.
- La primera noche no mata: los golpes hacen la mitad y la salud no baja de 12.
- Al despertar se ve humo. Hay un fuego recién dejado; la gente llega en la 2D.
- Un objetivo grande (el hito de la etapa 1) y otros pequeños, ordenados por capítulos: la guía propone el siguiente y puedes adelantar el que quieras.

**Terminada cuando:** alguien que no ha jugado nunca llega vivo al segundo día sin que nadie le explique nada. Comprobado solo con un jugador automático que hace lo que dice el aviso: en 40 mundos, los 40 pasan vivos la primera noche y acaban la guía. Falta lo que importa: verlo con una persona de verdad.

**Qué mirar al probarla:** ¿se entiende el aviso sin leer?, ¿molesta?, ¿hay ratos sin saber qué hacer?

#### 2C bis. Lo que pediste al probarla — hecho, pendiente de tu prueba en el móvil

- **Se ve trabajar.** Al fabricar, comer o beber desde el panel, este se recoge; la cámara enseña las manos y vuelve al acabar con el resultado. Cada cosa tiene su gesto, su sonido y su duración (de 2 a 6,5 segundos). Lo que se monta crece del suelo. Si echas a andar, se deja y no se gasta nada. Se puede fabricar varias veces seguidas.
- **El fuego quema.** Pisar la llama quita salud y te echa atrás; las brasas queman menos.
- **Pesca.** Dos peces de la zona. Con lanza, despacio y de cerca; con sedal y anzuelo de hueso, desde la orilla: esperar y tirar cuando pican. Cada tramo de río se agota y se recupera a los días.
- **Almacén.** Cesto grande (40 kg) y hoyo con tapa (90 kg). Lo guardado al lado vale para fabricar. La guía recuerda qué tienes guardado y dónde.
- **La comida se pasa.** Cruda, pronto; asada, más tarde; en el hoyo dura más del doble. Frutos secos, grano y harina no se pasan.
- **Menú.** Pestañas con icono y nombre, fabricar por grupos y la guía por capítulos con qué hacer, por qué y qué falta.

**Qué mirar al probarla:** ¿cansa esperar al fabricar?, ¿marea la vuelta de la cámara?, ¿es justa la pesca?, ¿se pasa la comida demasiado deprisa?

#### 2D. La primera gente

La idea: **el poblado no se construye, se convence.** Solo puedes tener un campamento; lo que viene después (cabañas grandes, granero, campos) pide más manos de las que tienes. El humo de la primera noche es la puerta.

1. **Encontrarlos.** El humo pasa a ser un campamento con cuatro o cinco personas, cada una con nombre, cara y algo que se le da bien (pescar, tallar, curtir, conocer plantas). Hacen su vida: salen de día, cenan juntos al fuego y se mudan con la estación.
2. **Caerles bien.** No hay barra que rellenar a base de regalos. Se fijan en lo que haces: llegar de noche con la lanza en la mano asusta; dejar comida cerca del fuego y apartarse, no. Cada persona recuerda y dice por qué está como está («Trajiste pescado cuando no había»). Todo con el botón de usar.
3. **Cambiar y aprender.** Tienen algo que te falta y les falta algo que tú tienes. De quien te aprecia se aprende: te enseña su oficio haciéndolo a tu lado, no con un menú.
4. **Que alguien se venga.** Cuando confía y tu campamento le ofrece algo: sitio para dormir, fuego y comida para dos. Eso da sentido al almacén. Si falta comida varios días, se marcha y lo cuenta.
5. **Repartir trabajo.** Le das una tarea sencilla (leña, agua, pescado, vigilar el fuego) y se la ve hacerla. Lo que trae va al cesto. Rinde más en lo suyo.
6. **Construir juntos.** Primera obra que uno solo no puede: una cabaña redonda para cuatro. Se marca en el suelo, se traen los materiales y cada uno pone su parte, a la vista.

Con eso la civilización avanza por escalones que se entienden: **campamento** (tú) → **familia** (3-4) → **banda** (hasta unas 25, etapa 1) → **aldea** (etapa 2, con cultivo y casas fijas). Cada escalón pide gente, comida guardada y algo aprendido, y trae un problema nuevo: más bocas, turnos, desacuerdos.

Reglas para que no sea un estorbo: nadie necesita que lo cuides a cada rato, nadie se pierde ni muere por un fallo del juego, y como mucho una petición a la vez.

**Se entrega en dos partes:** primero 1, 2 y 3 (conocerlos); después 4, 5 y 6 (vivir con ellos).

**Sin decidir:** tamaño exacto de las bandas y cuánto se movían, con fuente, antes de programarlo. Los nombres serán inventados: no se conserva ninguna lengua de entonces.

**Terminada cuando:** puedes caerles bien o mal y se nota al volver; y alguien vive contigo, trabaja y se nota si falta.

#### 2E. Territorios y más tribus

De cuatro a seis grupos, uno por paisaje, cada uno con algo que le sobra y algo que le falta. El territorio se nota primero en el mundo (humo, sendas, marcas) y luego en el mapa. Pasar no molesta; cazar, talar o acampar sin permiso, sí. Tu campamento crea el tuyo.

**Terminada cuando:** cada zona se siente distinta y hay al menos dos maneras de conseguir algo que solo tiene otra tribu.

#### 2F. Quién decide

Papeles dentro de tu grupo según lo que sabe hacer cada uno, y relaciones entre tribus: de desconocidos a aliados o enfrentados. El conflicto siempre cuesta y siempre hay salida sin pelear. En la etapa 1 no hay jefes fijos: jefes, almacenes comunes y herencia llegan con sus etapas (fases 5 a 8).

**Terminada cuando:** organizas un trabajo entre dos tribus y una mala decisión trae consecuencias.

### Fase 3. Experimentar

Unos 25 materiales, motor de propiedades, cuaderno y árbol de conocimientos.

- Antes de empezar: cerrar las propiedades de materiales marcadas como pendientes en `REALISMO.md`.
- **Terminada cuando:** una mezcla que nadie ha escrito a mano da un resultado lógico y una observación útil.

### Fase 4. Mundo vivo

Cadena alimentaria completa, estaciones, semillas y domesticación.

- En los Zagros y el sureste de Anatolia, legumbres y frutos secos pesaban más que el trigo (ver `REALISMO.md`): que el juego lo refleje.

- **Terminada cuando:** las poblaciones se mantienen solas durante años de juego y cazar de más se nota.

### Fase 5. Grupo

Enseñanza a fondo, construcción y relevo generacional. La gente, las tribus y los papeles sencillos ya están desde la 2D, 2E y 2F: aquí no se repiten, se les añade aprender, envejecer y heredar lo enseñado.

- **Terminada cuando:** al morir sigues con otra persona que sabe lo que se le enseñó, y nada más.

### Fase 6. Hornos y metales

Cerámica, cal, cobre y comercio con otros grupos.

- **Terminada cuando:** se llega al cobre desde el mineral por temperatura y atmósfera del horno, sin receta.

### Fase 7. Agua, oficios y ciudades (propuesta)

Riego, oficios, barco, tiro animal, rueda, almacenes y escritura: etapas 5 y 7.

- **Terminada cuando:** una población grande come todo el año gracias a canales, transporte y registros.

### Fase 8. Bronce y rutas (propuesta)

Estaño traído de lejos, aleaciones y moldes de dos piezas: etapa 8.

- **Terminada cuando:** se corta la ruta del estaño y se nota en las herramientas.

### Lo que pide la visión completa y aún no está

Revisado contra el código. Lo marcado con (*) tocaba en la fase 2 según ese documento y se ha quedado atrás.

| Parte | Falta | Dónde entra |
|---|---|---|
| Inventario | (*) Arrastrar y soltar, filtros, reparar y desmontar; leña que se moja, filo que se reaviva | Fase 3 |
| Plantas | (*) Escaña, lenteja, lino, castañuela, sauce y una tóxica verificada. La artemisa está, pero solo de adorno | Fase 3 |
| Clima | Lluvia, viento y mal tiempo. Las estaciones solo cambian la temperatura: ni brotes, ni frutos de temporada, ni escasez en invierno | Fase 4 |
| Experimentar | Acciones sueltas (calentar, mojar, secar, fermentar…), temperatura real del fuego y resultados sin receta. Hoy se fabrica con una lista de técnicas en la que solo cuentan algunas propiedades | Fase 3 |
| Conocimiento | Descubierta, dominada y extendida; dos relojes; plantas sin nombre hasta conocerlas; aviso de no usar el juego con plantas reales | Fase 3 |
| Caza y pesca | Arco, trampas, redes; olfato y viento, rastros, crías y memoria | Fases 3 y 4 |
| Animales | Aves (el buitre va en la primera tanda), asno salvaje, ciervo, gamo, leopardo, león, oso, hiena, más peces, pequeños y perro | Fase 4 |
| Ecosistema | Población real con edades, hambre y cría. Hoy los animales solo existen cerca de ti y cazar de más se recupera en días. Prueba de 50 años | Fase 4 |
| Paisaje | Crecer, competir, incendios, erosión, tocones. Un árbol vuelve entero en 14-36 días de juego | Fase 4 |
| Tiempo | Pasar el rato en tareas largas y que se pare si ocurre algo. Hoy solo se salta la noche | Fase 3 |
| Agua y salud | Agua en mal estado, remedios, intoxicarse | Fase 3 |
| Vida | Envejecer, morir y seguir con otra persona. Hoy, si caes, despiertas | Fase 5 |

Al revés, esa visión no habla de la guía, las tribus, los territorios ni la jerarquía, y pide un solo botón de acción (hay dos, a petición tuya). Tampoco dice qué pasa si mueres sin nadie en el grupo: por ahora despiertas débil y con tus cosas.

### Asignado por mí, cámbialo si quieres

El clima, el mapa y el dormir salen en la visión, pero no en ninguna fase concreta. Los he puesto en la 2.

### Las edades

El progreso va por edades y todas se suman en el mismo mundo: **piedra** (ahora), **barro** (fuego, arcilla, adobe, cultivos) y **metal** (hornos, cobre, comercio). Están en `epoca.json` y se ven en la hoja de fabricar. Cada una reúne varias etapas: piedra, la 1; barro, de la 2 a la 5; metal, de la 6 a la 8. Cuando se programe la progresión, la interfaz pasará a mostrar etapas. No se cambia de edad por fecha ni por puntos, sino al dominar lo que hace falta.
