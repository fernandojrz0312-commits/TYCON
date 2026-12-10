# SuperMart 3D — Arcade Store Tycoon

Videojuego web 3D casual en perspectiva isométrica desarrollado con **HTML5**, **CSS3**, **JavaScript** y **Three.js**, diseñado para ejecutarse de forma 100% estática en **GitHub Pages** o localmente sin servidor backend ni dependencias rotas.

## Características principales

- **Estética Casual 3D Isométrica:** Iluminación cálida/neutra con sombras suaves (`PCFSoftShadowMap`), paleta saturada de alto contraste, almacén con montaña de mercancía, mostradores, calle con vehículos y paisajes estilizados.
- **Apilamiento con física visual:** El personaje carga torres dobles de paquetes en la espalda que se balancean de forma orgánica según la velocidad y los giros.
- **Ciclo Tycoon completo:**
  1. Recoge paquetes en la cinta del almacén.
  2. Abastece el mostrador principal y desbloquea el **Auto-Servicio (Drive-Thru)** donde llegan vehículos a comprar.
  3. Recoge los fajos de billetes verdes en 3D que se apilan en las zonas de cobro.
  4. Desbloquea nuevas zonas con candado 3D (Auto-Servicio, Mostrador VIP y Robot Ayudante Automático) y mejora tu capacidad, velocidad y producción.
- **Audio Procedural (Web Audio API):** Efectos de sonido generados en tiempo real sin depender de archivos `.mp3` externos, con botón de silencio.
- **Guardado automático:** Progreso almacenado en `localStorage` con opción para reiniciar partida desde el menú de pausa.
- **Multiplataforma:** Controles con teclado (`WASD` / `Flechas` + rueda de zoom) y joystick táctil automático en dispositivos móviles.

## Estructura de archivos

```text
├── index.html       # Documento principal y capas de interfaz (HUD, inicio, pausa)
├── css/
│   └── styles.css   # Estilos responsivos y joystick táctil
├── js/
│   ├── audio.js     # Síntesis de sonido procedural con Web Audio API
│   └── game.js      # Motor 3D Three.js, lógica de juego, IA y persistencia
└── README.md        # Documentación del proyecto
```

## Cómo jugar o desplegar en GitHub Pages

1. **En local:** Abre directamente `index.html` en cualquier navegador moderno (Chrome, Firefox, Edge, Safari). No requiere servidor local gracias a la carga directa de scripts.
2. **En GitHub Pages:**
   - Sube todos los archivos a la raíz de tu repositorio en GitHub.
   - Ve a **Settings → Pages**.
   - En **Source**, selecciona la rama `main` y la carpeta `/ (root)` y guarda.
   - Tu juego quedará publicado en `https://<tu-usuario>.github.io/<tu-repositorio>/`.
