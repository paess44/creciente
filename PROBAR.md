# Probarlo y ponerlo en el móvil

## A. Por la wifi de casa (para probar)

Necesitas un ordenador con [Node.js](https://nodejs.org) 22 o más nuevo, en la misma wifi que el móvil.

1. Abre una terminal en la carpeta del proyecto.
2. La primera vez, instala las dependencias:

```bash
npm install
```

3. Genera el juego y sírvelo:

```bash
npm run build
```

```bash
npm run preview
```

4. Sale una línea `Network: http://192.168.x.x:4173/`. Abre esa dirección en el Chrome del móvil, con `http://` delante.
5. Gira el móvil y pulsa Empezar.

Si no carga: acepta el aviso del cortafuegos (en Windows, «redes privadas»), comprueba que el móvil no está con datos ni en la wifi de invitados, y que la terminal sigue abierta.

Así se juega entero y guarda la partida, pero **no se puede instalar ni funciona sin conexión**: Android solo lo permite con HTTPS.

## B. Con HTTPS, para instalarlo

La dirección es pública para quien la conozca. El juego no contiene ni envía datos tuyos: la partida se queda en el móvil.

### Lo más rápido: arrastrar la carpeta `dist`

No hace falta Node: `dist` ya viene generada en el zip.

1. Crea una cuenta gratuita en [Netlify](https://app.netlify.com) y entra. Si subes sin cuenta, la página queda con contraseña y es provisional.
2. Ve a [app.netlify.com/drop](https://app.netlify.com/drop) y arrastra la carpeta `dist` (la carpeta, no el zip).
3. Abre en el Chrome del móvil la dirección `https://….netlify.app` que te da.

Para actualizarlo, arrastra la `dist` nueva **en ese mismo sitio** (pestaña Deploys). Si creas otro sitio cambia la dirección, y la partida va ligada a la dirección.

### Lo más cómodo a la larga: GitHub Pages

Cada vez que subas cambios se publica solo. Con cuenta gratuita el repositorio tiene que ser público.

1. Crea un repositorio vacío en GitHub y sube el proyecto a la rama `main`.
2. En el repositorio: Settings → Pages → Source → **GitHub Actions**.
3. En la pestaña Actions, abre «Publicar» y pulsa *Run workflow* (las siguientes veces va solo).
4. La dirección es `https://TU-USUARIO.github.io/TU-REPOSITORIO/`.

### Instalarlo en Android

1. Abre la dirección HTTPS en Chrome y espera a que cargue del todo.
2. Menú ⋮ → **Añadir a pantalla de inicio** → **Instalar**.
3. Ábrelo desde el icono: sale en horizontal y a pantalla completa.
4. Ponlo en modo avión y vuelve a abrirlo: tiene que funcionar igual.

## Qué probar en el mapa real

1. Menú → Mundo nuevo → Crear mundo. Tu partida queda aparte: vuelves en Menú → Otras partidas.
2. Aléjate y sigue el Éufrates. Busca un vado: el agua se ve más clara.
3. Manda una expedición al oeste, hasta el mar, y otra al sur, al desierto.
4. Abre el mapa al volver: lo que han visto tiene la forma real.

## Qué probar en la entrega 2

1. Toca a cualquiera: lee por qué hace lo que hace y qué ha descartado.
2. Tribu → Hacer → Ideas: mira qué falta y di que prueben la zanja o el pozo. Ve a verlos cavar.
3. El sol que sale, arriba: salta hasta mañana, luego una estación y luego un año. Fíjate en qué lo para.
4. Mira el suelo entre el fuego y el agua a los pocos días: se marca el camino.
5. Si tienen sembrado, toca la zanja cuando se ciegue y manda limpiarla.

## Qué probar en la vista desde fuera

1. Mueve el territorio con un dedo, acerca con dos y gira con dos.
2. Toca a alguien y luego un árbol, una piedra, el fuego o el suelo.
3. «Varios», rodea a unos cuantos y toca adónde van. Prueba también en pausa.
4. «Gente» para encontrar a cualquiera; «Seguir»; «Ser…» para llevarlo; «Salir» para volver.
5. Aléjate del todo y vuelve con «Casa».

La vista de antes está en Menú → Vista.

## Tu partida

Se guarda sola cada pocos segundos y al salir. Está en el navegador del móvil: si borras los datos de Chrome o cambias de dirección, se pierde. Para pasarla de la wifi a la versión instalada: Menú → Exportar, y en la otra, Importar.

## Si va a tirones

Menú → **Medir cómo va en este móvil**. Juega veinte segundos, moviendo la vista, y sale la media, los peores momentos y la memoria. «Copiar» lo deja listo para pegarlo. Hazlo en el campamento y en un bosque, y si baja de 30, repítelo con Imagen → Baja.
