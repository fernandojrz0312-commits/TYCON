# SuperMart LEGO Tycoon 3D

Juego 3D casual tipo Tycoon construido con **HTML5, CSS3, JavaScript (ES Modules)** y **Three.js**, diseñado para desplegarse directamente en **GitHub Pages** sin backend ni assets externos.

## Estructura del Proyecto
- `index.html`: Interfaz minimalista con HUD superior, controles táctiles y carga de Three.js vía import map.
- `css/styles.css`: Estilos limpios, diseño responsivo y controles táctiles.
- `js/audio.js`: Síntesis de audio procedural mediante Web Audio API con botón de silencio.
- `js/game.js`: Escena 3D isométrica, personajes con estética casual tipo minifigura, pasillos despejados, casillas laterales de mejora con retardo de activación (`0.7s`), expansión de terreno, mesas con propinas, decoración con bonificación de atractivo y guardado automático en `localStorage`.

## Despliegue en GitHub Pages
1. Sube todos los archivos conservando las carpetas `css/` y `js/`.
2. En el repositorio de GitHub, ve a **Settings → Pages**.
3. Selecciona la rama principal (`main`) y la carpeta `/ (root)` y guarda.
