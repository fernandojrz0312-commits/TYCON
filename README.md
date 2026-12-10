# SuperMart LEGO Tycoon 3D

Videojuego web 3D en perspectiva isométrica desarrollado con **HTML5**, **CSS3**, **JavaScript** y **Three.js**, listo para ejecutarse directamente en local o desplegarse en **GitHub Pages** sin backend ni dependencias rotas.

## Novedades y Mecánicas Principales

1. **Personajes y NPCs estilo Minifigura LEGO:**
   - Cabeza cilíndrica amarilla con textura procedural dibujada en `<canvas>` (ojos expresivos con brillo y sonrisa clásica) y **stud superior**.
   - Brazos articulados, manos en forma de C y animación fluida al caminar.
   - Bodega trasera, cinta de suministro y pilas de carga alineadas en cuadrícula limpia.

2. **Contratación de Personal y Regla de Atención Obligatoria:**
   - **Regla clave:** Ningún mostrador ni ventanilla puede concretar ventas si no hay alguien en el puesto **`ATENDER`** (ya sea el jugador o un cajero contratado).
   - Si un cliente o vehículo espera sin personal en caja, aparece la alerta **`⚠️ FALTA PERSONAL`** sobre el mostrador.
   - Contrata hasta **5 empleados** con IA propia (Cajero Mostrador 1, Reponedor de Almacén, Cajero Auto-Servicio, Cajero Mostrador VIP y Reponedor Express).

3. **Centro de Gestión por Pestañas:**
   - Organizado en **Jugador**, **Tienda** y **Personal**, mostrando el efecto **Actual → Siguiente nivel** y costo dinámico de cada mejora o contratación.

4. **10 Niveles de Progresión + Modo Maestro:**
   - Barra de nivel superior con metas de ventas e ingresos acumulados, resumen de recompensas al subir de nivel, Auto-Servicio con vehículos en la calle, Mostrador Gourmet VIP y guardado automático en `localStorage`.

## Estructura del Proyecto

```text
├── index.html       # Estructura principal, HUD, barra de nivel y modales
├── css/
│   └── styles.css   # Estilos responsivos, pestañas de gestión y joystick táctil
├── js/
│   ├── audio.js     # Síntesis de sonido procedural con Web Audio API
│   └── game.js      # Motor 3D Three.js, personajes LEGO, IA de personal y 10 niveles
└── README.md        # Documentación y guía de despliegue
```

## Despliegue en GitHub Pages

1. Sube todos los archivos de este repositorio a la rama `main` en GitHub.
2. Entra en **Settings → Pages**.
3. Selecciona `Deploy from a branch`, rama `main` y carpeta `/ (root)`.
4. Abre la URL pública generada por GitHub Pages para jugar en escritorio o dispositivo móvil.
