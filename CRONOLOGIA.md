# Cronología: las ocho etapas

> Este documento sale de `src/epocas/creciente-fertil/cronologia/`. No se edita a mano: se cambian los datos y se ejecuta `npm run cronologia`.

Las **etapas** son el avance dentro del juego. Las **fases** de `PLAN.md` son el orden en que se programa. Todas las fechas son a. C., aproximadas y del Próximo Oriente, salvo que se diga otra zona.

Hay 85 técnicas: 43 demostradas, 30 probables, 3 hipótesis con fuente y 9 pendientes de fuente. Las etapas 1 y 2 están completas; de la 3 a la 8 solo hay esquema.

## Reglas de progresión

- Nada se desbloquea por fecha ni por puntos: hacen falta material, herramienta, temperatura, conocimiento, gente y excedente.
- Cada técnica pasa por tres niveles: descubierta, dominada y extendida.
- Se cambia de etapa por cómo vive el grupo, con un hito de varias condiciones. Lo anterior sigue siendo útil.
- Hay dos relojes: el año de la partida y la época real equivalente. Adelantarse o retrasarse no se castiga.

## Árbol de dependencias

Verde: demostrado. Amarillo: probable. Violeta: hipótesis. Rojo discontinuo: pendiente de fuente.

### Etapas 1 y 2

```mermaid
flowchart LR
  subgraph etapa1["1. Últimos cazadores-recolectores"]
    talla["Talla de sílex"]:::demostrado
    retoque["Retoque a presión"]:::probable
    cordel["Cordelería"]:::demostrado
    enmangar["Herramientas enmangadas"]:::demostrado
    cuna["Partir madera con cuñas"]:::pendiente
    hueso_asta["Hueso y asta pulidos"]:::demostrado
    lanza["Lanza"]:::probable
    arco["Arco y flechas"]:::probable
    trampas["Lazos y trampas"]:::pendiente
    pesca["Pesca con anzuelo y red"]:::demostrado
    despiece["Despiece y tuétano"]:::demostrado
    fuego["Fuego por fricción"]:::probable
    asar["Asar y cocinar en brasas"]:::demostrado
    piedras_calientes["Cocer con piedras calientes"]:::pendiente
    curtir["Raspar y trabajar la piel"]:::probable
    coser["Coser pieles"]:::probable
    cesteria["Cestería"]:::probable
    abrigo["Choza y lecho"]:::demostrado
    siega["Segar cereal silvestre"]:::demostrado
    recolectar["Recolectar por estaciones"]:::demostrado
    moler["Moler en piedra"]:::demostrado
    pan["Pan plano"]:::demostrado
    cal["Quemar caliza para hacer cal"]:::demostrado
    betun["Pegar con betún"]:::demostrado
    perro["Convivir con perros"]:::demostrado
    guardar["Secar y guardar comida"]:::hipotesis
    odres["Odres para llevar agua"]:::pendiente
    lenera["Leña seca a cubierto"]:::pendiente
  end
  subgraph etapa2["2. Primeras aldeas y cultivo"]
    siembra["Sembrar cereal silvestre"]:::probable
    semilla["Guardar semilla"]:::probable
    legumbres["Sembrar legumbres"]:::probable
    barro["Muros de barro"]:::probable
    casa_redonda["Casa redonda semienterrada"]:::demostrado
    granero["Granero de suelo elevado"]:::demostrado
    ratones["Mantener a raya a los ratones"]:::probable
    cantera["Sacar grandes bloques"]:::demostrado
    arrastre["Mover bloques con cuerdas y trineo"]:::hipotesis
    izar["Levantar pilares"]:::hipotesis
    relieve["Tallar relieves en piedra"]:::demostrado
    obra_comun["Edificio comunal"]:::demostrado
    banquete["Moler y cocinar para muchos"]:::demostrado
    hacha_tala["Hachas para talar y desbastar"]:::demostrado
    puntas_muesca["Puntas de flecha con muescas"]:::probable
    cuentas["Cuentas de piedra verde"]:::demostrado
    trueque["Cambiar cosas con otros grupos"]:::demostrado
  end
  talla --> retoque
  hueso_asta --> retoque
  talla --> enmangar
  cordel --> enmangar
  talla --> cuna
  enmangar --> cuna
  talla --> hueso_asta
  despiece --> hueso_asta
  enmangar --> lanza
  retoque --> arco
  cordel --> arco
  cuna --> arco
  cordel --> trampas
  cordel --> pesca
  hueso_asta --> pesca
  talla --> despiece
  lanza --> despiece
  fuego --> asar
  fuego --> piedras_calientes
  coser --> piedras_calientes
  despiece --> curtir
  curtir --> coser
  hueso_asta --> coser
  cordel --> cesteria
  hueso_asta --> cesteria
  cordel --> abrigo
  enmangar --> siega
  retoque --> siega
  siega --> moler
  moler --> pan
  fuego --> pan
  fuego --> cal
  fuego --> betun
  enmangar --> betun
  despiece --> perro
  recolectar --> guardar
  cesteria --> guardar
  asar --> guardar
  curtir --> odres
  coser --> odres
  fuego --> lenera
  abrigo --> lenera
  siega --> siembra
  guardar --> siembra
  siembra --> semilla
  recolectar --> legumbres
  semilla --> legumbres
  abrigo --> barro
  barro --> casa_redonda
  cuna --> casa_redonda
  barro --> granero
  cuna --> granero
  guardar --> granero
  granero --> ratones
  perro --> ratones
  talla --> cantera
  cuna --> cantera
  cantera --> arrastre
  cordel --> arrastre
  cuna --> arrastre
  arrastre --> izar
  cantera --> relieve
  izar --> obra_comun
  casa_redonda --> obra_comun
  banquete --> obra_comun
  moler --> banquete
  asar --> banquete
  pan --> banquete
  enmangar --> hacha_tala
  cuna --> hacha_tala
  arco --> puntas_muesca
  retoque --> puntas_muesca
  talla --> cuentas
  cordel --> cuentas
  cuentas --> trueque
  cesteria --> trueque
  classDef demostrado fill:#dbe8c4,stroke:#5f7a2c,color:#20180f
  classDef probable fill:#f6e3b4,stroke:#a0762c,color:#20180f
  classDef hipotesis fill:#e4dcea,stroke:#7a6a86,color:#20180f
  classDef pendiente fill:#f3cfc4,stroke:#b04a30,color:#20180f,stroke-dasharray:5 3
  classDef antes fill:#ffffff,stroke:#888888,color:#444444,stroke-dasharray:3 3
```

### Etapas 3 a 5

```mermaid
flowchart LR
  subgraph antes["De etapas anteriores"]
    semilla["Guardar semilla"]:::antes
    hacha_tala["Hachas para talar y desbastar"]:::antes
    perro["Convivir con perros"]:::antes
    casa_redonda["Casa redonda semienterrada"]:::antes
    guardar["Secar y guardar comida"]:::antes
    fuego["Fuego por fricción"]:::antes
    trueque["Cambiar cosas con otros grupos"]:::antes
    cal["Quemar caliza para hacer cal"]:::antes
    barro["Muros de barro"]:::antes
    hueso_asta["Hueso y asta pulidos"]:::antes
    cordel["Cordelería"]:::antes
    cesteria["Cestería"]:::antes
    moler["Moler en piedra"]:::antes
    cuna["Partir madera con cuñas"]:::antes
    granero["Granero de suelo elevado"]:::antes
    relieve["Tallar relieves en piedra"]:::antes
    arrastre["Mover bloques con cuerdas y trineo"]:::antes
    betun["Pegar con betún"]:::antes
  end
  subgraph etapa3["3. Domesticación"]
    trigo_domestico["Trigo y cebada domésticos"]:::demostrado
    ovejas["Rebaño de ovejas"]:::demostrado
    cabras["Rebaño de cabras"]:::demostrado
    vacas["Primeros cambios en el vacuno"]:::probable
    cerdos["Cerdo"]:::probable
    cobre_martillado["Cobre nativo martillado y recocido"]:::demostrado
    cal_masiva["Suelos y paredes de cal"]:::demostrado
    casa_rectangular["Casas rectangulares"]:::demostrado
    pozo["Pozo de agua"]:::demostrado
    hilar["Hilar fibras y tejer sin telar"]:::probable
  end
  subgraph etapa4["4. Cerámica y leche"]
    ceramica["Vasijas de barro cocido"]:::demostrado
    coccion["Cocer en hoguera abierta"]:::demostrado
    guiso["Guisos"]:::demostrado
    leche["Leche"]:::demostrado
    cuajar["Derivados de la leche"]:::probable
    balsa_lluvia["Balsa para la lluvia"]:::probable
    sellos["Sellos y precintos de barro"]:::demostrado
    telar["Tela tejida"]:::demostrado
  end
  subgraph etapa5["5. Riego y oficios"]
    zanja["Zanja que trae agua"]:::probable
    riego["Canales de riego"]:::probable
    horno["Horno de dos cámaras"]:::probable
    vela["Barco de juncos con vela"]:::probable
    oficios["Oficios"]:::pendiente
  end
  semilla --> trigo_domestico
  hacha_tala --> trigo_domestico
  perro --> ovejas
  semilla --> ovejas
  perro --> cabras
  semilla --> cabras
  ovejas --> vacas
  casa_redonda --> vacas
  guardar --> cerdos
  casa_redonda --> cerdos
  fuego --> cobre_martillado
  trueque --> cobre_martillado
  cal --> cal_masiva
  casa_redonda --> cal_masiva
  barro --> casa_rectangular
  hacha_tala --> casa_rectangular
  hueso_asta --> pozo
  cordel --> hilar
  cesteria --> hilar
  barro --> ceramica
  cesteria --> ceramica
  ceramica --> coccion
  fuego --> coccion
  coccion --> guiso
  moler --> guiso
  vacas --> leche
  coccion --> leche
  leche --> cuajar
  cuna --> balsa_lluvia
  ceramica --> sellos
  granero --> sellos
  relieve --> sellos
  hilar --> telar
  hueso_asta --> zanja
  trigo_domestico --> riego
  arrastre --> riego
  zanja --> riego
  coccion --> horno
  barro --> horno
  cesteria --> vela
  telar --> vela
  betun --> vela
  riego --> oficios
  horno --> oficios
  classDef demostrado fill:#dbe8c4,stroke:#5f7a2c,color:#20180f
  classDef probable fill:#f6e3b4,stroke:#a0762c,color:#20180f
  classDef hipotesis fill:#e4dcea,stroke:#7a6a86,color:#20180f
  classDef pendiente fill:#f3cfc4,stroke:#b04a30,color:#20180f,stroke-dasharray:5 3
  classDef antes fill:#ffffff,stroke:#888888,color:#444444,stroke-dasharray:3 3
```

### Etapas 6 a 8

```mermaid
flowchart LR
  subgraph antes["De etapas anteriores"]
    ceramica["Vasijas de barro cocido"]:::antes
    oficios["Oficios"]:::antes
    horno["Horno de dos cámaras"]:::antes
    curtir["Raspar y trabajar la piel"]:::antes
    cobre_martillado["Cobre nativo martillado y recocido"]:::antes
    vacas["Primeros cambios en el vacuno"]:::antes
    arrastre["Mover bloques con cuerdas y trineo"]:::antes
    trigo_domestico["Trigo y cebada domésticos"]:::antes
    cabras["Rebaño de cabras"]:::antes
    trueque["Cambiar cosas con otros grupos"]:::antes
    ovejas["Rebaño de ovejas"]:::antes
    telar["Tela tejida"]:::antes
    sellos["Sellos y precintos de barro"]:::antes
    vela["Barco de juncos con vela"]:::antes
  end
  subgraph etapa6["6. Cobre"]
    torno_lento["Torno lento"]:::demostrado
    carbon["Carbón vegetal"]:::pendiente
    aire_forzado["Aire forzado: soplete o fuelle"]:::probable
    reducir_cobre["Reducir mineral de cobre"]:::demostrado
    fundir_cobre["Fundir y colar cobre"]:::probable
    molde_abierto["Moldes abiertos"]:::probable
    cera_perdida["Cera perdida y cobre con arsénico"]:::demostrado
    tiro_animal["Vacas para tirar"]:::probable
  end
  subgraph etapa7["7. Rueda, arado y ciudades"]
    arado["Arado ligero"]:::pendiente
    rueda["Rueda y carro"]:::demostrado
    burro["Burro de carga"]:::probable
    lana["Tejidos de lana"]:::probable
    escritura["Escritura"]:::demostrado
  end
  subgraph etapa8["8. Bronce"]
    bronce["Bronce de estaño"]:::demostrado
    ruta_estano["Ruta del estaño"]:::probable
    molde_doble["Moldes de dos piezas"]:::probable
    navegar_lejos["Navegación de larga distancia"]:::pendiente
  end
  ceramica --> torno_lento
  oficios --> torno_lento
  horno --> carbon
  carbon --> aire_forzado
  curtir --> aire_forzado
  aire_forzado --> reducir_cobre
  cobre_martillado --> reducir_cobre
  reducir_cobre --> fundir_cobre
  fundir_cobre --> molde_abierto
  fundir_cobre --> cera_perdida
  vacas --> tiro_animal
  arrastre --> tiro_animal
  tiro_animal --> arado
  trigo_domestico --> arado
  tiro_animal --> rueda
  fundir_cobre --> rueda
  cabras --> burro
  trueque --> burro
  ovejas --> lana
  telar --> lana
  sellos --> escritura
  oficios --> escritura
  fundir_cobre --> bronce
  ruta_estano --> bronce
  burro --> ruta_estano
  trueque --> ruta_estano
  escritura --> ruta_estano
  bronce --> molde_doble
  molde_abierto --> molde_doble
  vela --> navegar_lejos
  ruta_estano --> navegar_lejos
  classDef demostrado fill:#dbe8c4,stroke:#5f7a2c,color:#20180f
  classDef probable fill:#f6e3b4,stroke:#a0762c,color:#20180f
  classDef hipotesis fill:#e4dcea,stroke:#7a6a86,color:#20180f
  classDef pendiente fill:#f3cfc4,stroke:#b04a30,color:#20180f,stroke-dasharray:5 3
  classDef antes fill:#ffffff,stroke:#888888,color:#444444,stroke-dasharray:3 3
```

## 1. Últimos cazadores-recolectores (10.000-9.600 a. C.)

Grupos pequeños que se mueven entre pocos sitios, y algún campamento al que siempre se vuelve.

- **Mecánica:** percusión, presión, cuña, palanca, fricción, abrasión, energía elástica del arco.
- **Problemas:** hambre de final de invierno, frío de noche, depredadores, manadas que se marchan, ratones en el campamento.
  - Los ratones ya vivían en los campamentos estables hace 15.000 años. `weissbrod-2017`
- **Convivencia:**
  - Mucha gente en grupos pequeños y algunos poblados grandes. El tamaño exacto, sin fuente firme: pendiente.
  - Aparecen zonas ligadas a cada grupo, separadas por tierra que no era de nadie; se propone una amplia alrededor del mar de Galilea. `elwad-basalto-2021`
  - Que no hubiera jefes fijos es probable, pero se discute. `belfer-cohen-1991`
- **Hito:** Pasar un año entero con un campamento estable y comida guardada para el invierno.
  - El mismo campamento habitado durante las cuatro estaciones
  - Comida guardada para una estación sin cosecha
  - Abrigo y fuego sin fallar en invierno
  - Al menos cinco personas que comen de lo que se guarda

| Técnica | Fecha a. C. | Región | Certeza | Fuentes | Facilita |
|---|---|---|---|---|---|
| Talla de sílex | antes de 10.000 | Próximo Oriente | Demostrado | `ohalo-hoces`, `obsidiana-chia-sabz` | Retoque a presión, Herramientas enmangadas, Partir madera con cuñas, Hueso y asta pulidos, Despiece y tuétano, Sacar grandes bloques, Cuentas de piedra verde |
| Retoque a presión | antes de 10.000 | Levante | Probable | `yaroshevich-2010`, `groman-2020` | Arco y flechas, Segar cereal silvestre, Puntas de flecha con muescas |
| Cordelería | antes de 10.000 | Valle del Jordán | Demostrado | `nadel-1994` | Herramientas enmangadas, Arco y flechas, Lazos y trampas, Pesca con anzuelo y red, Cestería, Choza y lecho, Mover bloques con cuerdas y trineo, Cuentas de piedra verde, Hilar fibras y tejer sin telar |
| Herramientas enmangadas | antes de 10.000 | Próximo Oriente | Demostrado | `ohalo-hoces`, `boeda-1996`, `yerkes-2012` | Partir madera con cuñas, Lanza, Segar cereal silvestre, Pegar con betún, Hachas para talar y desbastar |
| Partir madera con cuñas | antes de 10.000 | Próximo Oriente | Hipótesis, **pendiente** | ninguna | Arco y flechas, Casa redonda semienterrada, Granero de suelo elevado, Sacar grandes bloques, Mover bloques con cuerdas y trineo, Hachas para talar y desbastar, Balsa para la lluvia |
| Hueso y asta pulidos | antes de 10.000 | Levante | Demostrado | `belfer-cohen-1991` | Retoque a presión, Pesca con anzuelo y red, Coser pieles, Cestería, Pozo de agua, Zanja que trae agua |
| Lanza | antes de 10.000 | Levante | Probable | `yaroshevich-2010` | Despiece y tuétano |
| Arco y flechas | antes de 10.000 | Levante | Probable | `yaroshevich-2010`, `groman-2020` | Puntas de flecha con muescas |
| Lazos y trampas | antes de 10.000 | Próximo Oriente | Hipótesis, **pendiente** | ninguna | (nada todavía) |
| Pesca con anzuelo y red | antes de 10.000 | Valle del Jordán | Demostrado | `pedergnana-2021`, `nadel-1994`, `zohar-2018` | (nada todavía) |
| Despiece y tuétano | antes de 10.000 | Hilazon Tachtit | Demostrado | `munro-grosman-2010` | Hueso y asta pulidos, Raspar y trabajar la piel, Convivir con perros |
| Fuego por fricción | antes de 10.000 | Próximo Oriente | Probable | `goren-inbar-2012`, `piperno-2004` | Asar y cocinar en brasas, Cocer con piedras calientes, Pan plano, Quemar caliza para hacer cal, Pegar con betún, Leña seca a cubierto, Cobre nativo martillado y recocido, Cocer en hoguera abierta |
| Asar y cocinar en brasas | antes de 10.000 | Próximo Oriente | Demostrado | `kabukcu-2022`, `piperno-2004` | Secar y guardar comida, Moler y cocinar para muchos |
| Cocer con piedras calientes | antes de 10.000 | Próximo Oriente | Hipótesis, **pendiente** | ninguna | (nada todavía) |
| Raspar y trabajar la piel | antes de 10.000 | Levante | Probable | `belfer-cohen-1991` | Coser pieles, Odres para llevar agua, Aire forzado: soplete o fuelle |
| Coser pieles | antes de 10.000 | Eurasia y Levante | Probable | `gilligan-2024`, `belfer-cohen-1991` | Cocer con piedras calientes, Odres para llevar agua |
| Cestería | antes de 10.000 | Levante | Probable | `belfer-cohen-1991`, `solazzo-2016` | Secar y guardar comida, Cambiar cosas con otros grupos, Hilar fibras y tejer sin telar, Vasijas de barro cocido, Barco de juncos con vela |
| Choza y lecho | antes de 10.000 | Valle del Jordán | Demostrado | `nadel-2004` | Leña seca a cubierto, Muros de barro |
| Segar cereal silvestre | antes de 10.000 | Levante | Demostrado | `ohalo-hoces`, `belfer-cohen-1991` | Moler en piedra, Sembrar cereal silvestre |
| Recolectar por estaciones | antes de 10.000 | Próximo Oriente | Demostrado | `kabukcu-2022`, `chogha-golan-2015` | Secar y guardar comida, Sembrar legumbres |
| Moler en piedra | antes de 10.000 | Levante | Demostrado | `piperno-2004`, `elwad-basalto-2021`, `shubayqa-molienda` | Pan plano, Moler y cocinar para muchos, Guisos |
| Pan plano | antes de 10.000 | Noreste de Jordania | Demostrado | `arranz-otaegui-2018` | Moler y cocinar para muchos |
| Quemar caliza para hacer cal | antes de 10.000 | Nahal Ein Gev II y Hayonim | Demostrado | `friesem-2019`, `mignardi-2021` | Suelos y paredes de cal |
| Pegar con betún | antes de 10.000 | Siria | Demostrado | `boeda-1996` | Barco de juncos con vela |
| Convivir con perros | antes de 10.000 | Ain Mallaha | Demostrado | `davis-valla-1978` | Mantener a raya a los ratones, Rebaño de ovejas, Rebaño de cabras |
| Secar y guardar comida | antes de 10.000 | Levante | Hipótesis | `kuijt-finlayson-2009`, `weissbrod-2017` | Sembrar cereal silvestre, Granero de suelo elevado, Cerdo |
| Odres para llevar agua | antes de 10.000 | Próximo Oriente | Hipótesis, **pendiente** | ninguna | (nada todavía) |
| Leña seca a cubierto | antes de 10.000 | Próximo Oriente | Hipótesis, **pendiente** | ninguna | (nada todavía) |

Notas:

- **Retoque a presión.** La presión en sí es una deducción a partir del acabado de los microlitos.
- **Lanza.** Hay puntas y experimentos; no se conserva ninguna lanza de madera de la zona.
- **Arco y flechas.** Prueba indirecta: microlitos usados como puntas y piedras que podrían enderezar astiles. No se conserva ningún arco de la zona.
- **Lazos y trampas.** Aumentan liebres y aves en los yacimientos, pero eso no dice cómo se cazaban.
- **Pesca con anzuelo y red.** No estaba en tu documento: lo añado porque está bien probado.
- **Fuego por fricción.** El taladro de madera en esta época es una deducción.
- **Cocer con piedras calientes.** En Ohalo II hay piedras agrietadas por el fuego, pero no se sabe si cocían con ellas.
- **Raspar y trabajar la piel.** El desgaste de los útiles de hueso indica trabajo de piel; el curtido en sí no deja huella.
- **Coser pieles.** No he encontrado agujas con ojo en el Levante de esta época. Punzones, sí.
- **Quemar caliza para hacer cal.** Tu documento decía «a pequeña escala». La propia F3 habla de producción a gran escala al final del Natufiense, para cubrir tumbas.
- **Secar y guardar comida.** La prueba directa de almacenes antes de las aldeas es escasa y discutida. Secar y ahumar carne no me consta con fuente.
- **Odres para llevar agua.** La piel no se conserva. En el sur de África sí hay cáscaras de huevo de avestruz usadas como cantimploras hace unos 60.000 años.
- **Leña seca a cubierto.** Que la leña seca rinde más es física. No he encontrado un cobertizo de leña de entonces.

<details><summary>Fichas completas</summary>

#### Talla de sílex

- **Requisitos:** sílex, basalto y piedra dura.
- **Acciones:** golpear.
- **Principio:** Fractura concoidea: el golpe se propaga por una piedra vítrea y suelta una lámina con filo.
- **Resultado:** mal, trozos romos y gruesos; bien, lascas con filo de un palmo de uso; muy bien, láminas largas, rectas y casi iguales.
- **Fallos:** La piedra tiene grano y se desmenuza. El golpe cae lejos del borde y no salta nada.
- **Pistas:** «Unas piedras suenan a cristal y otras a tierra.» «Cerca del borde, el golpe corre mejor.»
- **Coste:** El sílex bueno de la zona se va acabando.
- **Ya se juega:** `tallar-lascas`

#### Retoque a presión

- **Requisitos:** saber talla de sílex, hueso y asta pulidos; lasca, punta hueso.
- **Acciones:** apretar.
- **Principio:** Presión: una punta de hueso o asta arranca esquirlas pequeñas donde se quiere, sin el riesgo del golpe.
- **Resultado:** mal, borde mellado; bien, borde regular; muy bien, pieza pequeña, simétrica y lista para enmangar.
- **Fallos:** Se aprieta demasiado y la lámina se parte.
- **Pistas:** «El hueso no rompe la piedra, pero la muerde.»
- **Coste:** Casi ninguno.

#### Cordelería

- **Requisitos:** plantas de fibra.
- **Acciones:** torcer, trenzar.
- **Principio:** Fricción: al torcer, las fibras se aprietan unas contra otras y no resbalan.
- **Resultado:** mal, se deshace al mojarse; bien, aguanta el peso de una carga; muy bien, larga, igual y resistente.
- **Fallos:** Las fibras están verdes y al secar se aflojan.
- **Pistas:** «Una hierba se rompe; muchas torcidas, no.»
- **Coste:** Se arranca carrizo y hierba.
- **Ya se juega:** `torcer-cordel`

#### Herramientas enmangadas

- **Requisitos:** saber talla de sílex, cordelería; lasca, madera y ramas, cuerda.
- **Acciones:** encajar, atar.
- **Principio:** Palanca: el mango alarga el brazo y la piedra golpea con más velocidad.
- **Resultado:** mal, la piedra baila; bien, firme para muchos golpes; muy bien, no se mueve ni al partir leña.
- **Fallos:** La atadura se afloja. El mango es de madera blanda y se parte.
- **Pistas:** «Tu mano sufre más que la piedra.»
- **Coste:** Ramas y árboles jóvenes.
- **Ya se juega:** `montar-cuchillo`, `montar-hacha`

#### Partir madera con cuñas

- **Requisitos:** saber talla de sílex, herramientas enmangadas; madera y ramas, hacha.
- **Acciones:** clavar cuñas, golpear.
- **Principio:** Cuña: convierte un golpe hacia abajo en un empuje hacia los lados que abre la veta.
- **Resultado:** mal, se astilla; bien, se abre por la veta; muy bien, tablas rectas.
- **Fallos:** La madera tiene nudos y la cuña se queda atrapada.
- **Pistas:** «La madera tiene un sentido en el que se deja abrir.»
- **Coste:** Se tala.

#### Hueso y asta pulidos

- **Requisitos:** saber talla de sílex, despiece y tuétano; lasca, hueso, arena.
- **Acciones:** cortar, raspar, pulir.
- **Principio:** Abrasión: el hueso se desgasta contra arena o piedra áspera hasta dejar punta.
- **Resultado:** mal, punta roma; bien, punta firme; muy bien, punta fina y lisa que no engancha.
- **Fallos:** El hueso está seco y se raja.
- **Pistas:** «El hueso no salta en lascas, pero se deja lijar.»
- **Coste:** Ninguno: aprovecha restos.
- **Ya se juega:** `punzon`, `punta-hueso`, `punta-cuerno`

#### Lanza

- **Requisitos:** saber herramientas enmangadas; lasca, madera y ramas, cuerda.
- **Acciones:** atar, clavar, lanzar.
- **Principio:** Toda la fuerza del brazo llega a una punta muy pequeña.
- **Resultado:** mal, se desvía; bien, vuela recta; muy bien, recta y equilibrada.
- **Fallos:** El astil está torcido. La punta se rompe contra el hueso.
- **Pistas:** «De cerca asusta; de lejos hace falta algo que vuele.»
- **Coste:** Permite cazar más de lo que se repone.
- **Ya se juega:** `montar-lanza`, `lanza-punta`

#### Arco y flechas

- **Requisitos:** saber retoque a presión, cordelería, partir madera con cuñas; microlito, tabla, cuerda.
- **Acciones:** tallar, tensar, disparar.
- **Principio:** Energía elástica: la madera doblada guarda el esfuerzo lento del brazo y lo suelta de golpe.
- **Resultado:** mal, se rompe al tensarlo; bien, alcanza a una gacela quieta; muy bien, fuerte y constante.
- **Fallos:** La madera está seca o tiene un nudo. La cuerda se moja y se estira.
- **Pistas:** «Una rama doblada quiere volver a su sitio.»
- **Coste:** Permite cazar más de lo que se repone.

#### Lazos y trampas

- **Requisitos:** saber cordelería; cuerda, madera y ramas.
- **Acciones:** atar, esconder, esperar.
- **Principio:** El animal pone la fuerza: al tirar, el nudo se cierra.
- **Resultado:** mal, se escapa; bien, cae algo de vez en cuando; muy bien, casi siempre hay algo.
- **Fallos:** Está fuera del paso de los animales. Un zorro llega antes que tú.
- **Pistas:** «Las liebres pasan siempre por el mismo sitio.»
- **Coste:** Vacía de liebres la zona si se ponen muchas.

#### Pesca con anzuelo y red

- **Requisitos:** saber cordelería, hueso y asta pulidos; cuerda, punta hueso, peces.
- **Acciones:** echar el sedal, echar la red, esperar.
- **Principio:** El anzuelo aprovecha el tirón del pez para clavarse; la red deja pasar el agua y no el cuerpo.
- **Resultado:** mal, pican y se sueltan; bien, un pez al rato; muy bien, una red llena.
- **Fallos:** El sedal se rompe. El anzuelo es demasiado grande.
- **Pistas:** «Donde el agua se remansa, algo se mueve.»
- **Coste:** El tramo de río se queda sin peces una temporada.
- **Ya se juega:** `tallar-anzuelo`, `montar-sedal`

#### Despiece y tuétano

- **Requisitos:** saber talla de sílex, lanza; lasca, animales grandes, basalto y piedra dura.
- **Acciones:** cortar, golpear.
- **Principio:** Un filo separa por las articulaciones, donde el tejido es más débil. El tuétano es casi todo grasa.
- **Resultado:** mal, se pierde media presa; bien, carne, piel y huesos enteros; muy bien, no se tira nada.
- **Fallos:** El filo se embota a la mitad. La piel sale con agujeros.
- **Pistas:** «Lo mejor está dentro del hueso.»
- **Coste:** Los restos atraen a lobos y zorros.
- **Ya se juega:** `sacar-tuetano`

#### Fuego por fricción

- **Requisitos:** madera y ramas, hierba seca; 400-900 °C.
- **Acciones:** girar, soplar.
- **Principio:** Fricción: el roce calienta el polvo de madera hasta que se vuelve brasa.
- **Resultado:** mal, solo humo; bien, prende al rato; muy bien, prende enseguida, hasta con viento.
- **Fallos:** La madera está húmeda. La yesca es demasiado gruesa.
- **Pistas:** «Tus manos se calientan al frotarlas. La madera también.»
- **Coste:** Gasta leña todos los días.
- **Ya se juega:** `palos-fuego`, `hoguera`

#### Asar y cocinar en brasas

- **Requisitos:** saber fuego por fricción; fuego, carne; 150-300 °C.
- **Acciones:** asar, dar la vuelta.
- **Principio:** El calor cambia las proteínas y el almidón: se digiere mejor y mata parásitos.
- **Resultado:** mal, quemada por fuera y cruda por dentro; bien, hecha; muy bien, jugosa y para varios días.
- **Fallos:** Llama en vez de brasa.
- **Pistas:** «La brasa cocina mejor que la llama.»
- **Coste:** Algo más de leña.
- **Ya se juega:** `asar-carne`, `asar-pescado`

#### Cocer con piedras calientes

- **Requisitos:** saber fuego por fricción, coser pieles; fuego, basalto y piedra dura, agua, recipiente piel.
- **Acciones:** calentar piedras, echarlas al agua.
- **Principio:** La piedra guarda calor y se lo pasa al agua: hierve sin poner el recipiente al fuego.
- **Resultado:** mal, agua templada; bien, caldo; muy bien, caldo que hierve todo el rato.
- **Fallos:** La piedra tiene agua dentro y estalla.
- **Pistas:** «La piedra del hogar sigue caliente cuando el fuego ya no está.»
- **Coste:** Leña.

#### Raspar y trabajar la piel

- **Requisitos:** saber despiece y tuétano; piel, lasca.
- **Acciones:** raspar, frotar, secar.
- **Principio:** Quitar la grasa y la carne evita que se pudra; el humo y la grasa la mantienen flexible.
- **Resultado:** mal, se pudre o queda rígida; bien, flexible; muy bien, suave y casi impermeable.
- **Fallos:** Se seca al sol demasiado rápido y se acartona.
- **Pistas:** «La piel fresca huele mal en dos días.»
- **Coste:** Mal olor que atrae moscas.
- **Ya se juega:** `raspar-piel`

#### Coser pieles

- **Requisitos:** saber raspar y trabajar la piel, hueso y asta pulidos; cuero, punzon, tendon.
- **Acciones:** agujerear, pasar el hilo.
- **Principio:** El tendón encoge al secarse y aprieta la costura.
- **Resultado:** mal, entra el aire; bien, abriga; muy bien, abriga y no deja pasar agua.
- **Fallos:** Los agujeros están muy al borde y se rasga.
- **Pistas:** «Un agujero y un hilo hacen de dos pieles una.»
- **Coste:** Ninguno nuevo.
- **Ya se juega:** `coser-zurron`, `coser-odre`, `coser-capa`

#### Cestería

- **Requisitos:** saber cordelería, hueso y asta pulidos; carrizo y juncos, cuerda, punzon.
- **Acciones:** entrelazar.
- **Principio:** Cada vara aprieta a la siguiente: el roce sujeta el conjunto sin nudos.
- **Resultado:** mal, se cae el grano; bien, lleva fruta y leña; muy bien, tan tupida que guarda harina.
- **Fallos:** El carrizo está seco y se quiebra.
- **Pistas:** «Mojado se dobla; seco se parte.»
- **Coste:** Se corta carrizo de la orilla.
- **Ya se juega:** `tejer-cesta`, `cesto-grande`

#### Choza y lecho

- **Requisitos:** saber cordelería; madera y ramas, carrizo y juncos, hierba seca.
- **Acciones:** clavar, cubrir, extender hierba.
- **Principio:** El aire quieto entre la hierba aísla del suelo frío y del viento.
- **Resultado:** mal, se cuela el viento; bien, se duerme bien; muy bien, seca y caliente en invierno.
- **Fallos:** Está en un hoyo y se encharca.
- **Pistas:** «El frío de la noche viene de abajo.»
- **Coste:** Ramas y hierba de alrededor.
- **Ya se juega:** `cama`, `choza`

#### Segar cereal silvestre

- **Requisitos:** saber herramientas enmangadas, retoque a presión; microlito, madera y ramas, cereal silvestre en pie.
- **Acciones:** segar, atar en haces.
- **Principio:** Varios filos pequeños en fila cortan muchos tallos de una pasada, y si se rompe uno se cambia solo ese.
- **Resultado:** mal, se pierde medio grano; bien, un haz en poco rato; muy bien, casi no cae grano al suelo.
- **Fallos:** Se siega tarde y la espiga silvestre ya ha soltado el grano.
- **Pistas:** «El grano maduro no espera: cae al tocarlo.»
- **Coste:** Lo que se siega no vuelve a brotar allí el año siguiente.

#### Recolectar por estaciones

- **Requisitos:** frutos secos y bayas, legumbres silvestres, cereal silvestre en pie.
- **Acciones:** coger, remojar, tostar.
- **Principio:** Muchas semillas silvestres amargan: el remojo se lleva parte de lo que sienta mal.
- **Resultado:** mal, dolor de tripa; bien, comida del día; muy bien, reserva para semanas.
- **Fallos:** Se come cruda una almendra amarga.
- **Pistas:** «Cada estación tiene su despensa.»
- **Coste:** Lo que recoges no se lo comen los animales.

#### Moler en piedra

- **Requisitos:** saber segar cereal silvestre; espigas, basalto y piedra dura.
- **Acciones:** machacar, moler.
- **Principio:** Abrasión: el grano se rompe entre dos piedras ásperas y el almidón queda libre.
- **Resultado:** mal, con cáscaras y arena; bien, harina gruesa; muy bien, harina fina.
- **Fallos:** La piedra es blanda y la harina sale con arena.
- **Pistas:** «Entero no alimenta tanto como roto.»
- **Coste:** Horas de trabajo y dientes gastados.
- **Ya se juega:** `moler-grano`

#### Pan plano

- **Requisitos:** saber moler en piedra, fuego por fricción; harina, agua, fuego; 200-300 °C.
- **Acciones:** amasar, cocer.
- **Principio:** El agua une la harina y el calor fija el almidón. Sin levadura, queda plano.
- **Resultado:** mal, quemado y crudo; bien, torta que llena; muy bien, fina, crujiente y para el viaje.
- **Fallos:** Demasiada agua: se pega a la piedra.
- **Pistas:** «La papilla que cae en la piedra caliente se vuelve otra cosa.»
- **Coste:** Mucho trabajo para poca comida.
- **Ya se juega:** `cocer-torta`

#### Quemar caliza para hacer cal

- **Requisitos:** saber fuego por fricción; caliza, madera y ramas, fuego, agua; 700-900 °C.
- **Acciones:** quemar, apagar con agua, extender.
- **Principio:** A más de 700 °C la caliza pierde gas y se vuelve cal viva; con agua hace pasta, y al aire vuelve a ser piedra.
- **Resultado:** mal, piedra a medio quemar; bien, pasta que endurece; muy bien, enlucido liso y duro.
- **Fallos:** El fuego no dura y el centro queda crudo. Quema la piel.
- **Pistas:** «Una piedra blanca del hogar se deshace al mojarse, y quema.»
- **Coste:** Muchísima leña.

#### Pegar con betún

- **Requisitos:** saber fuego por fricción, herramientas enmangadas; betún natural (en pocos sitios), fuego, arena; 80-150 °C.
- **Acciones:** calentar, mezclar con arena, pegar.
- **Principio:** Al calentarse se ablanda y moja la piedra; al enfriar, agarra. La arena evita que se agriete.
- **Resultado:** mal, se despega con el calor; bien, aguanta el trabajo; muy bien, no se mueve en años.
- **Fallos:** Sin arena, se cuartea.
- **Pistas:** «Una piedra negra que huele y se pega a los dedos.»
- **Coste:** Solo sale en unos pocos sitios.

#### Convivir con perros

- **Requisitos:** saber despiece y tuétano; lobos, carne.
- **Acciones:** dar de comer, criar, llamar.
- **Principio:** Selección: se quedan los menos miedosos, y generación tras generación son más mansos.
- **Resultado:** mal, ronda y roba; bien, avisa de noche; muy bien, caza contigo.
- **Fallos:** Un lobo adulto no se amansa.
- **Pistas:** «Algunos lobos ya no se van cuando amanece.»
- **Coste:** Hay que darle de comer.

#### Secar y guardar comida

- **Requisitos:** saber recolectar por estaciones, cestería, asar y cocinar en brasas; frutos recogidos, cesta, carne.
- **Acciones:** secar, ahumar, guardar en alto.
- **Principio:** Sin agua no crecen mohos ni bacterias.
- **Resultado:** mal, se enmohece; bien, dura unas semanas; muy bien, dura el invierno.
- **Fallos:** Se guarda húmeda. Entran ratones.
- **Pistas:** «Lo que se seca al viento tarda en pudrirse.»
- **Coste:** Atrae ratones: ya vivían con la gente hace 15.000 años.
- **Ya se juega:** `hoyo`

#### Odres para llevar agua

- **Requisitos:** saber raspar y trabajar la piel, coser pieles; agua.
- **Acciones:** coser, engrasar, colgar a la sombra.
- **Principio:** La costura engrasada no deja salir el agua, y la que rezuma enfría la de dentro.
- **Resultado:** mal, gotea; bien, llega medio lleno; muy bien, agua fresca todo el día.
- **Fallos:** La costura se abre con el peso.
- **Pistas:** «Una tripa llena de agua no se vacía sola.»
- **Coste:** Pieles que ya no abrigan a nadie, y alguien que vaya a llenarlos.

#### Leña seca a cubierto

- **Requisitos:** saber fuego por fricción, choza y lecho; madera y ramas, hierba seca.
- **Acciones:** apilar, tapar, esperar.
- **Principio:** La leña verde gasta el fuego en secarse a sí misma.
- **Resultado:** mal, sigue húmeda; bien, prende a la primera; muy bien, dura toda la noche.
- **Fallos:** Se apila sobre el suelo mojado.
- **Pistas:** «La rama del fondo de la choza arde mejor que la recién cortada.»
- **Coste:** Ocupa sitio seco, y ahí se esconden las serpientes.

</details>

## 2. Primeras aldeas y cultivo (9.600-8.800 a. C.)

Aldeas de casas redondas. Se siembra lo silvestre, se guarda grano y se levantan obras entre todos.

- **Mecánica:** palancas y cuerdas para mover bloques, rozamiento del arrastre, suelo elevado y aire bajo el grano, peso y apoyo de muros.
- **Problemas:** roedores e insectos en el grano, humedad, malas cosechas, repartir el trabajo y la comida.
- **Convivencia:**
  - Grandes comilonas para juntar gente a trabajar. Quien las organiza pudo ganar peso: es una interpretación, no un hecho cerrado. `dietrich-feasting-2017`
- **Hito:** Varias cosechas seguidas guardando semilla y una obra hecha en grupo.
  - Tres cosechas seguidas sembradas con semilla propia
  - Un granero que llega a la siguiente cosecha
  - Una obra que una persona sola no podría hacer
  - Excedente que da de comer a quien construye

| Técnica | Fecha a. C. | Región | Certeza | Fuentes | Facilita |
|---|---|---|---|---|---|
| Sembrar cereal silvestre | 9.600-8.800 | Éufrates medio y Levante | Probable | `willcox-2012`, `arranz-otaegui-2016`, `weide-2023` | Guardar semilla |
| Guardar semilla | 9.600-8.800 | Éufrates medio | Probable | `willcox-2012` | Sembrar legumbres, Trigo y cebada domésticos, Rebaño de ovejas, Rebaño de cabras |
| Sembrar legumbres | 9.600-8.800 | Sureste de Turquía y Zagros | Probable | `arranz-otaegui-2016`, `chogha-golan-2015` | (nada todavía) |
| Muros de barro | 9.600-8.800 | Levante | Probable | `balbo-2012`, `khalaily-2007` | Casa redonda semienterrada, Granero de suelo elevado, Casas rectangulares, Vasijas de barro cocido, Horno de dos cámaras |
| Casa redonda semienterrada | 10.000-8.800 | Levante | Demostrado | `balbo-2012`, `belfer-cohen-1991` | Edificio comunal, Primeros cambios en el vacuno, Cerdo, Suelos y paredes de cal |
| Granero de suelo elevado | 9.350-9.175 | Dhra, Jordania | Demostrado | `kuijt-finlayson-2009` | Mantener a raya a los ratones, Sellos y precintos de barro |
| Mantener a raya a los ratones | 9.600-8.800 | Levante | Probable | `weissbrod-2017` | (nada todavía) |
| Sacar grandes bloques | 9.600-8.800 | Göbekli Tepe | Demostrado | `dai-canteras`, `dietrich-schmidt-2010` | Mover bloques con cuerdas y trineo, Tallar relieves en piedra |
| Mover bloques con cuerdas y trineo | 9.600-8.800 | Göbekli Tepe | Hipótesis | `dai-canteras` | Levantar pilares, Canales de riego, Vacas para tirar |
| Levantar pilares | 9.600-8.800 | Göbekli Tepe | Hipótesis | `dietrich-schmidt-2010`, `dai-canteras` | Edificio comunal |
| Tallar relieves en piedra | 9.600-8.800 | Göbekli Tepe | Demostrado | `dietrich-2019` | Sellos y precintos de barro |
| Edificio comunal | 9.600-8.800 | Göbekli Tepe y Jerf el Ahmar | Demostrado | `dietrich-2019`, `dietrich-schmidt-2010` | (nada todavía) |
| Moler y cocinar para muchos | 9.600-8.000 | Göbekli Tepe | Demostrado | `dietrich-2019`, `munro-grosman-2010` | Edificio comunal |
| Hachas para talar y desbastar | 9.600-7.000 | Levante sur | Demostrado | `yerkes-2012` | Trigo y cebada domésticos, Casas rectangulares |
| Puntas de flecha con muescas | 9.700-8.650 | Levante | Probable | `khiam-funcion` | (nada todavía) |
| Cuentas de piedra verde | 11.000-7.000 | Levante | Demostrado | `bar-yosef-mayer-2008` | Cambiar cosas con otros grupos |
| Cambiar cosas con otros grupos | 10.000-7.000 | Zagros, Anatolia y Levante | Demostrado | `obsidiana-chia-sabz`, `bar-yosef-mayer-2008` | Cobre nativo martillado y recocido, Burro de carga, Ruta del estaño |

Notas:

- **Sembrar cereal silvestre.** Discutido: estudios recientes no ven prueba clara de cultivo en varios sitios del Levante sur. En el Éufrates (Jerf el Ahmar) el caso es más fuerte.
- **Guardar semilla.** Se deduce de que se siembra fuera del lugar natural del cereal.
- **Sembrar legumbres.** En esa zona pesaban más las legumbres y los frutos secos que el trigo.
- **Muros de barro.** Tu documento ponía el adobe en la etapa 3. En Jericó ya hay muros de barro y adobe en esta.
- **Mantener a raya a los ratones.** El ratón casero vive con la gente desde el Natufiense.
- **Sacar grandes bloques.** Las canteras están a menos de 500 metros, con pilares a medio sacar.
- **Mover bloques con cuerdas y trineo.** No queda ninguna huella del transporte. Trineo y maderos se proponen por comparación con pueblos actuales.
- **Levantar pilares.** Los pilares centrales miden 5,5 metros y pesan unas 8-10 toneladas. Cómo los ponían de pie no se sabe.
- **Hachas para talar y desbastar.** El uso cambia con el tiempo: de trabajar madera a talar árboles.
- **Puntas de flecha con muescas.** Son las puntas de El Khiam. Unas tienen marcas de impacto y otras sirvieron para agujerear cuero.
- **Cambiar cosas con otros grupos.** Tu documento ponía el comercio a distancia en la etapa 5. La obsidiana ya viajaba cientos de kilómetros mucho antes.

<details><summary>Fichas completas</summary>

#### Sembrar cereal silvestre

- **Requisitos:** saber segar cereal silvestre, secar y guardar comida; espigas; 3 personas; comida de sobra.
- **Acciones:** limpiar el terreno, sembrar, esperar.
- **Principio:** Una semilla enterrada y sin competencia da muchas. La planta sigue siendo silvestre.
- **Resultado:** mal, se la comen los pájaros; bien, más que lo sembrado; muy bien, cosecha para meses.
- **Fallos:** Se siembra tarde y falta agua. Se lo comen gacelas y pájaros.
- **Pistas:** «Donde se cayó grano el año pasado, hoy hay un corro verde.»
- **Coste:** Ata a un sitio y quita terreno a lo demás.

#### Guardar semilla

- **Requisitos:** saber sembrar cereal silvestre; cosecha, cesta; 3 personas; comida de sobra.
- **Acciones:** elegir, secar, apartar.
- **Principio:** El grano seco duerme; con humedad despierta o se pudre.
- **Resultado:** mal, nace la mitad; bien, nace casi toda; muy bien, nace toda y de las mejores espigas.
- **Fallos:** En un mal invierno alguien se la come.
- **Pistas:** «Si te comes todo hoy, no hay nada que sembrar.»
- **Coste:** Hambre hoy para comer mañana.

#### Sembrar legumbres

- **Requisitos:** saber recolectar por estaciones, guardar semilla; legumbres; 3 personas; comida de sobra.
- **Acciones:** sembrar, remojar.
- **Principio:** Las raíces alojan bacterias que toman nitrógeno del aire y dejan mejor la tierra.
- **Resultado:** mal, pocas vainas; bien, comida segura; muy bien, alimenta a la gente y a la tierra.
- **Fallos:** Muchas semillas silvestres tardan años en brotar.
- **Pistas:** «Donde hubo garbanzos, el trigo crece mejor.»
- **Coste:** Más tierra ocupada.

#### Muros de barro

- **Requisitos:** saber choza y lecho; arcilla y barro, agua, hierba seca; 2 personas.
- **Acciones:** pisar, moldear, secar al sol.
- **Principio:** La paja reparte la tensión y evita grietas. El barro seco aguanta peso, no lluvia.
- **Resultado:** mal, se cae con la lluvia; bien, aguanta años si se repara; muy bien, pared recta y enlucida.
- **Fallos:** Sin paja, se raja. Se levanta con el barro aún mojado.
- **Pistas:** «La huella del barro, al día siguiente, es dura.»
- **Coste:** Hoyos junto al río donde se saca el barro.

#### Casa redonda semienterrada

- **Requisitos:** saber muros de barro, partir madera con cuñas; adobe, caliza, madera y ramas; 3 personas.
- **Acciones:** cavar, apilar piedra, techar.
- **Principio:** La tierra cambia poco de temperatura: abriga en invierno y refresca en verano.
- **Resultado:** mal, gotea; bien, seca y firme; muy bien, pasa de padres a hijos.
- **Fallos:** El techo pesa más de lo que aguantan los postes.
- **Pistas:** «Bajo el suelo, el día y la noche se parecen.»
- **Coste:** Madera, piedra y mucho trabajo.

#### Granero de suelo elevado

- **Requisitos:** saber muros de barro, partir madera con cuñas, secar y guardar comida; muro barro, tabla, cosecha; 4 personas; comida de sobra.
- **Acciones:** levantar piedras con muesca, cruzar vigas, cubrir.
- **Principio:** El aire que pasa por debajo se lleva la humedad, y el hueco se lo pone difícil a los ratones.
- **Resultado:** mal, se pierde la mitad; bien, llega a la siguiente cosecha; muy bien, sobra para repartir.
- **Fallos:** Grano guardado húmedo: se calienta y fermenta. Una tabla toca el suelo y suben los ratones.
- **Pistas:** «Lo que está en el suelo se moja primero.»
- **Coste:** Hay algo que robar y que defender.

#### Mantener a raya a los ratones

- **Requisitos:** saber granero de suelo elevado, convivir con perros; grano guardado, perro.
- **Acciones:** tapar, limpiar, vigilar.
- **Principio:** Un almacén es comida fija: crece todo lo que vive de ella.
- **Resultado:** mal, agujeros por todas partes; bien, pérdidas pequeñas; muy bien, casi ninguna.
- **Fallos:** Dejar restos junto al granero.
- **Pistas:** «Donde hay grano, por la noche hay ruiditos.»
- **Coste:** Trabajo diario.

#### Sacar grandes bloques

- **Requisitos:** saber talla de sílex, partir madera con cuñas; sílex, caliza, madera y ramas; 6 personas; comida de sobra.
- **Acciones:** picar una zanja, hacer palanca.
- **Principio:** La caliza sale en capas: se libera el contorno y se despega por la junta natural.
- **Resultado:** mal, se parte en dos; bien, bloque entero; muy bien, pilar en forma de t.
- **Fallos:** Una grieta escondida lo rompe al levantarlo.
- **Pistas:** «La roca tiene capas, como la leña.»
- **Coste:** Semanas de comida para quien pica.

#### Mover bloques con cuerdas y trineo

- **Requisitos:** saber sacar grandes bloques, cordelería, partir madera con cuñas; bloque, cuerda, tabla; 20 personas; comida de sobra.
- **Acciones:** atar, hacer palanca, tirar a la vez.
- **Principio:** Rozamiento: sobre maderos lisos hace falta mucha menos fuerza que sobre la tierra.
- **Resultado:** mal, no se mueve; bien, unos metros cada tirón; muy bien, avanza sin parar.
- **Fallos:** Se rompe una cuerda. El trineo se hunde en barro.
- **Pistas:** «Lo que diez no levantan, diez lo arrastran.»
- **Coste:** Mucha gente sin buscar comida.

#### Levantar pilares

- **Requisitos:** saber mover bloques con cuerdas y trineo; bloque en obra, cuerda, tabla; 20 personas; comida de sobra.
- **Acciones:** hacer palanca, calzar, tirar.
- **Principio:** Palanca: con un brazo largo se sube poco a poco, y se calza cada palmo ganado.
- **Resultado:** mal, queda torcido; bien, firme en su base; muy bien, recto y encajado.
- **Fallos:** Se escapa un calce y cae.
- **Pistas:** «Sube un dedo, pon una piedra. Otra vez.»
- **Coste:** Peligro para quien está debajo.

#### Tallar relieves en piedra

- **Requisitos:** saber sacar grandes bloques; bloque, sílex.
- **Acciones:** marcar, rebajar, pulir.
- **Principio:** El sílex es mucho más duro que la caliza y la raya sin gastarse apenas.
- **Resultado:** mal, un garabato; bien, se reconoce al animal; muy bien, parece que se mueve.
- **Fallos:** Un golpe de más y salta el dibujo.
- **Pistas:** «Una piedra marca a otra si es más dura.»
- **Coste:** Tiempo de alguien a quien otros dan de comer.

#### Edificio comunal

- **Requisitos:** saber levantar pilares, casa redonda semienterrada, moler y cocinar para muchos; pilar, caliza, adobe; 20 personas; comida de sobra.
- **Acciones:** planear, apilar, reunirse.
- **Principio:** Un muro circular reparte el empuje y se sostiene mejor que uno recto sin esquinas trabadas.
- **Resultado:** mal, se abandona a medias; bien, se termina; muy bien, viene gente de otros valles.
- **Fallos:** Se acaba la comida antes que la obra.
- **Pistas:** «Hay cosas que solo se hacen entre todos.»
- **Coste:** Piedra, madera y meses de comida.

#### Moler y cocinar para muchos

- **Requisitos:** saber moler en piedra, asar y cocinar en brasas, pan plano; harina, carne, fuego; 8 personas; comida de sobra.
- **Acciones:** moler en grupo, asar, repartir.
- **Principio:** Cocinar junto ahorra leña y permite que unos cocinen mientras otros hacen obra.
- **Resultado:** mal, no llega para todos; bien, comen todos; muy bien, se recuerda durante años.
- **Fallos:** Se invita a más gente de la que se puede alimentar.
- **Pistas:** «Con la barriga llena, la gente se queda a ayudar.»
- **Coste:** Gasta la reserva de golpe.

#### Hachas para talar y desbastar

- **Requisitos:** saber herramientas enmangadas, partir madera con cuñas; sílex, madera y ramas, cuerda.
- **Acciones:** tallar, enmangar, talar.
- **Principio:** Un filo grueso aguanta el golpe; uno fino corta más, pero salta.
- **Resultado:** mal, salta el filo; bien, tala árboles medianos; muy bien, tala y desbasta sin afilar en días.
- **Fallos:** Se golpea de lado y se parte.
- **Pistas:** «Para techos grandes hacen falta troncos grandes.»
- **Coste:** El bosque se aleja de la aldea.

#### Puntas de flecha con muescas

- **Requisitos:** saber arco y flechas, retoque a presión; microlito, flecha.
- **Acciones:** tallar muescas, atar.
- **Principio:** La muesca impide que la punta resbale dentro de la atadura al chocar.
- **Resultado:** mal, se tuerce; bien, no se suelta; muy bien, entra y no sale.
- **Fallos:** La muesca es muy honda y parte la punta.
- **Pistas:** «La cuerda agarra mejor donde hay un hueco.»
- **Coste:** Se caza más, y hay menos.

#### Cuentas de piedra verde

- **Requisitos:** saber talla de sílex, cordelería; piedras verdes, sílex, arena, cuerda.
- **Acciones:** girar una broca, pulir, ensartar.
- **Principio:** Abrasión: girar una punta dura con arena come la piedra blanda poco a poco.
- **Resultado:** mal, se rompe al agujerearla; bien, colgante; muy bien, collar de cuentas iguales.
- **Fallos:** Se aprieta demasiado al final y salta.
- **Pistas:** «Una piedra del color de los brotes.»
- **Coste:** Casi ninguno.

#### Cambiar cosas con otros grupos

- **Requisitos:** saber cuentas de piedra verde, cestería; cuenta, cesta, obsidiana (lejos); 2 personas; comida de sobra.
- **Acciones:** caminar, ofrecer, aceptar.
- **Principio:** Cada uno da lo que le sobra: ganan los dos.
- **Resultado:** mal, se va enfadado; bien, trato justo; muy bien, vuelve cada año.
- **Fallos:** Ofrecer lo que ellos ya tienen.
- **Pistas:** «Esa piedra negra no es de aquí.»
- **Coste:** También viajan las enfermedades.

</details>

## 3. Domesticación (8.800-7.000 a. C.)

Plantas y animales cambian poco a poco. Cazar y recolectar sigue saliendo a cuenta.

- **Mecánica:** deformación en frío, endurecimiento y recocido del metal, muros portantes y vigas, tensión de la fibra.
- **Problemas:** tierra atada a un sitio, depredadores tras el rebaño, bosque gastado en cal y leña, enfermedades de vivir juntos.
  - Tuberculosis humana en una aldea con ganado, Atlit-Yam, hace unos 9.000 años. `hershkovitz-2008`
- **Convivencia:**
  - Hubo diferencias entre casas, pero en Çatalhöyük (hacia el final de la etapa y la siguiente) no equivalen por fuerza a una jerarquía. No se da por hecho que se heredara la riqueza. `twiss-2024`
- **Hito:** Un cereal y un rebaño seleccionados durante generaciones.
  - Cereal que ya no suelta el grano solo
  - Rebaño que cría en cautividad durante generaciones
  - La caza y la recolección siguen aportando comida

| Técnica | Fecha a. C. | Región | Certeza | Fuentes | Facilita |
|---|---|---|---|---|---|
| Trigo y cebada domésticos | 8.550-8.250 | Levante y sureste de Turquía | Demostrado | `zeder-2011`, `arranz-otaegui-2016`, `weiss-zohary-2011` | Canales de riego, Arado ligero |
| Rebaño de ovejas | 8.550-7.500 | Sureste y centro de Anatolia | Demostrado | `zeder-2011`, `stiner-2022` | Primeros cambios en el vacuno, Tejidos de lana |
| Rebaño de cabras | 7.950-7.000 | Zagros | Demostrado | `zeder-2011`, `daly-2021` | Burro de carga |
| Primeros cambios en el vacuno | 9.050-8.050 | Éufrates medio | Probable | `zeder-2011` | Leche, Vacas para tirar |
| Cerdo | 8.350-7.000 | Sureste de Anatolia | Probable | `zeder-2011` | (nada todavía) |
| Cobre nativo martillado y recocido | 8.200-7.000 | Çayönü | Demostrado | `birch-2013` | Reducir mineral de cobre |
| Suelos y paredes de cal | 8.700-7.000 | Levante | Demostrado | `friesem-2019`, `mignardi-2021` | (nada todavía) |
| Casas rectangulares | 8.600-7.000 | Motza y Tell Qarassa | Demostrado | `khalaily-2007`, `balbo-2012` | (nada todavía) |
| Pozo de agua | 8.600-8.200 | Kissonerga-Mylouthkia, Chipre | Demostrado | `peltenburg-mylouthkia` | (nada todavía) |
| Hilar fibras y tejer sin telar | 8.000-7.000 | Nahal Hemar | Probable | `solazzo-2016`, `liu-2022` | Tela tejida |

Notas:

- **Primeros cambios en el vacuno.** La fecha de inicio cae en la etapa 2; se deja en la 3 porque el cambio dura siglos.
- **Pozo de agua.** Tienen 8 o 9 metros, con huecos para manos y pies. Son de los más antiguos que se conocen.

## 4. Cerámica y leche (7.000-6.000 a. C.)

Vasijas para cocinar y guardar, leche, telas y las primeras marcas de propiedad.

- **Mecánica:** construcción por rollos, desgrasantes contra las grietas, dilatación y choque térmico, porosidad.
- **Problemas:** piezas que revientan, mucha leña, enfermedades compartidas con los animales.
- **Hito:** Cocer de forma fiable y conservar alimentos de una estación a otra.
  - Nueve de cada diez vasijas salen enteras
  - Leche o grano que duran de una estación a otra
  - Lo guardado se marca y se sabe de quién es

| Técnica | Fecha a. C. | Región | Certeza | Fuentes | Facilita |
|---|---|---|---|---|---|
| Vasijas de barro cocido | 7.000-6.000 | Alta Mesopotamia | Demostrado | `relentlessly-plain`, `nieuwenhuyse-2010` | Cocer en hoguera abierta, Sellos y precintos de barro, Torno lento |
| Cocer en hoguera abierta | 7.000-6.000 | Próximo Oriente | Demostrado | `maggetti-2011`, `coccion-core` | Guisos, Leche, Horno de dos cámaras |
| Guisos | 7.000-6.000 | Çatalhöyük | Demostrado | `hendy-2018` | (nada todavía) |
| Leche | 7.000-6.000 | Noroeste de Anatolia | Demostrado | `evershed-2008` | Derivados de la leche |
| Derivados de la leche | 6.500-5.600 | Noroeste de Anatolia y Çatalhöyük | Probable | `evershed-2008`, `hendy-2018` | (nada todavía) |
| Balsa para la lluvia | 6.800-6.000 | Wadi Abu Tulayha, sur de Jordania | Probable | `fujii-2010` | (nada todavía) |
| Sellos y precintos de barro | 6.300-5.900 | Tell Sabi Abyad | Demostrado | `akkermans-duistermaat-1996`, `sellos-leiden` | Escritura |
| Tela tejida | 6.700-6.500 | Çatalhöyük | Demostrado | `bender-jorgensen-2023` | Barco de juncos con vela, Tejidos de lana |

Notas:

- **Cocer en hoguera abierta.** La llama llega a unos 960 °C, con algún pico de más de 1000. La pieza se queda más baja: entre 675 y 885 °C en los experimentos.
- **Derivados de la leche.** Hay leche procesada. Qué hacían exactamente (cuajada, yogur o queso) no se sabe.
- **Balsa para la lluvia.** Allí hay una cisterna grande y muretes que retienen la crecida. Que fueran los primeros es una interpretación de su excavador.
- **Sellos y precintos de barro.** Tu documento los ponía en la etapa 5: son anteriores.
- **Tela tejida.** Es el tejido más antiguo conservado. El tipo de telar no se conoce.

## 5. Riego y oficios (6.000-4.500 a. C.)

El agua se lleva al campo, hay quien vive de un oficio y se navega con vela.

- **Mecánica:** pendiente y caudal, compuertas y diques, tiro de aire en hornos, empuje del viento.
- **Problemas:** inundaciones, canales atascados, disputas por el agua.
- **Hito:** Un canal que funcione todo el año y gente dedicada a un oficio.
  - Un canal limpio durante doce meses
  - Dos personas que viven de un oficio
  - Un horno que mantiene la temperatura

| Técnica | Fecha a. C. | Región | Certeza | Fuentes | Facilita |
|---|---|---|---|---|---|
| Zanja que trae agua | 6.000-5.000 | Tepe Pardis y Choga Mami | Probable | `gillmore-2009`, `helbaek-1972` | Canales de riego |
| Canales de riego | 6.000-4.500 | Choga Mami | Probable | `helbaek-1972` | Oficios |
| Horno de dos cámaras | 6.000-4.500 | Norte de Iraq | Probable | `cnrs-horno`, `squitieri-2022` | Oficios, Carbón vegetal |
| Barco de juncos con vela | 5.500-5.000 | Kuwait (H3) | Probable | `carter-2006` | Navegación de larga distancia |
| Oficios | 6.000-4.500 | Mesopotamia | Hipótesis, **pendiente** | ninguna | Torno lento, Escritura |

Notas:

- **Zanja que trae agua.** En Tepe Pardis hay un cauce hecho a mano de 1 metro de ancho y 24 centímetros de hondo. Antes de eso no me consta ninguno.
- **Horno de dos cámaras.** No he podido confirmar el dato, muy repetido, de Yarim Tepe hacia 6000 a. C.
- **Barco de juncos con vela.** Tu documento ponía la vela en la etapa 8. El mástil se ve en un dibujo sobre cerámica; los restos de barco son seguros.

## 6. Cobre (4.500-3.500 a. C.)

Del mineral sale metal. También llegan el torno lento y los animales de tiro.

- **Mecánica:** aire forzado, transferencia de calor, colada y contracción al enfriar, giro e inercia.
- **Problemas:** falta de carbón, mineral lejano, humos tóxicos, coladas defectuosas.
- **Hito:** Producir herramientas de cobre desde el mineral, no por casualidad.
  - Tres fundiciones seguidas con metal
  - Carbón y mineral asegurados
  - Alguien más sabe hacerlo

| Técnica | Fecha a. C. | Región | Certeza | Fuentes | Facilita |
|---|---|---|---|---|---|
| Torno lento | 4.500-4.000 | Levante sur y norte de Mesopotamia | Demostrado | `baldi-roux-2016` | (nada todavía) |
| Carbón vegetal | 4.500-3.500 | Próximo Oriente | Hipótesis, **pendiente** | ninguna | Aire forzado: soplete o fuelle |
| Aire forzado: soplete o fuelle | 4.500-3.800 | Abu Matar | Probable | `rose-2021` | Reducir mineral de cobre |
| Reducir mineral de cobre | 5.000-3.500 | Belovode, Tal-i Iblis | Demostrado | `radivojevic-2015`, `radivojevic-2010` | Fundir y colar cobre |
| Fundir y colar cobre | 4.500-3.500 | Próximo Oriente y Balcanes | Probable | `radivojevic-2015` | Moldes abiertos, Cera perdida y cobre con arsénico, Rueda y carro, Bronce de estaño |
| Moldes abiertos | 4.500-3.500 | Levante sur | Probable | `cera-perdida-2023` | Moldes de dos piezas |
| Cera perdida y cobre con arsénico | 4.300-3.800 | Nahal Mishmar | Demostrado | `met-nahal-mishmar`, `cera-perdida-2023` | (nada todavía) |
| Vacas para tirar | 5.000-3.500 | Norte de Mesopotamia | Probable | `price-2021` | Arado ligero, Rueda y carro |

Notas:

- **Torno lento.** Tu fuente era secundaria. Esta lo sitúa después del 4500, así que pasa de la etapa 5 a la 6.
- **Aire forzado: soplete o fuelle.** El fuelle podría ser de esta etapa y no de la 8: en Abu Matar es tan posible como el soplete.
- **Cera perdida y cobre con arsénico.** Los moldes complejos no esperan al bronce: ya se hacían en esta etapa.
- **Vacas para tirar.** Señales en los huesos de las patas, anteriores al arado seguro.

## 7. Rueda, arado y ciudades (3.500-3.000 a. C.)

Mucha gente junta, almacenes comunes, carros y cuentas escritas.

- **Mecánica:** eje y cubo, rozamiento y grasa, tiro animal, reparto de cargas.
- **Problemas:** caminos, cuentas y engaños, desigualdad, conflictos.
- **Convivencia:**
  - Palacio en Arslantepe hacia el 3300 a. C., en un lugar que no era una ciudad: mandar y vivir en ciudad no llegaron siempre juntos. `wengrow-2025`
- **Hito:** Abastecer una población grande con transporte y registros.
  - Carros o burros que traen comida de fuera
  - Un almacén común con registros
  - Un año sin hambre con mucha gente

| Técnica | Fecha a. C. | Región | Certeza | Fuentes | Facilita |
|---|---|---|---|---|---|
| Arado ligero | 3.500-3.000 | Próximo Oriente | Hipótesis, **pendiente** | ninguna | (nada todavía) |
| Rueda y carro | 3.500-3.000 | Próximo Oriente y Europa | Demostrado | `bakker-1999` | (nada todavía) |
| Burro de carga | 3.500-2.500 | África y Próximo Oriente | Probable | `todd-2022`, `bennett-2022` | Ruta del estaño |
| Tejidos de lana | 3.300-2.500 | Mesopotamia | Probable | `becker-2016` | (nada todavía) |
| Escritura | 3.350-3.000 | Uruk | Demostrado | `kelley-2024` | Ruta del estaño |

Notas:

- **Arado ligero.** Las pruebas directas que he visto son europeas, del IV milenio.
- **Burro de carga.** Se domesticó en África hacia 5000 a. C.: llega de fuera, no se domestica aquí.

## 8. Bronce (3.000-2.000 a. C.)

El estaño viene de muy lejos: sin comercio no hay bronce.

- **Mecánica:** aleaciones y proporciones, dureza frente a fragilidad, empuje del viento.
- **Problemas:** estaño muy lejano, rutas que se cortan, tierra que se va salando.
  - La sal en los campos se discute sobre todo para el III milenio, no al empezar el riego, y hay quien la cree exagerada. `altaweel-2019`
- **Convivencia:**
  - La desigualdad extrema aparece también en sitios pequeños, como el cementerio de Başur Höyük. No hay una línea recta de iguales a jefes. `wengrow-2025`
- **Hito:** Mantener una ruta estable y fabricar bronce de calidad constante.
  - Una ruta de estaño abierta varios años
  - Diez coladas con la misma proporción
  - Rehacer una herramienta rota fundiéndola

| Técnica | Fecha a. C. | Región | Certeza | Fuentes | Facilita |
|---|---|---|---|---|---|
| Bronce de estaño | 3.000-2.000 | Asia occidental | Demostrado | `estano-2025` | Moldes de dos piezas |
| Ruta del estaño | 3.000-2.000 | Anatolia y Asia central | Probable | `estano-2025` | Bronce de estaño, Navegación de larga distancia |
| Moldes de dos piezas | 2.300-2.000 | Este de Turquía | Probable | `molde-mus` | (nada todavía) |
| Navegación de larga distancia | 3.000-2.000 | Golfo Pérsico | Hipótesis, **pendiente** | ninguna | (nada todavía) |

Notas:

- **Ruta del estaño.** De dónde salía el estaño sigue discutiéndose.
- **Moldes de dos piezas.** La fecha exacta de los primeros está por afinar.

## Temperaturas

| Proceso | °C | Aire | Fuentes |
|---|---|---|---|
| Quemar caliza para hacer cal | 700-900 | con oxígeno | `friesem-2019`, `mignardi-2021` |
| Cobre nativo martillado y recocido | 300-600 | con oxígeno | `birch-2013` |
| Suelos y paredes de cal | 700-900 | con oxígeno | `friesem-2019`, `mignardi-2021` |
| Cocer en hoguera abierta | 675-960 | con oxígeno | `maggetti-2011`, `coccion-core` |
| Horno de dos cámaras | 800-1000 | con oxígeno | `cnrs-horno`, `squitieri-2022` |
| Carbón vegetal | 400-600 | pobre en oxígeno | pendiente |
| Reducir mineral de cobre | 1000-1200 | pobre en oxígeno | `radivojevic-2015`, `radivojevic-2010` |
| Fundir y colar cobre | 1085-1200 | con oxígeno | `radivojevic-2015` |
| Bronce de estaño | 950-1200 | con oxígeno | `estano-2025` |

Reducir el mineral (quitarle el oxígeno) y fundir el metal (hacerlo líquido, a 1085 °C en el cobre) son dos procesos distintos y van en fichas separadas.

## Fuentes

«Texto»: he buscado los pasajes en el artículo. «Resumen»: solo he visto el resumen o lo que cita un buscador. «Cita por confirmar»: el enlace es bueno, pero no he podido contrastar autor, año o título en la página.

| Id | Referencia | Comprobado |
|---|---|---|
| `dietrich-schmidt-2010` | O. Dietrich, K. Schmidt (2010). [A radiocarbon date from the wall plaster of Enclosure D of Göbekli Tepe](https://dainst.blog/the-tepe-telegrams/2016/06/22/how-old-ist-it-dating-gobekli-tepe/). *Neo-Lithics 2/10 (resumen en The Tepe Telegrams, DAI)* | resumen |
| `arranz-otaegui-2018` | A. Arranz-Otaegui, L. Gonzalez Carretero, M. N. Ramsey, D. Q. Fuller, T. Richter (2018). [Archaeobotanical evidence reveals the origins of bread 14,400 years ago in northeastern Jordan](https://pmc.ncbi.nlm.nih.gov/articles/PMC6077754). *PNAS 115* | texto |
| `arranz-otaegui-2016` | A. Arranz-Otaegui, S. Colledge, L. Zapata, L. C. Teira-Mayolini, J. J. Ibáñez (2016). [Regional diversity on the timing for the initial appearance of cereal cultivation and domestication in southwest Asia](https://pmc.ncbi.nlm.nih.gov/articles/PMC5150421). *PNAS 113* | texto |
| `weiss-zohary-2011` | E. Weiss, D. Zohary (2011). [The Neolithic Southwest Asian Founder Crops: Their Biology and Archaeobotany](https://www.journals.uchicago.edu/doi/10.1086/658367). *Current Anthropology 52 (S4)* | resumen |
| `zeder-2011` | M. A. Zeder (2011). [The Origins of Agriculture in the Near East](https://www.journals.uchicago.edu/doi/10.1086/659307). *Current Anthropology 52 (S4)* | resumen |
| `daly-2021` | K. G. Daly et al. (2021). [Herded and hunted goat genomes from the dawn of domestication in the Zagros Mountains](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8237664/). *PNAS 118* | texto |
| `stiner-2022` | M. C. Stiner, N. D. Munro, H. Buitenhuis, G. Duru, M. Özbaşaran (2022). [An endemic pathway to sheep and goat domestication at Aşıklı Höyük (Central Anatolia, Turkey)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8795544). *PNAS 119 (4)* | texto |
| `birch-2013` | T. Birch et al. (2013). [Çatalhöyük copper: a review and new work](https://discovery-pp.ucl.ac.uk/id/eprint/1474072/1/Birch%20et%20al%202013%20Catal%20Hoyuk%20copper%20a%20review%20and%20new%20work%20plus%20Appendices.pdf). *UCL Discovery* | resumen |
| `nieuwenhuyse-2010` | O. Nieuwenhuyse, P. Akkermans, J. van der Plicht (2010). [Not so coarse, nor always plain: the earliest pottery of Syria](https://resolve.cambridge.org/core/journals/antiquity/article/not-so-coarse-nor-always-plain-the-earliest-pottery-of-syria/3FAD293EB7156B4AED3E73315E1CBB9F). *Antiquity 84* | resumen |
| `radivojevic-2010` | M. Radivojević et al. (2010). [On the origins of extractive metallurgy: new evidence from Europe](https://www.academia.edu/1957412). *Journal of Archaeological Science 37* | resumen |
| `friesem-2019` | D. E. Friesem, I. Abadi, D. Shaham, L. Grosman (2019). [Lime plaster cover of the dead 12,000 years ago: new evidence for the origins of lime plaster technology](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10427327/). *Evolutionary Human Sciences 1* | texto |
| `davis-valla-1978` | S. J. M. Davis, F. R. Valla (1978). [Evidence for domestication of the dog 12,000 years ago in the Natufian of Israel](https://www.nature.com/articles/276608a0). *Nature 276* | resumen |
| `ohalo-hoces` | I. Groman-Yaroslavski, E. Weiss, D. Nadel (2016). [Composite Sickles and Cereal Harvesting Methods at 23,000-Years-Old Ohalo II, Israel](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5120854/). *PLOS ONE 11* | texto |
| `piperno-2004` | D. R. Piperno et al. (2004). [Processing of wild cereal grains in the Upper Palaeolithic revealed by starch grain analysis](https://www.doi.org/10.1038/NATURE02734). *Nature 430* | resumen |
| `nadel-1994` | D. Nadel et al. (1994). [19,000 years-old twisted fibers from Ohalo II](https://doi.org/10.2218/jls.v3i3.1646). *Current Anthropology 35 (4), 451-458* | referencia |
| `yaroshevich-2010` | A. Yaroshevich et al. (2010). [Design and performance of microlith implemented projectiles during the Middle and the Late Epipaleolithic of the Levant](https://dash.harvard.edu/handle/1/4270545). *Journal of Archaeological Science 37* | resumen |
| `belfer-cohen-1991` | A. Belfer-Cohen (1991). [The Natufian in the Levant](https://is.muni.cz/el/1421/podzim2015/PAPVA_02/Belfer-Cohen_-Natufian.pdf). *Annual Review of Anthropology 20* | resumen |
| `boeda-1996` | E. Boëda et al. (1996). [Bitumen as a hafting material on Middle Palaeolithic artefacts](https://www.nature.com/articles/380336a0). *Nature 380* | resumen |
| `bar-yosef-mayer-2008` | D. E. Bar-Yosef Mayer, N. Porat (2008). [Green stone beads at the dawn of agriculture](https://pmc.ncbi.nlm.nih.gov/articles/PMC2438400). *PNAS 105* | texto |
| `obsidiana-chia-sabz` | Autoría por confirmar (2013). [The source of obsidian artefacts found at East Chia Sabz, Western Iran](https://doi.org/10.1016/j.jas.2013.04.022). *Journal of Archaeological Science* | resumen |
| `elwad-basalto-2021` | D. Rosenberg, T. M. Gluhak, D. Kaufman, R. Yeshurun, M. Weinstein-Evron (2021). [Exploring exchange and direct procurement strategies for Natufian food processing tools of el-Wad Terrace, Israel](https://pmc.ncbi.nlm.nih.gov/articles/PMC8096842). *Scientific Reports 11* | texto |
| `shubayqa-molienda` | P. N. Pedersen, T. Richter, A. Arranz-Otaegui (2016). [Preliminary analysis of the Late Natufian ground stone from Shubayqa 1, Jordan](https://journals.ed.ac.uk/lithicstudies/article/view/1647). *Journal of Lithic Studies 3* | resumen |
| `chogha-golan-2015` | S. Riehl, E. Asouti, D. Karakaya, B. M. Starkovich, M. Zeidi, N. J. Conard (2015). [Resilience at the Transition to Agriculture: The Long-Term Landscape and Resource Development at the Aceramic Neolithic Tell Site of Chogha Golan (Iran)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4544718/). *BioMed Research International 2015* | texto |
| `yerkes-2012` | R. W. Yerkes, H. Khalaily, R. Barkai (2012). [Form and Function of Early Neolithic Bifacial Stone Tools Reflects Changes in Land Use Practices during the Neolithization Process in the Levant](https://pmc.ncbi.nlm.nih.gov/articles/PMC3414528/). *PLoS ONE 7* | texto |
| `solazzo-2016` | C. Solazzo et al. (2016). [Identification of the earliest collagen- and plant-based coatings from Neolithic artefacts (Nahal Hemar cave, Israel)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4977467/). *Scientific Reports 6* | texto |
| `liu-2022` | L. Liu, M. J. Levin, F. Klimscha, D. Rosenberg (2022). [The earliest cotton fibers and Pan-regional contacts in the Near East](https://pmc.ncbi.nlm.nih.gov/articles/PMC9772618/). *Frontiers in Plant Science 13* | texto |
| `nadel-2004` | D. Nadel, E. Weiss, O. Simchoni, A. Tsatskin, A. Danin, M. Kislev (2004). [Stone Age hut in Israel yields world's oldest evidence of bedding](https://pmc.ncbi.nlm.nih.gov/articles/PMC404215/). *PNAS 101* | texto |
| `kabukcu-2022` | C. Kabukcu et al. (2022). [Cooking in caves: Palaeolithic carbonised plant food remains from Franchthi and Shanidar](https://www.cambridge.org/core/product/0CB510C9E528CD7AD923469D78E14E42). *Antiquity* | resumen |
| `goren-inbar-2012` | N. Goren-Inbar et al. (2012). [The Earliest Matches](https://pmc.ncbi.nlm.nih.gov/articles/PMC3411622/). *PLoS ONE* | resumen |
| `munro-grosman-2010` | N. D. Munro, L. Grosman (2010). [Early evidence (ca. 12,000 B.P.) for feasting at a burial cave in Israel](https://www.pnas.org/doi/10.1073/pnas.1001809107). *PNAS* | resumen |
| `groman-2020` | I. Groman-Yaroslavski et al. (2020). [Versatile use of microliths as a technological advantage in the miniaturization of Late Pleistocene toolkits: The case study of Neve David, Israel](https://pmc.ncbi.nlm.nih.gov/articles/PMC7269238/). *PLoS ONE* | resumen |
| `gilligan-2024` | I. Gilligan et al. (2024). [Paleolithic eyed needles and the evolution of dress](https://pmc.ncbi.nlm.nih.gov/articles/PMC11212769/). *Science Advances* | resumen |
| `kuijt-finlayson-2009` | I. Kuijt y B. Finlayson (2009). [Evidence for food storage and predomestication granaries 11,000 years ago in the Jordan Valley](https://pmc.ncbi.nlm.nih.gov/articles/PMC2700141/). *PNAS* | texto |
| `pedergnana-2021` | A. Pedergnana et al. (2021). [Early line and hook fishing at the Epipaleolithic site of Jordan River Dureijat (Northern Israel)](https://pubmed.ncbi.nlm.nih.gov/34613991/). *PLoS ONE* | resumen |
| `zohar-2018` | I. Zohar et al. (2018). [Opportunism or aquatic specialization? Evidence of freshwater fish exploitation at Ohalo II - A waterlogged Upper Paleolithic site](https://pmc.ncbi.nlm.nih.gov/articles/PMC6005578/). *PLoS ONE 13 (6)* | texto |
| `dietrich-2019` | L. Dietrich et al. (2019). [Cereal processing at Early Neolithic Göbekli Tepe, southeastern Turkey](https://pmc.ncbi.nlm.nih.gov/articles/PMC6493732). *PLoS ONE* | texto |
| `weissbrod-2017` | L. Weissbrod et al. (2017). [Origins of house mice in ecological niches created by settled hunter-gatherers in the Levant 15,000 y ago](https://pmc.ncbi.nlm.nih.gov/articles/PMC5402403). *PNAS* | resumen, cita por confirmar |
| `weide-2023` | A. Weide et al. (2023). [The Association of Arable Weeds with Modern Wild Cereal Habitats: Implications for Reconstructing the Origins of Plant Cultivation in the Levant](https://informahealthcare.com/doi/full/10.1080/14614103.2021.1882715). *Environmental Archaeology* | resumen |
| `willcox-2012` | G. Willcox (2012). [Predomestic cultivation during the late Pleistocene and early Holocene in the northern Levant](https://cambridge.org/core/books/biodiversity-in-agriculture/predomestic-cultivation-during-the-late-pleistocene-and-early-holocene-in-the-northern-levant/64F1E19F69C452F09D649B8B408F745B). *Biodiversity in Agriculture* | resumen, cita por confirmar |
| `dai-canteras` | Proyecto Göbekli Tepe (Instituto Arqueológico Alemán) (s. f.). [The Tepe Telegrams: canteras y transporte de los pilares](https://www.dainst.blog/the-tepe-telegrams/?p=347). *Blog del proyecto de excavación* | resumen |
| `balbo-2012` | A. L. Balbo et al. (2012). [Squaring the Circle. Social and Environmental Implications of Pre-Pottery Neolithic Building Technology at Tell Qarassa (South Syria)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3407145). *PLoS ONE* | texto |
| `khalaily-2007` | H. Khalaily et al. (2007). [Excavations at Motza in the Judean Hills and the Early Pre-Pottery Neolithic B in the Southern Levant](https://hal.archives-ouvertes.fr/hal-01996987). *Paléorient* | resumen |
| `khiam-funcion` | C. P. Quinn et al. (2008). [Perforation with stone tools and retouch intensity: a Neolithic case study](https://www.cambridge.org/core/books/lithic-technology/perforation-with-stone-tools-and-retouch-intensity-a-neolithic-case-study/10355602F996024AB2BD30B019EC9E53). *Lithic Technology (Cambridge University Press)* | resumen |
| `hershkovitz-2008` | I. Hershkovitz et al. (2008). [Detection and Molecular Characterization of 9000-Year-Old Mycobacterium tuberculosis from a Neolithic Settlement in the Eastern Mediterranean](https://pmc.ncbi.nlm.nih.gov/articles/PMC2565837). *PLoS ONE* | resumen |
| `relentlessly-plain` | Universidad de Leiden (s. f.). [Relentlessly Plain: la primera cerámica de Alta Mesopotamia](https://www.universiteitleiden.nl/en/research/research-projects/archaeology/relentlessly-plain). *Página del proyecto* | texto |
| `evershed-2008` | R. P. Evershed et al. (2008). [Earliest date for milk use in the Near East and southeastern Europe linked to cattle herding](https://doi.org/10.1038/nature07180). *Nature* | resumen |
| `hendy-2018` | J. Hendy et al. (2018). [Ancient proteins from ceramic vessels at Çatalhöyük West reveal the hidden cuisine of early farmers](https://pmc.ncbi.nlm.nih.gov/articles/PMC6170438). *Nature Communications* | resumen, cita por confirmar |
| `bender-jorgensen-2023` | L. Bender Jørgensen et al. (2023). [Estudio de los tejidos conservados de Çatalhöyük (título resumido)](https://iris.polito.it/bitstream/11583/2987674/1/2023%20PAL49-1_bender-jorgensen%20ea.pdf). *Paléorient* | resumen, cita por confirmar |
| `akkermans-duistermaat-1996` | P. Akkermans y K. Duistermaat (1996). [Of Storage and Nomads: the Sealings from Late Neolithic Sabi Abyad, Syria](https://typeset.io/pdf/of-storage-and-nomads-the-sealings-from-late-neolithic-sabi-3rbhcmirs5.pdf). *Paléorient* | resumen |
| `sellos-leiden` | P. Akkermans y K. Duistermaat (s. f.). [Earliest date for seals and sealings in the Near East](https://scholarlypublications.universiteitleiden.nl/handle/1887/3713905). *Universidad de Leiden* | resumen |
| `maggetti-2011` | M. Maggetti, C. Neururer y D. Ramseyer (2011). [Temperature evolution inside a pot during experimental surface (bonfire) firing](https://folia.unifr.ch/unifr/documents/301729). *Applied Clay Science* | resumen |
| `coccion-core` | Autoría por confirmar (F14 de tu documento) (s. f.). [Cocción experimental de cerámica en hoguera](https://core.ac.uk/download/20652495.pdf). *CORE* | resumen, cita por confirmar |
| `helbaek-1972` | H. Helbaek (1972). [Samarran Irrigation Agriculture at Choga Mami in Iraq](https://cambridge.org/core/journals/iraq/article/samarran-irrigation-agriculture-at-choga-mami-in-iraq/AB7F3DC9A37483FB44E750D427F04310). *Iraq* | resumen |
| `cnrs-horno` | CNRS News (réplica de J. S. Baldi y su equipo) (s. f.). [Prehistory's 'connected' mass production](https://news.cnrs.fr/node/2250). *CNRS News* | resumen |
| `squitieri-2022` | A. Squitieri et al. (2022). [A Multi-Method Study of a Chalcolithic Kiln in the Bora Plain (Iraqi Kurdistan)](https://www.degruyterbrill.com/document/doi/10.1515/opar-2022-0265/html). *Open Archaeology* | resumen |
| `carter-2006` | R. Carter (2006). [Boat remains and maritime trade in the Persian Gulf during the sixth and fifth millennia BC](https://www.cambridge.org/core/journals/antiquity/article/abs/boat-remains-and-maritime-trade-in-the-persian-gulf-during-the-sixth-and-fifth-millennia-bc/98224B03E778DE5C9D3EAA806A5ABCF8). *Antiquity* | resumen |
| `baldi-roux-2016` | J. S. Baldi y V. Roux (2016). [The innovation of the potter's wheel: a comparative perspective between Mesopotamia and the southern Levant](https://hal.parisnanterre.fr/hal-01548537). *Levant* | resumen |
| `radivojevic-2015` | M. Radivojević (2015). [Inventing Metallurgy in Western Eurasia: a Look Through the Microscope Lens](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/F99DD8BDE33F603786CF81FB9871D316/S0959774314001097a_hi.pdf/inventing-metallurgy-in-western-eurasia-a-look-through-the-microscope-lens.pdf). *Cambridge Archaeological Journal* | texto |
| `rose-2021` | T. Rose, P. Fabian e Y. Goren (2021). [Shedding New Light on the Pure Copper Metallurgy of the Chalcolithic Southern Levant Through an Archaeological Experiment](https://exarc.net/ark:/88735/10601). *EXARC Journal* | resumen, cita por confirmar |
| `met-nahal-mishmar` | Museo Metropolitano de Arte (s. f.). [Nahal Mishmar](https://www.metmuseum.org/toah/hd/nahl/hd_nahl.htm). *Heilbrunn Timeline of Art History* | resumen |
| `cera-perdida-2023` | Autoría por confirmar (2023). [Colada a la cera perdida en el Calcolítico del Levante sur (título resumido)](https://link.springer.com/article/10.1007/s12520-023-01731-6). *Archaeological and Anthropological Sciences* | resumen, cita por confirmar |
| `mignardi-2021` | S. Mignardi et al. (2021). [Lime Production in the Late Chalcolithic Period: The Case of Arslantepe (Eastern Anatolia)](https://doi.org/10.3390/heritage4010005). *Heritage* | texto |
| `price-2021` | M. Price, J. Fisher y G. Stein (2021). [Animal production and secondary products in the fifth millennium BC in northern Mesopotamia](https://durham-repository.worktribe.com/output/1180237/animal-production-and-secondary-products-in-the-fifth-millennium-bc-in-northern-mesopotamia). *Paléorient* | resumen, cita por confirmar |
| `bakker-1999` | J. A. Bakker et al. (1999). [The earliest evidence of wheeled vehicles in Europe and the Near East](https://www.cambridge.org/core/journals/antiquity/article/earliest-evidence-of-wheeled-vehicles-in-europe-and-the-near-east/4835B594180234DC116F6F0105771573). *Antiquity* | resumen |
| `kelley-2024` | K. Kelley, M. Cartolano y S. Ferrara (2024). [Seals and signs: tracing the origins of writing in ancient South-west Asia](https://www.cambridge.org/core/journals/antiquity/article/seals-and-signs-tracing-the-origins-of-writing-in-ancient-southwest-asia/B3C2D400F3F80A7A0162D9035C9C2804). *Antiquity* | texto |
| `todd-2022` | E. T. Todd et al. (2022). [The genomic history and global expansion of domestic donkeys](https://pubmed.ncbi.nlm.nih.gov/36074859/). *Science* | resumen |
| `bennett-2022` | E. A. Bennett et al. (2022). [Estudio genético de los híbridos de burro y asno salvaje de Mesopotamia (título resumido)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8759742). *Science Advances* | resumen, cita por confirmar |
| `becker-2016` | C. Becker et al. (2016). [The Textile Revolution. Research into the Origin and Spread of Wool Production between the Near East and Central Europe](https://edition-topoi.org/article/1092-the-textile-revolution). *eTopoi* | resumen |
| `estano-2025` | R. A. Williams et al. (2025). [From Land's End to the Levant: did Britain's tin sources transform the Bronze Age in Europe and the Mediterranean?](https://www.cambridge.org/core/product/2330F3B6498B210DA61B89026A1F38EA/core-reader). *Antiquity* | texto |
| `molde-mus` | Autoría por confirmar (2018). [Molde de dos piezas para adornos, este de Turquía (título resumido)](https://zenodo.org/records/10243920). *Zenodo* | resumen, cita por confirmar |
| `altaweel-2019` | M. Altaweel et al. (2019). [New Insights on the Role of Environmental Dynamics Shaping Southern Mesopotamia: From the Pre-Ubaid to the Early Islamic Period](https://www.cambridge.org/core/product/F7084E4BF1171D8B77021B286BFE300C/core-reader). *Iraq* | texto |
| `twiss-2024` | K. C. Twiss, A. Bogaard, S. Haddow, M. Milella, J. S. Taylor, R. Veropoulidou et al. (2024). [“But some were more equal than others:” Exploring inequality at Neolithic Çatalhöyük](https://pmc.ncbi.nlm.nih.gov/articles/PMC11379307/). *PLOS ONE* | texto |
| `wengrow-2025` | D. Wengrow, B. Hassett, H. Sağlamtimur et al. (2025). [Inequality at the Dawn of the Bronze Age: The Case of Başur Höyük, a ‘Royal’ Cemetery at the Margins of the Mesopotamian World](https://www.cambridge.org/core/product/19A5E0FB47541DB5B43BF8C5E93B7533/core-reader). *Cambridge Archaeological Journal* | texto |
| `dietrich-feasting-2017` | O. Dietrich, J. Notroff y K. Schmidt (2017). [Feasting, Social Complexity, and the Emergence of the Early Neolithic of Upper Mesopotamia: A View from Göbekli Tepe](https://link.springer.com/chapter/10.1007/978-3-319-48402-0_5). *Springer* | resumen |
| `peltenburg-mylouthkia` | E. Peltenburg et al. (s. f.). [Kissonerga-Mylouthkia, Cyprus 1976-1996](https://archaeologydataservice.ac.uk/archives/view/mylouthkia_ba_2009/overview.cfm). *Archaeology Data Service* | resumen, cita por confirmar |
| `fujii-2010` | S. Fujii (2010). [Wadi Abu Tulayha: embalse, cisterna y barreras del Neolítico precerámico B](https://publication.doa.gov.jo/uploads/publications/27/ADAJ_2010_54-371-386.pdf). *Annual of the Department of Antiquities of Jordan 54* | resumen, cita por confirmar |
| `gillmore-2009` | G. K. Gillmore et al. (2009). [Cauce artificial del Neolítico tardío en Tepe Pardis, llanura de Teherán](https://dro.dur.ac.uk/5979). *Durham University (repositorio)* | resumen, cita por confirmar |
