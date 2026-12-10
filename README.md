# SuperMart LEGO Tycoon 3D

Juego 3D estilo **Casual Tycoon / Minifigura LEGO** construido con **Three.js** y módulos ES nativos, listo para desplegar en **GitHub Pages** sin backend ni dependencias externas.

## Estructura del Proyecto

```text
├── index.html       # Estructura principal, importmap de Three.js y HUD minimalista
├── css/
│   └── styles.css   # Estilos glassmorphism limpios, joystick táctil y progreso circular
├── js/
│   ├── audio.js     # Motor de efectos de sonido procedurales con Web Audio API
│   └── game.js      # Escena 3D, modelos casuales, IA de clientes/personal y casillas en el suelo
└── README.md        # Documentación del proyecto
```

## Características Principales

- **Estética Cálida y Abierta:** Piso interior de madera clara (`#cfa980`), muros bajos color terracota (`#c95b49`) que nunca bloquean la vista isométrica, cerca de madera azul (`#3b78b8`) para el almacén, árboles low-poly redondeados y carretera diagonal con autos amarillos.
- **Pasillos 100% Despejados y Casillas Seguras:** Todas las casillas de mejora, contratación y expansión se ubican en los bordes, esquinas y patio lateral, con **retardo de activación de 0.7 segundos** y anillo circular de progreso para evitar compras accidentales al correr.
- **Gestión 100% en el Suelo:** Sin paneles laterales ni menús intrusivos; cada mostrador y ventanilla requiere atención física del jugador o de un cajero contratado (`ATENDIENDO` / `SIN CAJERO`).
- **Guardado Automático:** Progreso continuo persistido en `localStorage` con opción de reinicio desde el HUD.

## Despliegue en GitHub Pages

1. Sube todos los archivos manteniendo la estructura de carpetas (`index.html`, `css/`, `js/`, `README.md`) a la rama `main` de tu repositorio.
2. En GitHub, ve a **Settings → Pages**.
3. En **Source**, selecciona **Deploy from a branch**, elige `main` y carpeta `/ (root)`, y guarda.
