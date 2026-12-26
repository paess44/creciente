# Plan por fases

Se desarrolla una fase, se prueba en el móvil y solo entonces se empieza la siguiente.

## Fases y etapas no son lo mismo

- **Fase:** orden en que se programa. Es este documento.
- **Etapa:** avance dentro del juego, del 10.000 al 2.000 a. C. Son ocho y están en `CRONOLOGIA.md`, que manda en fechas y progresión.

| Etapa del juego | Se programa en | Qué falta para jugarla entera |
|---|---|---|
| 1. Últimos cazadores-recolectores | Fases 2 y 3 | Arco, trampas, pesca, siega y cal; perro (fase 4); el hito del año entero, con gente (2D) y estaciones (fase 4) |
| 2. Primeras aldeas y cultivo | Fases 4 y 5 | Siembra y estaciones en la 4; granero y obra en grupo en la 5 |
| 3. Domesticación | Fases 4 y 5 | Rasgos heredables en la 4; paso de generaciones en la 5 |
| 4. Cerámica y leche | Fase 6 | Hornos, vasijas y conservación |
| 5. Riego y oficios | Fase 7 (nueva) | Agua que corre, oficios con gente, barco |
| 6. Cobre | Fase 6 | Carbón, aire forzado, reducir y fundir por separado |
| 7. Rueda, arado y ciudades | Fase 7 (nueva) | Transporte, almacenes y cuentas |
| 8. Bronce | Fase 8 (nueva) | Rutas largas y aleaciones |

Reglas comunes a todas las etapas y dónde entran:

- **Tres niveles por técnica** (descubierta, dominada, extendida): los dos primeros en la fase 3; el tercero necesita gente, fase 5.
- **Hitos con varias condiciones y dos relojes** (año de la partida y época real): fase 3.
- **Salto de generación** opcional, eligiendo qué se enseña: fase 5.
- **Cada avance trae un coste** (bosque, plagas, enfermedades): desde la fase 4.
- **Ritmo:** 10-20 horas por etapa, configurable. No está probado: se ajusta jugando.

## Fase 1. Moverse por el mundo — hecha y probada por ti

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

## Fase 2. Hacer cosas y sobrevivir

A petición tuya va en tres entregas, y los animales y la gente se adelantan desde las fases 4 y 5.

### 2A. Que el muñeco haga cosas — hecha, pendiente de tu prueba en el móvil

- Personaje de dibujos animados: cabezón, barrigón, con barba y gestos exagerados.
- Controles en abanico alrededor del pulgar: golpear, usar, saltar y agacharse; correr va en el joystick. Además, barra rápida de 5 huecos y mochila.
- Recoger con la mano, picar roca y talar. Lo cogido desaparece y vuelve a crecer a los días.
- Fabricar por piezas: lascas, cordel, cuchillo, hacha, lanza y cesta. El material de la cabeza y el del mango cambian cuánto corta y cuánto dura.
- Mapa que se dibuja al explorar, con marcas propias y minimapa.
- Límite de carga por peso y volumen; una cesta lo amplía.

**Qué mirar al probarla:** ¿llegas a todo sin recolocar la mano?, ¿aciertan Golpear y Usar con lo que querías hacer?, ¿se entiende cómo fabricar sin que nadie lo explique?, ¿cuántos fps marca el panel?

### 2B. Que el mundo responda — hecha, pendiente de tu prueba en el móvil

- Ocho animales de la época y la zona: gacela, oveja y cabra salvajes, jabalí, uro, liebre, zorro y lobo. Cada uno ve, oye y reacciona a su manera.
- Caza agachado o con lanza, cuerpo a cuerpo o lanzándola. Despiece en carne, piel, hueso y cuerno.
- Hambre, sed, frío y heridas. Fuego que gasta leña, da calor y aleja a los lobos. Cama y choza para dormir.
- 22 cosas que fabricar, entre ellas zurrón, odre, capa y torta de pan.
- Inventario por grupos: para qué sirve cada cosa, qué puedes hacer con ella, de dónde sale y en qué fuente se apoya. Cuaderno con lo que vas viendo.

**No está, y queda para más adelante:** lluvia y mal tiempo, comida que se estropea, pesca y aves.

**Terminada cuando:** sobrevives varios días empezando con las manos vacías, por más de un camino.

**Qué mirar al probarla:** ¿se entiende el inventario sin explicación?, ¿el hambre y la sed agobian o se olvidan?, ¿cazar es difícil pero posible?, ¿cuántos fps con animales y fuego?

### 2C. Guía del principio — hecha, pendiente de tu prueba en el móvil

- Un solo aviso con lo que más falta hace: peligro, salud, frío, sed, hambre, sueño y, si nada corre prisa, el siguiente objetivo. Se entiende por icono y color, dice la distancia y sale en el minimapa y en el mapa.
- Solo señala sitios que ya has visto. Si no conoces ninguno, da una pista.
- Primer día en siete pasos, en el orden que quieras y sin parar el juego. Se salta, se apaga y se repite. Las partidas de antes no lo repiten.
- La primera noche no mata: los golpes hacen la mitad y la salud no baja de 12.
- Al despertar se ve humo. Hay un fuego recién dejado; la gente llega en la 2D.
- Un objetivo grande (el hito de la etapa 1) y hasta tres pequeños que eliges tú.

**Terminada cuando:** alguien que no ha jugado nunca llega vivo al segundo día sin que nadie le explique nada. Comprobado solo con un jugador automático que hace lo que dice el aviso: en 40 mundos, 40 pasan vivos la primera noche y 39 acaban la guía. Falta lo que importa: verlo con una persona de verdad.

**Qué mirar al probarla:** ¿se entiende el aviso sin leer?, ¿molesta?, ¿hay ratos sin saber qué hacer?

### 2D. La primera tribu

Un grupo con nombre, símbolo, ropa y campamento propios. Se saluda por gestos, se regala, se cambia y se gana o se pierde su confianza, siempre con el motivo a la vista. Todo con el botón de usar. Alguien puede unirse, y entonces tiene una tarea sencilla en tu campamento. La figura ya admite aspectos distintos.

**Terminada cuando:** puedes caerles bien o mal y se nota al volver.

### 2E. Territorios y más tribus

De cuatro a seis grupos, uno por paisaje, cada uno con algo que le sobra y algo que le falta. El territorio se nota primero en el mundo (humo, sendas, marcas) y luego en el mapa. Pasar no molesta; cazar, talar o acampar sin permiso, sí. Tu campamento crea el tuyo.

**Terminada cuando:** cada zona se siente distinta y hay al menos dos maneras de conseguir algo que solo tiene otra tribu.

### 2F. Quién decide

Papeles dentro de tu grupo según lo que sabe hacer cada uno, y relaciones entre tribus: de desconocidos a aliados o enfrentados. El conflicto siempre cuesta y siempre hay salida sin pelear. En la etapa 1 no hay jefes fijos: jefes, almacenes comunes y herencia llegan con sus etapas (fases 5 a 8).

**Terminada cuando:** organizas un trabajo entre dos tribus y una mala decisión trae consecuencias.

## Fase 3. Experimentar

Unos 25 materiales, motor de propiedades, cuaderno y árbol de conocimientos.

- Antes de empezar: cerrar las propiedades de materiales marcadas como pendientes en `REALISMO.md`.
- **Terminada cuando:** una mezcla que nadie ha escrito a mano da un resultado lógico y una observación útil.

## Fase 4. Mundo vivo

Cadena alimentaria completa, estaciones, semillas y domesticación.

- En los Zagros y el sureste de Anatolia, legumbres y frutos secos pesaban más que el trigo (ver `REALISMO.md`): que el juego lo refleje.

- **Terminada cuando:** las poblaciones se mantienen solas durante años de juego y cazar de más se nota.

## Fase 5. Grupo

Enseñanza a fondo, construcción y relevo generacional. La gente, las tribus y los papeles sencillos ya están desde la 2D, 2E y 2F: aquí no se repiten, se les añade aprender, envejecer y heredar lo enseñado.

- **Terminada cuando:** al morir sigues con otra persona que sabe lo que se le enseñó, y nada más.

## Fase 6. Hornos y metales

Cerámica, cal, cobre y comercio con otros grupos.

- **Terminada cuando:** se llega al cobre desde el mineral por temperatura y atmósfera del horno, sin receta.

## Fase 7. Agua, oficios y ciudades (propuesta)

Riego, oficios, barco, tiro animal, rueda, almacenes y escritura: etapas 5 y 7.

- **Terminada cuando:** una población grande come todo el año gracias a canales, transporte y registros.

## Fase 8. Bronce y rutas (propuesta)

Estaño traído de lejos, aleaciones y moldes de dos piezas: etapa 8.

- **Terminada cuando:** se corta la ruta del estaño y se nota en las herramientas.

## Lo que pide la visión completa y aún no está

Revisado contra el código. Lo marcado con (*) tocaba en la fase 2 según ese documento y se ha quedado atrás.

| Parte | Falta | Dónde entra |
|---|---|---|
| Inventario | (*) Arrastrar y soltar, filtros, reparar y desmontar, depósitos; comida que se estropea, leña que se moja, filo que se reaviva | Fase 3 |
| Plantas | (*) Escaña, lenteja, lino, castañuela, sauce y una tóxica verificada. La artemisa está, pero solo de adorno | Fase 3 |
| Clima | Lluvia, viento y mal tiempo. Las estaciones solo cambian la temperatura: ni brotes, ni frutos de temporada, ni escasez en invierno | Fase 4 |
| Experimentar | Acciones sueltas (calentar, mojar, secar, fermentar…), temperatura real del fuego y resultados sin receta. Hoy se fabrica con una lista de técnicas en la que solo cuentan algunas propiedades | Fase 3 |
| Conocimiento | Descubierta, dominada y extendida; dos relojes; plantas sin nombre hasta conocerlas; aviso de no usar el juego con plantas reales | Fase 3 |
| Caza y pesca | Arco, trampas, pesca; olfato y viento, rastros, crías y memoria | Fases 3 y 4 |
| Animales | Aves (el buitre va en la primera tanda), asno salvaje, ciervo, gamo, leopardo, león, oso, hiena, peces, pequeños y perro | Fase 4 |
| Ecosistema | Población real con edades, hambre y cría. Hoy los animales solo existen cerca de ti y cazar de más se recupera en días. Prueba de 50 años | Fase 4 |
| Paisaje | Crecer, competir, incendios, erosión, tocones. Un árbol vuelve entero en 14-36 días de juego | Fase 4 |
| Tiempo | Pasar el rato en tareas largas y que se pare si ocurre algo. Hoy solo se salta la noche | Fase 3 |
| Agua y salud | Agua en mal estado, remedios, intoxicarse | Fase 3 |
| Vida | Envejecer, morir y seguir con otra persona. Hoy, si caes, despiertas | Fase 5 |

Al revés, esa visión no habla de la guía, las tribus, los territorios ni la jerarquía, y pide un solo botón de acción (hay dos, a petición tuya). Tampoco dice qué pasa si mueres sin nadie en el grupo: por ahora despiertas débil y con tus cosas.

## Asignado por mí, cámbialo si quieres

El clima, el mapa y el dormir salen en la visión, pero no en ninguna fase concreta. Los he puesto en la 2.

## Las edades

El progreso va por edades y todas se suman en el mismo mundo: **piedra** (ahora), **barro** (fuego, arcilla, adobe, cultivos) y **metal** (hornos, cobre, comercio). Están en `epoca.json` y se ven en la hoja de fabricar. Cada una reúne varias etapas: piedra, la 1; barro, de la 2 a la 5; metal, de la 6 a la 8. Cuando se programe la progresión, la interfaz pasará a mostrar etapas. No se cambia de edad por fecha ni por puntos, sino al dominar lo que hace falta.
