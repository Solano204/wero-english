# Fixes visuales hechos sin probar en el teléfono

Los 8 fixes visuales de `fixes_wero.zip` (11 dic 2026) se trabajaron sin instalar el APK. Aquí va qué se decidió
en cada uno, para revisarlo cuando se instale. El comportamiento que quedó lo comprueba `npm run check:fixes-ui`.
Lo que este archivo agrega es el porqué.

**Sin registro** quiere decir que una sesión anterior (22 dic) hizo el fix y solo dejó el resultado en
`check-fixes-ui.mjs`, sin anotar qué alternativas había ni por qué se eligió esa.

| Fix | Qué se ve en el APK | Decisión | Estado |
|---|---|---|---|
| 02 | Onboarding de avisos | Una sola pregunta, «cuántas» (pocas 2 / normal 4 / muchas 8), sin horario. El horario se queda en Ajustes. «Pregunta X de N» y los segmentos de la barra salen de la misma lista. | Hecho, **sin registro** |
| 03 | Banda clara detrás del texto | Pendiente. Ver abajo. | **Investigado, sin cambiar** |
| 09 | La barra de pestañas tapa el contenido | El hueco de la barra va al final del estilo de `Screen`, así que ninguna pantalla lo puede pisar con su propio `paddingBottom`. | Hecho, **sin registro** |
| 10 | Celda del nivel actual encimada | La celda actual mide lo mismo que las demás (sin escala) y su anillo es fijo, por dentro. | Hecho, **sin registro** |
| 13 | Tarjeta de resultado de Caída | Tarjeta al centro con el fondo atenuado, igual al acertar que al fallar. | Hecho, **sin registro** |
| 14 | Filas de Juegos / Oír y hablar ilegibles | Sin foto en las filas; el dato va dentro del flujo del texto. | Hecho, **sin registro** |
| 18 | Tarjetas con borde de color y fondo beige | Ninguna tarjeta lleva barra lateral de color ni fondo beige; el significado pasa al encabezado. | Hecho, **sin registro** |
| 21 | Aventura: la respuesta | La respuesta suena sola al elegir y sale justo debajo de la opción elegida. | Hecho, **sin registro** |

El 06 (marco cuadrado de Estudio) también está hecho y en `check-fixes-ui`, pero no es de los 8: sale de medir el AAB.

## 03 — Banda clara detrás del texto (23 dic)

**No se localizó en el código.** Lo que se revisó y se descartó:

- **No es un esqueleto que se queda montado.** La pantalla de la meta diaria (`PasoMeta`) no usa esqueleto, y los
  huesos (`shared/ui/esqueleto/Hueso.tsx`) tienen esquinas redondeadas; la banda las tiene rectas. `Carga` y
  `ProveedorEsqueleto` desmontan el esqueleto (con `exiting`), no lo dejan transparente.
- **Ningún `Text` de las tres pantallas citadas tiene fondo.** Revisados `PasoMeta` (meta diaria), `OptionButton`
  («¿Qué significa?») y `Button` / `AudioButton` («Lento»).
- **No hay estilo global de texto:** ni `defaultProps`, ni parches de node_modules, ni `textViewStyle` en los
  estilos nativos de Android.
- **El fondo de `Screen`** son dos degradados (vertical y diagonal); ninguno da una franja horizontal.

Lo que sí tienen en común las tres pantallas: la banda coincide con el **rectángulo del propio `Text`** (en
`OptionButton` el texto ocupa de su margen izquierdo a la orilla derecha), sobre una superficie translúcida
(`cardVidrio`, blanco al 72 %, o `accentSoft`) dentro de un padre con sombra (`elevation` en Android).

Hipótesis pendientes de confirmar en el teléfono, de la más rápida a la más cara:

1. **«Depurar sobreescritura de GPU» o «Mostrar límites de diseño»** encendido en Opciones de desarrollador del POCO.
   Pinta exactamente el rectángulo de cada vista, en toda la app y con esquinas rectas. Se descarta en 10 segundos.
2. **Un artefacto de Android** al dibujar texto sobre un fondo translúcido dentro de una vista con `elevation`.
   Se confirma quitando la sombra o haciendo opaco el fondo de una sola tarjeta y comparando.

Hasta confirmar cuál es, no se cambió nada.
