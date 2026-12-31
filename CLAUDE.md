# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Mapa 3D interactivo de las 16 regiones de Chile y su fauna. Sitio estático en JavaScript puro: sin `package.json`, sin build, sin linter y sin suite de tests. Textos de la interfaz, comentarios y documentación van en español.

## Comandos

```bash
python3 -m http.server 8000     # servir en local; con file:// no funciona (módulos ES + fetch de chile.svg)
./deploy.sh                     # PUBLICA: fuerza push a gh-pages y además hace commit + push de todo a main
```

`deploy.sh` reemplaza `__V__` por un timestamp en los `.html`/`.js` copiados a `dist/` para romper la caché. Todo import o `<script>` de un archivo propio debe llevar `?v=__V__`; en local el literal queda tal cual y no molesta.

Revisión visual de modelos: `http://localhost:8000/_test_animals.html` dibuja una hoja de contacto con todas las especies e informa en consola tiempo de construcción y triángulos. Una sola especie: `?k=puma&cols=1&cell=700`. También `view=0..3` (3/4, frente, perfil, atrás), `walk`, `act` y `t=<segundos>`.

## Arquitectura

- `data.js`: arreglo global `R`, de norte a sur. **El orden importa**: `scene3d.js` indexa por posición el clima (`WEATHER_BY_REGION`) y el color del mar (`SEA`). `modelo.kind` elige la especie 3D y `modelo.nombre` debe coincidir con un `nombre` de `animales` de la misma región.
- `script.js` (script clásico): estado de la región activa e interfaz. `goTo(idx)` es la única vía para cambiar de región; todo (flechas, rueda, gestos, minimapa, lista, `#CL-XX`) pasa por ahí. La página no hace scroll.
- `scene3d.js` (módulo): cámara, mar, clima, fauna y gestos sobre el canvas. Se comunica con `script.js` solo mediante `window.Chile3D` (`setup`, `setActiveRegion`, `setPaused`) y los callbacks de `setup`. La interfaz debe seguir funcionando si WebGL falla.
- `terrain.js`: convierte `chile.svg` en relieve. Corta cada región en celdas de 1 unidad, aplica un campo de alturas procedural con hitos reales en lon/lat (`VOLCANOES`, `LAKES`), colores por latitud (`BIOMES`) y vegetación fundida en la misma malla. Los `id` de los `<path>` son códigos ISO 3166-2 y el SVG es Mercator; `lonLatToXZ` convierte coordenadas. Ejes: +X este, +Z sur, +Y arriba.
- `animals3d.js`: cada especie son cápsulas y elipsoides fundidos en un SDF que se convierte en una malla con esqueleto. Las especies nuevas se agregan a `SPECIES` usando las plantillas `camelid`, `fox`, `cat`, `deer` o `quadruped`. Huesos terminados en `L` crean su espejo `R`; `decal` y `paint` solo cambian color. Frente +Z, pies en y = 0.

## Rendimiento (el objetivo son teléfonos)

- No hay sombras en tiempo real: la luz del terreno está horneada en los colores de vértice (`MeshBasicMaterial`). Las luces de la escena solo afectan a los animales.
- Una draw call por región y una por animal. El clima se anima en el vertex shader, no en la CPU.
- Los modelos se construyen al visitar la región y se guardan en caché; la siguiente se precarga en tiempo muerto.
- En pantallas táctiles el bucle baja a 30 fps con la cámara quieta (`S.moving`) y se pausa con un diálogo abierto. `adaptQuality` reduce la resolución si no se sostiene el ritmo.
- En los bucles del SDF y del relieve usar `Math.sqrt`, no `Math.hypot`: la diferencia es grande.

## Interfaz

- Móvil primero: mapa arriba, ficha abajo. Desde 900px la ficha es una columna izquierda.
- La ficha debe medir lo mismo en todas las regiones; si cambia de alto, el canvas se redimensiona y el mapa salta.
- La paleta (`:root` en `styles.css`) sale del afiche `chile or.png`, que pesa 1,6 MB y solo usa el README; la página carga las versiones livianas de `img/ui/`.
- En el canvas, los toques se resuelven en `click`, no en `pointerup`: si se abre un diálogo antes, el `click` posterior lo cierra.

`docs/` contiene fichas de referencia por especie (`fauna-catalogo.md`) y de comportamiento (`fauna-fsm.json`); el código no las lee.
