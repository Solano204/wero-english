# ESTADO-JEFE — lista de trabajo en modo autónomo (24 dic 2026)

Rama `rediseno-claro`, carpeta `wero-app-rediseno`. Una sola sesión escribe. Este archivo se actualiza al cerrar
cada tarea; si la sesión se queda sin contexto, la siguiente lo lee y sigue desde aquí.

## Reglas que no cambian

- Sin commit y sin build hasta que Javier lo pida. Nunca `verificar` y build a la vez.
- Parar y preguntar: borrar en R2 o `assets/aud`, gastar dinero, commit, build, cualquier cosa irreversible.
- Nunca: tocar `main` ni `frases-nuevas`, llave de IA dentro del APK, personajes famosos, pedir secretos en el chat.
- Nunca editar un check para que pase. Si la especificación cambió a propósito: actualizarlo y volver a romperlo.
- Cada tarea: check por conducta (romperlo de varias maneras, y reescritura equivalente que no truene) y
  `npm run verificar` al cerrar.
- Subagentes solo de lectura. El código lo escribe la sesión, una tarea a la vez.

## Antes de la lista (hecho, sin commit)

- Borrados los fonemas /ɪə/, /ɛə/, /ʊə/ (`fon_018/019/020`): datos, 39 audios de `assets/aud/fon`, 3 imágenes
  locales, 42 objetos de R2, 4 pares de `confusiones_voz.json`. `total_fonemas` 53 → 50.
  Respaldo: `C:\Users\GAMER\Downloads\wero-v7\respaldo_borrado_3_fonemas_24dic\`.
- `scripts/importar-fonemas.mjs` ignora los tres símbolos retirados.
- Checks nuevos, ya en `package.json`: `check:medio-en-v2` (acepta `--vivo`), `check:contador-fonemas`,
  `check:medios-huerfanos`; pieza común `scripts/lib/hogarMedios.mjs`.
- Pendiente de este bloque: `npm run verificar` completo y commit (lo decide Javier).

## La lista

| # | Tarea | Estado |
|---|---|---|
| 1 | Hablar con Wero (voz IA) no funciona: diagnosticar el punto exacto y arreglar | código hecho; FALTA build + prueba real en el POCO (pedir permiso: build y gasto) |
| 2 | Conectar los 359 clips del shadowing | BLOQUEADA: 232 ya conectados; 127 esperan oído de Javier |
| 3 | Borrar la sección de Lecturas completa (respaldo antes; visto bueno antes de borrar en R2) | repo hecho; FALTA R2 (visto bueno) |
| 4 | Clips: subtítulos siguen la barra; mover la barra no regresa a cero | código y check hechos; falta verlo en el POCO |
| 5 | Hablar: texto parcial pegado; "sonó claro / no te oí" no contradice el resultado | código y check hechos; falta verlo en el POCO |
| 6 | Aventura: al elegir, las otras dos opciones desaparecen; antes de repetir, el usuario oye | código y check hechos; falta verlo en el POCO |
| 7 | Hablar: tarjeta blanca dentro de la tarjeta grande | NO LOCALIZADA: falta captura de Javier |
| 8 | Estudiar: la cuarta opción se corta abajo | código hecho SIN check (es de pixeles); falta captura en el POCO |
| 9 | Las 7 pruebas de `check-fixes-ui` que leen texto → por conducta con `montar.mjs` | SIN EMPEZAR |

## Bitácora por tarea

(se llena al cerrar cada una: qué quedó hecho, archivos, qué falta, decisiones)

### 1 · Voz IA — código hecho, sin probar en teléfono

**Punto exacto de la falla:** no era permiso, llave ni respuesta. La app no tenía cliente: `workerUrl` vacío y
`abrirConversacion` devolvía siempre `no_disponible`. El Worker sí vive (`/voz/saldo` y `/voz` → 401 sin token).

**Hecho:**
- `modules/wero-voz-audio/` (nuevo, Kotlin): micrófono PCM 16 kHz y altavoz PCM 24 kHz en modo de llamada
  (cancelación de eco), eventos `audio`, `reproducir`, `vaciar`, `detener`. NO SE HA COMPILADO NUNCA.
- `src/domain/vozEnVivo.ts` (nuevo): protocolo puro (qué se manda, qué significa lo que llega, errores).
- `src/services/conversacionVoz.ts`: sesión real. Orden: token fresco de Google (`iniciarSesionAutomatica`) →
  `/voz/saldo` → permiso de micrófono → socket `wss://…/voz` con `Authorization: Bearer` → espera `setupComplete`
  → abre micrófono. Las piezas externas se inyectan (`PiezasVoz`) para poder probar.
- `src/config/voz.ts`: `workerUrl`, `tasaMicrofonoHz`, `tasaVozHz`, `esperaConexionSeg`.
- Hook y pantalla: consentimiento de micrófono antes de abrir, avisos de error, saldo alineado con el Worker
  (`conSaldoServidor`) al entrar, al abrir y al terminar.
- `scripts/check-voz-en-vivo.mjs` (16 pruebas; 20 roturas truenan, 4 reescrituras pasan), en `package.json`.
- `scripts/check-conversacion.mjs`: la prueba "sin transporte real / workerUrl vacío" se actualizó a propósito
  (la especificación cambió: ya hay Worker).

**Falta (requiere permiso de Javier):**
1. Build release (hay código nativo nuevo; puede fallar al compilar el Kotlin: revisar primero ese error).
2. Prueba real en el POCO con `werotestaplicacion`: gasta de su prueba de 5 minutos (≈0.06 USD/min).
   Qué mirar: que conecte, que se oiga a Wero, que no se interrumpa solo (eco), que colgar corte, que el saldo baje.

**Riesgos sin confirmar:**
- El `setup` del Worker no pide `responseModalities: ["AUDIO"]`; si el modelo contesta solo texto, no se oirá nada
  y hay que tocar el Worker (deploy es de Javier).
- El mensaje de micrófono usa `realtimeInput.audio`; si el modelo esperara `mediaChunks`, no escucharía.
- Mensajes de tiempo/errores del socket en release: el motivo del rechazo sale del texto del error de OkHttp.
- Texto legal del consentimiento de micrófono: revisar que cubra que el audio va al modelo de IA.
- Con varias cuentas de Google en el teléfono, `iniciarSesionAutomatica` podría devolver otra cuenta que la de la app.

`npm run verificar` tras la tarea 1: 73 de 73 en verde (24 dic, incluye el borrado de fonemas y los checks nuevos).

### 2 · Clips del shadowing — bloqueada, no es de código

La fuente (`~/Downloads/WERO-SHADOWING/shadowing`, 24 JSON) trae 359 clips. `scripts/build-clips.mjs` deja fuera los
que tienen `revisar: true`: 127 clips, 192 líneas con el inglés mal transcrito (lista con id y segundo en
`~/Downloads/WERO-SHADOWING/REPORTE.md`, sección "Lineas que siguen marcadas"). Los otros 232 ya están en
`assets/data/clips.json` y en la pantalla Clips. Corregir esas líneas exige oírlas: es trabajo de Javier. Al
corregir el origen: `npm run build:clips`. Decisión abierta para Javier: oírlas, o meter esos clips sin las líneas
dudosas (cambia el contenido del clip), o dejarlos fuera.

### 3 · Lecturas — quitada del repo; FALTA borrar en R2 (pedir visto bueno) y `verificar`

Respaldo: `C:\Users\GAMER\Downloads\wero-v7\respaldo_borrado_lecturas_24dic\` (29 MB): `repo/` (51 archivos:
feature, dominio, tipos, datos, check, portada, 29 audios locales), `datos/` (manifiestos como estaban),
`r2/` (58 objetos, verificados con `rclone check`), `cambios-sin-commit-antes.patch`, `commit-base.txt`.

**Borrado:** `src/features/lecturas/` (14), `src/domain/lectura.ts`, `src/domain/oraciones.ts`,
`src/types/lecturas.ts`, `assets/data/lecturas.json`, `assets/data/marcas_oraciones.json`,
`scripts/check-lecturas.mjs` (y su línea en `package.json`), `assets/_fuera_del_apk/aud/lec/` (29 mp3),
`assets/img/juegos/lecturas.webp`; 30 filas de `medios.json` (29 audios + portada), 1 de `orden.json`,
29 de `movidos.json`; la plantilla `not_desbloqueo` de `notificaciones.json`.

**Editado:** `RootNavigator.tsx`, `TabNavigator.tsx`, `types/rutas.ts` (rutas y `P-21`), `types/modos.ts`,
`shared/navegacion/modos.ts`, `iconosModo.ts`, `practicar/logic/hoy.ts`, `theme/portadas.ts`, `data/contenido.ts`,
`domain/horarioNotificaciones.ts`, `data/repos/estadisticas.ts` (fuera `getDominadasPorMundo`),
`data/repos/ajustes.ts` (fuera `leyendaLecturaVista`), `services/marcas.ts` (fuera las marcas de oración),
`BorrarScreen.tsx` (texto), y en scripts: `polly.mjs` (grupo Lecturas y `--marcas-oraciones`), `verify.mjs`
(sección Lecturas), `check-data.mjs`, `check-media.mjs`, `check-perf.mjs`, `audit-diseno.mjs`,
`muestras-audio.mjs`. `check-practicar.mjs`: 16 → 15 destinos (excepción autorizada; vuelto a romper: destino
repetido y destino faltante truenan).

**Falta:**
- Borrar en R2 los 58 objetos (`aud/lec/` 29 y `aud/v2/lec/` 29) — ESPERA EL VISTO BUENO DE JAVIER. Después quitar
  esas 58 líneas de `scripts/r2-inventario.txt` y correr `node scripts/check-medio-en-v2.mjs --vivo`.
- Decisiones de Javier: (a) `src/features/cuenta/legal/textos.ts` aún dice "lecturas" en dos frases (viene del repo
  legal, no se tocó); (b) `TipoDesbloqueo` conserva el valor `'lectura'` por si hay filas viejas en `desbloqueo`
  (sin migración); (c) el logro "Lectura" se queda.
- No se escribió un check nuevo: lo vigilan tsc, `check:practicar`, `check:medio-en-v2` y `check:medios-huerfanos`.

### 4 · Clips — hecho, sin ver en teléfono

`paginaYoutube.ts`: fuera `playerVars.end` y fuera el `seekTo(clip.inicio)`. Ahora: arranca en `inicio`; se pausa UNA
vez cuando la reproducción cruza `fin` sola (paso < 2 s desde dentro del clip); un salto de la barra nunca se pelea;
si la barra vuelve a caer antes de `fin`, el corte vuelve a valer. `src/domain/clips.ts`: `lineaDelClip` (fuera de
[inicio, fin) → ninguna línea). `useClip.ts` lo usa. `check-clips.mjs`: la prueba "pausa en fin y repite desde el
inicio" se reescribió a propósito (especificación nueva: plan `02-ARREGLAR/1`); 4 pruebas nuevas; 11 roturas truenan,
3 reescrituras pasan. Sin confirmar en release: que los mensajes de tiempo lleguen con el video en pausa.

### 5 · Hablar — hecho, sin ver en teléfono

`src/domain/hablar.ts`: `oidoFinal` (final del reconocedor o, si no hubo, el último parcial) y `veredictoHablar`
(título y «Oí» del mismo intento; nuevo estado "No te oí"). `HablarScreen.tsx`: el último parcial va en un ref (antes
se leía uno viejo del cierre, siempre vacío), el parcial se limpia al terminar y solo se pinta mientras se escucha;
la tarjeta sale de `ResultadoHablar`. `check-hablar.mjs`: 2 pruebas nuevas de dominio; 5 roturas truenan, 1
reescritura pasa. El cableado de la pantalla NO tiene check (se quitó uno que leía el texto del archivo).

### 6 · Aventura — hecho, sin ver en teléfono

`OpcionesNodo.tsx`: al elegir solo queda la elegida y, debajo, la respuesta. `useAventura.ts`: `oirYRepetir` (al
llegar "tu turno" suena sola la frase elegida, `opcion.audio`; estado `oyendo`; las repeticiones esperan).
`BloqueShadowing.tsx`: props `audio` y `oyendo`, botón "Escuchar la frase" solo si el audio existe y está en el
teléfono (`useHayMedio`). `check-fixes-ui.mjs`: dos afirmaciones de la prueba 21 actualizadas a propósito (plan
`02-ARREGLAR/3-A`) y dos pruebas nuevas; 10 roturas truenan, 2 reescrituras pasan.

### 8 · Estudiar — hecho, sin check

`StudyScreen.tsx`: `<Screen padded={false} style={styles.pantalla}>` con `paddingBottom: space.sm`. Hay que verlo en
el POCO con una tarjeta de cuatro opciones (antes se cortaba ~65 px).

### 7 y 8 · Lo visto en el POCO (antes de los arreglos)

- **8 Estudiar (confirmado con captura):** la cuarta opción se corta ~65 px. No es el scroll: `Screen` reserva abajo
  `space.xxxl` (48 dp) aunque Estudiar no tiene pestañas ni pie, y esa franja queda vacía. Arreglo pensado:
  `StudyScreen` pasa `style` con `paddingBottom` chico a su `<Screen padded={false}>` (línea ~98; fuera de las
  pestañas `Screen` lo permite). Con eso caben las cuatro en el POCO; en pantallas más bajas sigue el scroll.
- **7 Hablar "tarjeta blanca dentro de la tarjeta grande": NO LOCALIZADA.** En las vistas Voz y Transcripción no hay
  tarjeta anidada a la vista. Puede ser la tarjeta del resultado (`resultadoCard`, solo sale después de hablar) o
  el disco blanco del micrófono. Hace falta una captura de Javier señalándola. No está en `02-ARREGLAR`.
- Aparte: en la barra de pestañas, la píldora de "Hablar" seleccionada muestra una raya vertical (visto en captura).

### Diagnósticos ya hechos para tareas que siguen (sin código todavía)

- **4 Clips:** en `paginaYoutube.ts`, tras llegar a `fin` (o al estado 0 de YouTube) queda `terminado = true`; el
  siguiente "reproduce" (estado 1) hace `seekTo(clip.inicio)` aunque la persona haya movido la barra a otro punto del
  clip. Arreglo pensado: al reproducir, si `terminado` y el tiempo actual cae dentro de [inicio, fin) → quedarse ahí;
  si cae fuera → ir a `inicio`. En el reloj de 250 ms, si el tiempo vuelve a caer dentro, `terminado = false`. Mantener
  `playerVars.end` (lo afirma `check-clips.mjs`). App: fuera de [inicio, fin) ninguna línea activa.
  `check-clips.mjs` ya corre la página en un `vm` con un YT falso (`correrPagina`): extender ahí.
- **5 Hablar:** `HablarScreen.tsx`: `parcial` nunca se limpia al terminar de escuchar (se queda «pegado»), y
  `mejor = res.alternativas[0]?.texto ?? (parcial || null)` lee un `parcial` viejo del cierre (siempre ''): sin
  alternativas el intento se guarda como "no se oyó nada" mientras en pantalla sigue el texto parcial → contradicción.
  Arreglo pensado: último parcial en un ref / reductor puro en `src/domain`, limpiar al terminar, y que tarjeta y
  chat salgan del mismo intento.
- **6 Aventura:** `OpcionesNodo.tsx` pinta las tres opciones siempre (las no elegidas quedan `dimmed`): al elegir,
  pintar solo la elegida. La prueba 21 de `check-fixes-ui.mjs` monta esa pantalla: puede afirmar lo viejo. Lo de "oír
  antes de repetir" está en `BloqueShadowing.tsx` y `useAventura.ts` (sin leer aún).

### Estado (24 dic 2026, ~15:30) — después del primer build y de probar en el POCO

**Commits hechos (sin tag, sin push):** `ebbab` fonemas · `82f5c` checks de medios · `fe454` voz · `bf108` clips ·
`2d4c9` hablar · `8aea6` aventura · `be597` estudio · `ec12c` lecturas · `87ab8` docs.

**R2:** borrados los 58 objetos de Lecturas (lista en `respaldo_borrado_lecturas_24dic/lista-r2.txt`); foto
actualizada (50,622 líneas) y `check-medio-en-v2.mjs --vivo` en verde.

**Worker de voz:** vivo y configurado (`/voz/saldo` sin token → 401 `no_autorizado`).

**Build 1 (13 min 40 s):** el módulo Kotlin `wero-voz-audio` compiló a la primera.

**Visto en el POCO con el build 1:**
- Aventura: BIEN. Al elegir quedan la opción y la respuesta; después suenan dos audios seguidos (respuesta y frase)
  y hay botón "Escuchar la frase".
- Hablar: BIEN. Una sola tarjeta ("Inténtalo otra vez / Oí: «…»" y "No te oí" en silencio), sin parcial pegado.
- Clips: los subtítulos siguen los saltos DENTRO de la escena y el video nunca se regresa. PERO fuera de la escena la
  lista se quedaba quieta con líneas viejas: Javier lo vio como "no siguen al video". Corregido en el build 2: fuera
  de la escena sale un aviso y el botón "Volver a la escena" (`VOLVER_AL_CLIP`, `fueraDelClip`).
- Estudiar: la cuarta opción ya se lee, pero su borde inferior aún se recortaba unos px. Ajustado en el build 2
  (`pantalla.paddingBottom: 0`, `body.paddingBottom: space.sm`, `options.paddingBottom`).
- Voz: la pantalla abre, muestra "Te quedan 5 minutos" y el botón queda activo (el módulo nativo carga). DEFECTO
  encontrado: al abrir la pantalla saltaba el selector de cuentas de Google, porque `iniciarSesionAutomatica` no es
  silencioso con varias cuentas en el teléfono. Corregido en el build 2: ya no se pide token al abrir; solo al tocar
  "Hablar", y el token tiene que ser de la cuenta con la que se entró (`google_sub`), si no → `otra_cuenta`.
  `saldoServidor` solo usa el token de la conversación recién hecha.

**NO SE PROBÓ una conversación de voz real.** La app está con la cuenta personal de Javier y `werotestaplicacion`
no aparece en las cuentas de Google del teléfono. Sin esa cuenta en el teléfono no se puede; no se usó la de Javier.

**Cuidado con el teléfono:** deslizar sobre la hoja de cuentas de Google elige una cuenta. Pasó una vez (volvió a
entrar la de Javier, la misma de antes). No deslizar ahí: cerrar con Atrás.

**Build 2 (6 min 49 s) instalado y visto en el POCO (24 dic, ~15:10):**
- Voz: la pantalla abre SIN selector de cuentas. Mostró "Te quedan 2 minutos" (antes 5) en la cuenta de Javier: la
  sesión no abrió ninguna conversación, así que o Javier la probó él mismo o hay algo que revisar. PREGUNTARLE.
- Clips: fuera de la escena sale el aviso y "Volver a la escena" regresa el video con sus subtítulos. BIEN.
- Estudiar: con frase y opciones de un renglón caben las cuatro. Con frase de dos renglones + IPA de dos + una opción
  de dos renglones, la cuarta sigue quedando abajo (hay que deslizar). Arreglo propuesto: que el marco de la imagen
  se achique cuando el contenido es largo (hoy es fijo: 22 % del alto). La prueba 06 de `check-fixes-ui` afirma esa
  línea de texto: convertirla a conducta primero.
- `npm run verificar`: 72 de 72 en verde con las correcciones.

**Pendiente:** conversación de voz real (falta `werotestaplicacion` en el teléfono); tarea 9 (hecha la 09; faltan
02, 06, 10, 13, 14, 18); Estudiar con tarjetas largas; tarea 7 (captura); tarea 2 (oídos de Javier); tag cuando
Javier lo vea todo.

### Tanda de la tarde (24 dic 2026, ~16:45)

**Reglas nuevas de Javier:** no tocar las cuentas de Google del teléfono ni cerrar sesión en la app; la prueba de voz
la hace él.

**1 · Los 3 minutos (solo lectura, sin tocar nada):**
- El Worker cobra por TIEMPO DE CONEXIÓN, no por habla: desde que acepta el socket (`unir`, `inicio = Date.now()`),
  cada 10 s y al cerrar. Abrir la pantalla o consultar `/voz/saldo` no cobra. Una conversación en silencio sí.
- Cobra de más ~10 %: cada tramo de ~10.00x s pasa por `Math.ceil` en `cobrar` (cuenta.ts) y se vuelve 11 s.
- Un intento fallido también cobra: si el modelo acepta el socket pero nunca dice "listo", la app se rinde a los 12 s
  y esos ~12 s se cobran.
- La app descuenta en local solo en estado `hablando`. Con el build 1, al abrir la pantalla se pedía el saldo al
  Worker y el número local se alineaba con el del servidor: si Javier eligió su cuenta en el selector, el "2 minutos"
  es lo que el Worker ya tenía apuntado para su cuenta (pruebas anteriores), no un cobro nuevo.
- No hay ningún camino que cobre sin un socket abierto. Falta la respuesta de Javier (¿habló él?).

**2 · Estudiar, tarjetas largas — HECHO y visto en el POCO.** `src/domain/marcoEstudio.ts`
(`altoImagenQueCabe`, mínimo 72 dp) y `src/features/estudio/hooks/useMarcoQueCabe.ts`: la tarjeta mide instrucción,
frase y opciones, y el marco cede lo justo. `check:estudio-marco` (monta la tarjeta real; corta, larga, larguísima,
teléfono chico; 9 roturas truenan, 2 reescrituras pasan). En el POCO: tarjeta con frase de dos renglones y opción de
dos → marco más chico y las cuatro opciones completas. Tropiezos: `check:distractores` lee el texto de la tarjeta y
tronó por una etiqueta (no se editó: la medición se movió a un contenedor); `check:perf` limita el archivo a 400
líneas (la medición se sacó a un hook).

**3 · Tarea 9 — HECHA.** 02, 09, 10, 13, 14 por conducta en `check-fixes-ui.mjs`; 06 vive en `check:estudio-marco`;
18: la nota montada ahí y la secuencia de errores en `check:error-escena` (194 errores). Queda UNA regla leyendo
código a propósito (ningún archivo dibuja barra lateral). Se quitaron sin reemplazo las dos afirmaciones sobre el
texto de `PaginaFonema.tsx`. 11 roturas truenan, 3 reescrituras pasan. `montar.mjs` ganó más dobles de animación.

**4 · Ruta de administración del Worker — ESCRITA, SIN DESPLEGAR.** En `..\wero-voz-worker` (no es repo git; copia
previa en `C:\Users\GAMER\Downloads\wero-v7\respaldo_worker_voz_24dic\`): `src/admin.ts` nuevo,
`reponerPrueba` en `cuenta.ts`, rutas en `index.ts`, 5 pruebas nuevas (23 en verde, typecheck limpio).
- `GET /voz/admin/cuentas` → cuentas que pidieron hablar hace poco (`sub` y hora), para hallar el `sub`.
- `POST /voz/admin/reponer` con `{"sub":"…"}` → le devuelve la prueba de 5 minutos (409 si tiene conversación abierta).
- Las dos piden `Authorization: Bearer <ADMIN_TOKEN>`; sin el secreto, o con uno de menos de 32 caracteres, responden
  404 como si no existieran. Para activarlas: `wrangler secret put ADMIN_TOKEN` y `wrangler deploy` (de Javier).
- Dato nuevo que guarda: las últimas 100 cuentas (`sub`) que pidieron hablar, con su hora.

**Estado:** `verificar` 73 de 73 en verde. Commits: `f8e63` estudio, `78ff5` checks. Build 3 (4 min 11 s) instalado.

**Pendiente:** conversación de voz real (la hace Javier); decidir si se corrige el cobro de más del Worker; tarea 7
(captura); tarea 2 (oídos); textos legales; tag cuando Javier lo vea todo.

### Tanda de la noche (24 dic 2026, ~17:25)

**Worker de voz, sin desplegar** (`..\wero-voz-worker`, no es repo git; copia anterior a todo en
`respaldo_worker_voz_24dic\`). 28 pruebas en verde, typecheck limpio; 9 roturas truenan, 2 reescrituras pasan.
- Cobro justo: `cobrar` ya no redondea hacia arriba (cobraba 11 s por cada 10).
- El reloj empieza cuando el modelo avisa `setupComplete` (`modeloListo`, `src/reloj.ts`): un intento fallido no
  cuesta. Si el modelo no avisa en `esperaListoSegundos` (20 s) la conexión se cierra con motivo `error`.
- Ruta de administración (`src/admin.ts`): `GET /voz/admin/cuentas`, `POST /voz/admin/reponer {"sub"}`, con
  `Authorization: Bearer <ADMIN_TOKEN>`; sin secreto (o de menos de 32 caracteres) responden 404.

**Comandos del deploy (los corre Javier, en este orden, dentro de `wero-voz-worker`):**
1. `npm test` y `npm run typecheck`
2. `npx wrangler secret put ADMIN_TOKEN` (pegar un secreto de 32+ caracteres; p. ej. el que da `openssl rand -hex 32`)
3. `npx wrangler deploy`
4. Probar: `curl -s https://wero-voz.carlosjosuelopezsolano98.workers.dev/voz/admin/cuentas -H "Authorization: Bearer $ADMIN"`
5. Reponer: `curl -s -X POST https://wero-voz.carlosjosuelopezsolano98.workers.dev/voz/admin/reponer -H "Authorization: Bearer $ADMIN" -H "content-type: application/json" -d '{"sub":"<el sub de la lista>"}'`

**Prueba 18:** repuesta por conducta la cobertura que se había quitado: en los 50 fonemas, «Cómo se hace» y «Qué sale
mal» van en tarjetas normales, sin fondo de aviso ni barra (3 roturas truenan, 1 reescritura pasa).

**Privacidad:** el aviso publicado (fecha 2026-12-23) NO cubre la conversación de voz con IA ni lo que guarda el
Worker (identificador de la cuenta, segundos usados y, nuevo, las últimas 100 cuentas con su hora). Además dice
"No le mandamos ningún dato tuyo" y "Wero no transfiere tus datos a nadie". Lo cambia Javier a mano.

**Ficha de fonema:** más contraste en el mapa de la boca (`MapaBoca.tsx`). Capturas antes y después en
`C:\Users\GAMER\Downloads\wero-v7\capturas_24dic\`.

**Estado:** `verificar` 73 de 73; build 4 (2 min 29 s) instalado; tag `v-24dic-tarde` en el último commit.
Sigue sin probarse una conversación de voz real (la hace Javier, después del deploy del Worker).

### Voz: tres defectos tras la primera conversación real (24 dic 2026, ~19:30)

Javier probó: la voz conecta, oye y contesta. Defectos: (1) se corta sola a los ~10 s, (2) pide elegir cuenta al tocar
Hablar, (3) la corrección no sale escrita.

**(1) El corte — CAUSA AÚN NO VISTA EN REGISTRO.** Lo que sí se sabe:
- No es saldo: la pantalla marcaba 4 minutos. El Worker desplegado era el de hoy (17:27).
- No es el reloj del Worker: la lógica se extrajo a `wero-voz-worker/src/conversacion.ts` y una prueba corre una
  plática sana de 90 s con reloj simulado sin que se corte (rota a propósito: truena).
- Quedan como sospechosos: que el modelo cierre su lado, o algo en la app (eco que interrumpe a Wero, la pantalla).
- Para verlo sin deducir: el Worker ahora escribe una línea por conversación al cerrar
  (`{"voz":"fin", motivo, origen: reloj|app|modelo, codigo, razon, abiertaSeg, hablandoSeg, cobradoSeg}`) y se lo
  manda a la app, que lo muestra bajo el aviso ("Detalle: modelo · 1011 · …"). Si la conversación NO se cierra y solo
  calla Wero, es eco/interrupción y hay que mirarlo en la app.
- Se grabó 20 min (`wrangler tail`, logcat, pantalla) pero Javier no llegó a probar en esa ventana.

**(2) Selector de cuentas — HECHO en código.** `iniciarSesionAutomatica` no es silencioso con varias cuentas. Ahora
el Worker da su propia sesión de voz (`POST /voz/sesion`, firmada con `SESION_SECRET`, 30 días) y la app la guarda por
cuenta (`src/services/sesionVoz.ts`, AsyncStorage) y la usa en silencio; también usa el token de la entrada reciente
(`src/services/tokenGoogle.ts`, solo memoria). A Google se le pregunta solo si no hay nada, y su token debe ser de la
cuenta con la que se entró. La PRIMERA vez tras instalar todavía sale el selector una vez.

**(3) Transcripción — HECHO en código.** El Worker nunca la pedía; ahora el setup pide `inputAudioTranscription` y
`outputAudioTranscription`. La app la lee (`texto`, `turno`), decodifica UTF-8 de verdad y la dibuja en
`ConversacionVozScreen` (FlatList; Tú a la derecha, Wero a la izquierda); se conserva al colgar.

**Pruebas:** Worker 38 en verde (10 roturas truenan, 2 reescrituras pasan; una rotura resultó ser un cambio sin
efecto). App `check:voz-en-vivo` 29 pruebas, una monta la pantalla real de punta a punta (16 roturas truenan, 2
reescrituras pasan). `verificar` 73 de 73. Commit `4cfad` (los tres temas van juntos: tocan los mismos archivos).
Build 5 instalado.

**Deploy del Worker (Javier), dentro de `wero-voz-worker`:**
1. `npm test` y `npm run typecheck`
2. `npx wrangler secret put SESION_SECRET` (secreto NUEVO de 32+ caracteres; distinto del de admin)
3. `npx wrangler deploy`

**Prueba después del deploy:** registros abiertos (tail + logcat + pantalla); Javier toca Hablar, elige su cuenta UNA
vez, conversa más de un minuto, cuelga y vuelve a tocar Hablar (ya no debe salir el selector).

### Voz: causa del corte VISTA EN REGISTRO y segunda ronda (24 dic 2026, ~21:00)

**Prueba de Javier tras el primer deploy (19:21):** transcripción BIEN ("you WENT" en pantalla); la segunda y tercera
vez no pidió cuenta; se cortó a los ~20 s con "Detalle: reloj".

**Línea del Worker (`wrangler tail`):**
`{"voz":"fin","motivo":"error","origen":"reloj","abiertaSeg":20,"hablandoSeg":null,"cobradoSeg":0}`
→ lo cerró la regla de "20 s sin que el modelo avise que está listo" (agregada hoy). El Worker nunca reconoció el
aviso: esperaba un `setupComplete` que pudiera leer y en producción el mensaje llega en otra forma (probablemente
Blob; queda registrado en `primerMensaje` de la siguiente línea de cierre). La prueba simulada no lo atrapó porque su
modelo falso entregaba ArrayBuffer.

**Arreglo (Worker, SIN DESPLEGAR):** "listo" = el primer mensaje del modelo, llegue como llegue
(`src/conversacion.ts`; se quitó `modeloListo`). Prueba nueva con texto, ArrayBuffer, Blob y un objeto opaco: 90 s sin
corte. Con el código que está en producción esa prueba truena; con el arreglo pasa. 38 pruebas en verde.

**Selector de cuentas, segunda vuelta (app, build 6 instalado, commit `4e99b`):**
- La sesión de voz se obtiene al iniciar sesión en la app (`src/services/canjeSesionVoz.ts`, llamado desde
  `useAuthStore`; módulo chico a propósito: `check:sesion-google` tronó cuando la tienda importaba el servicio entero).
- Para quien ya está dentro: token silencioso de la cuenta exacta por su correo, sin lista
  (`tokenDeCuenta` en `modules/wero-google-auth`: `GoogleSignIn.silentSignIn` con `setAccountName`; se verificó con
  `javap` que existe en play-services-base 18.5.0 / auth 21.1.1, que la app ya trae). La hoja de Android queda como
  último recurso. El token debe ser del `sub` con el que se entró.
- `check:voz-en-vivo` 32 pruebas (5 roturas nuevas truenan, 1 reescritura pasa). `verificar` 73 de 73.
- SIN PROBAR EN TELÉFONO: que `silentSignIn` de verdad no muestre nada en el POCO.

**Deploy pendiente (Javier), dentro de `wero-voz-worker`:** `npm test`, `npm run typecheck`, `npx wrangler deploy`
(no hay secretos nuevos).

**Prueba pendiente:** registros abiertos; conversación de más de un minuto; mirar que no salga selector.

### Voz: prueba tras el segundo deploy (24 dic 2026, 20:14) — EL CORTE QUEDÓ RESUELTO

Línea del Worker: `{"voz":"fin","motivo":"cerrada","origen":"app","codigo":1000,"abiertaSeg":271.2,
"hablandoSeg":270.99,"cobradoSeg":270.95,"primerMensaje":"Blob"}`
- La conversación duró 4 min 31 s sin cortarse; terminó porque se acabaron los minutos de la prueba (la app cerró
  al llegar a 0 y mostró "Se acabó tu prueba gratis").
- `primerMensaje: "Blob"` confirma la causa del corte anterior: el aviso del modelo llega como Blob.
- Cobro: 270.95 s cobrados por 270.99 s hablados (sin redondeo de más).
- No salió el selector de cuentas en ningún momento de esta prueba. Sin fallos en logcat.
- La cuenta de Javier quedó en 0 minutos: para otra prueba hay que reponerla con la ruta de administración.
- SIN PROBAR: colgar y volver a tocar "Hablar" (no se pudo: sin minutos), y el token silencioso por correo.

### Administración del Worker y segunda ronda de voz (24 dic 2026, ~22:00)

**Ruta de administración (404 en producción):** la ruta SÍ estaba conectada; el código viejo contestaba 404 tanto sin
secreto como con token equivocado. En `wrangler secret list` aparece un secreto cuyo NOMBRE es una cadena hexadecimal
de 64 caracteres: alguien pasó el valor donde va el nombre. Hay que borrarlo y poner un `ADMIN_TOKEN` nuevo (ese
valor quedó a la vista). Cambios (Worker, SIN DESPLEGAR): la puerta de entrada se sacó a `src/entrada.ts`
(`atender`), admin contesta 404 sin secreto / 503 secreto corto / 401 token equivocado, y se ignoran espacios y
saltos de línea alrededor del secreto. 6 pruebas de punta a punta por `atender`; reproducido con `wrangler dev` y un
secreto de mentira (`.dev.vars`, no se despliega). Worker: 45 pruebas en verde.

**Voz, app (commit `2cb22`, build 7 instalado, `verificar` 73 de 73):**
1. Último mensaje tapado: la lista termina arriba del botón y baja sola con cada texto (`LoDicho`).
2. Wero se calla a media frase: CAUSA SIN VER TODAVÍA. Se agregó la marca "Se interrumpió" en la frase cortada: si
   aparece justo cuando calla, es el modelo recibiendo una interrupción (eco o ruido). Falta una conversación real.
   El módulo nativo ya usa la fuente de llamada y cancelación de eco; si no basta, tocar la sensibilidad en el setup.
3. Correcciones: el modelo las reporta como dato con la herramienta `anotar_correccion` (setup del Worker,
   `CONFIG.herramientaCorreccion`); la app contesta cada llamada y pinta solo con dato. La paleta reserva el rojo para
   lenguaje explícito (`check:color` tronó con un rojo nuevo): error = ámbar `wrong` + ✕ + subrayado, sugerencia =
   azul `accent` + foco, bien = verde + palomita. DECISIÓN DE JAVIER: si quiere rojo, hay que cambiar esa regla.
   SIN PROBAR con el modelo real: que llame la herramienta. Si no la llama, hace falta una línea en sus instrucciones.
4. Historial: el texto de cada conversación (con correcciones) se guarda en el teléfono
   (`src/services/historialVoz.ts`, AsyncStorage, hasta 20 conversaciones), se ve bajo el aviso de "sin minutos" y se
   borra al borrar la cuenta o los datos (llave en `services/cuenta/borrado.ts`).
`check:voz-en-vivo`: 40 pruebas; 19 roturas truenan, 3 reescrituras pasan.

**Respuestas pendientes:**
- Cerrar sesión borra la sesión de voz del teléfono: SÍ. Borrar la cuenta: la borra del teléfono, pero NO la invalida
  en el Worker (sigue valiendo hasta que venza, 30 días; no hay lista de revocación).
- Respaldo de Android: la sesión de voz y el historial viven en AsyncStorage, que SÍ entra al respaldo (las reglas
  de `plugins/withRespaldo.js` solo excluyen grabaciones, medios y webview).
- Probar la petición silenciosa: borrar los datos de la app, entrar con la cuenta, y con el teléfono con varias
  cuentas tocar "Hablar" sin que salga selector. Requiere que Javier entre (elige cuenta al iniciar sesión).

**Deploy pendiente (Javier), en `wero-voz-worker`:** `npm test`, `npm run typecheck`,
`npx wrangler secret delete <el nombre hexadecimal>`, `npx wrangler secret put ADMIN_TOKEN` (valor nuevo),
`npx wrangler deploy`. Después reponer minutos con `/voz/admin/reponer`.

### Corrector aparte y cómo se ve la corrección (24 dic 2026, ~23:45)

Pedido de Javier tras ver 17 capturas: el modelo de voz se saltaba errores, una corrección cayó en otra burbuja
("Walk around."), subrayaba la frase entera, y dio el 988 de Estados Unidos ante una frase violenta.

- **Hecho antes, commit `41697`, build 9 instalado:** saldo alineado con el Worker al abrir; lista invertida (el último
  mensaje queda pegado arriba del botón). Falta que Javier lo vea en teléfono.
- **Worker (`wero-voz-worker`, sin git; respaldo `respaldo_worker_voz_24dic/antes_corrector/`), 52 pruebas, SIN DESPLEGAR:**
  - `src/corrector.ts`: al cerrar cada turno de la persona, el Worker manda la frase a `gemini-3.8-flash`
    (`generateContent`, JSON con esquema; si responde 400 reintenta sin esquema) y le manda a la app
    `{wero:'correccion', turno, dijo, errores:[{clase, dijo, correcto, porque}]}`. La llave va en cabecera, solo en el
    Worker. Los turnos se cuentan igual que los dibuja la app (`oir`). No se guarda ni se registra el texto.
  - El modelo de voz ya no lleva herramienta (`tools` fuera del setup).
  - Sensibilidad de inicio de habla: antes sin fijar (= `START_SENSITIVITY_HIGH`), ahora `START_SENSITIVITY_LOW`.
  - Línea de crisis como segunda parte de las instrucciones (`CONFIG.instruccionSeguridad`), sin teléfonos ni países.
    El texto de Javier no se tocó. **Javier pidió verla antes de dejarla.**
  - Costo: `costoUsdPorMinuto` 0.06 → 0.08 (0.02 del corrector, pesimista, a precio de enero 2027). Pruebas: 250 min/mes.
  - `POST /voz/olvidar` (sesión o idToken): revoca las sesiones de voz emitidas hasta ese momento y saca la cuenta de
    la lista de vistas. Queda guardado solo cuánto de la prueba se usó (para no regalarla otra vez) y el gasto del mes.
  - `POST /voz/admin/corrector {"frase"}`: prueba el corrector con el modelo real sin gastar minutos.
- **App (sin commit todavía, verificar en curso):** evento `revision` por turno (`anotarRevision` exige turno Y frase
  iguales); en la burbuja de la persona solo las palabras equivocadas en rojo (`riskStrong`) y subrayadas, y abajo por
  cada error lo correcto en verde y el porqué en español; palomita si estuvo bien; en la burbuja de Wero, lo que dijo la
  persona chico, rojo y tachado antes de la forma correcta en verde. `check:color` permite el rojo solo en esa pantalla.
  Sesión de voz e historial pasaron de AsyncStorage a archivos en `voz/` (`src/services/guardadoVoz.ts`, con mudanza),
  carpeta excluida del respaldo (`plugins/withRespaldo.js` y los dos XML de `android/`). Al borrar la cuenta la app
  llama a `/voz/olvidar` antes de tirar la sesión.
- **No verificado:** nada de esto se ha visto en teléfono ni contra el modelo real. El nombre del campo del esquema
  (`responseJsonSchema`) y `thinkingLevel: 'LOW'` salen de la documentación, no de una llamada real: por eso existe el
  reintento y la ruta de prueba de administración.
- **Límite:** corrige gramática y vocabulario sobre el texto; la pronunciación no.
- **Cierre de la tanda (25 dic 2026, 00:15):** `verificar` 73 pasos en verde (72 en la corrida completa; `presupuesto`
  se colgó en `expo export` y pasó corrido solo). Commits `17459` (guardado y olvidar), `ee884` (corrección por turno),
  `ac7b9` (docs). Build 10 instalado (17 min, caché de Metro vacía). Visto en el POCO: la app abre, el historial
  sobrevivió la mudanza a archivos, el último mensaje queda completo arriba del botón, saldo del Worker "18 s". Las
  correcciones viejas (formato anterior) ya no se pintan en el historial.
- **Pendiente de Javier:** aprobar la línea de crisis, `npx wrangler deploy` en `wero-voz-worker`, probar el corrector
  con `/voz/admin/corrector`, reponer minutos y hablar. Después: tag.

### Corrector contra el modelo real (25 dic 2026, ~01:15)

- **Falla vista en registro:** `gemini-3.8-flash` rechaza `MINIMAL` (400 en 93 ms); el reintento quitaba nivel Y esquema
  y el modelo se pasó de 8 s. Antes de eso, sin tiempo de espera, daba 524.
- **Arreglo en el Worker (54 pruebas, SIN DESPLEGAR):** modelo `gemini-3.6-flash` con `MINIMAL` (mismo precio); si
  rechazan una opción se quita solo esa (`completa` → `sin_nivel` → `simple`); tras agotarse la espera no se repite;
  tope de 2048 tokens; registro por intento sin llave ni frase. `/voz/admin/corrector` acepta `modelo` y `pensamiento`
  para comparar (solo los pares de `CONFIG.correctorNiveles`). Velocidad real: sin medir.
- **Segunda ronda (56 pruebas, SIN DESPLEGAR):** Javier probó `gemini-3.5-flash-lite` + `MINIMAL` con el modelo real:
  756 ms. Queda como modelo del corrector; costo por minuto 0.08 → 0.066 (302 min de pruebas al mes; 7.92 USD por
  suscriptor que use sus 120 min). El corrector recibe la última línea de Wero solo como contexto ("My is Maluma" →
  "My favorite is"); respuestas con `charset=utf-8`. Falta probar el contexto con el modelo real.
- **Línea de crisis:** aprobada; ese turno va en español sencillo. Falta oír cómo suena con la voz en `en-US`.
- **Decidido:** el contador de la prueba gratis se conserva al borrar la cuenta. **Por decidir antes de publicar la
  voz:** 120 min cuestan hasta 7.92 USD (pesimista) contra 99 MXN.

### Tanda de bugs tras la revisión con capturas (25 dic 2026)

Regla de Javier: solo bugs; lo visual lo rediseña el diseñador con las capturas. Agentes: nunca más.

- **Worker del corrector (59 pruebas, SIN DESPLEGAR; respaldo en `respaldo_worker_voz_25dic/`):** lo anterior ya está
  desplegado. Un 503 de Google se reintenta una vez tras 400 ms; "Bien dicho" ya no sale en muletillas, repeticiones ni
  una palabra suelta (`mereceBienDicho`: el Worker no manda el mensaje y la app no pinta nada); las instrucciones piden
  español bien escrito, razones sin términos de gramática y releer la frase corregida. Sin probar con el modelo real.
- **App:** Ajustes dice a dónde va la voz; acentos y eñes en las historias 2 a 15; Mi mazo y Se me atoran dicen qué son
  y cómo se llenan (el texto no se veía: `Carga` envolvía el estado vacío en una caja sin alto); la racha solo sube al
  contestar; los minutos se descuentan en segundos reales; los grupos de Practicar que aparecen abiertos enseñan sus
  renglones; las columnas de Progreso se dibujan (Reanimated no veía `progreso` leído dentro de otra función).
- **Checks:** nuevo `check:detalles`; ampliados `check:minutos`, `check:conversacion` y `check:aventura`. En
  `check:minutos` cambió lo esperado de 59.2 s (60 → 59.2) porque cambió la regla. Todos se rompieron a propósito.
- **Cierre:** `verificar` 74 en verde, build instalado en el POCO. Visto: grupos, pantallas vacías, barra de Progreso, Ajustes y
  Aventura. Sin ver en teléfono: la racha, el descuento de segundos y el corrector (faltan deploy y minutos).
- **Capturas para el diseñador:** `C:\Users\GAMER\Downloads\wero-capturas-25dic.zip`.

## Lo que ya se sabe y ahorra tiempo

- **Lecturas (tarea 3):** carpeta `src/features/lecturas/` (14 archivos), `src/domain/lectura.ts`,
  `src/types/lecturas.ts`, `assets/data/lecturas.json`, `scripts/check-lecturas.mjs`, 29 filas en `medios.json`,
  portada `img/juegos/lecturas.webp`. Compartidos: `RootNavigator.tsx`, `TabNavigator.tsx`, `src/types/rutas.ts`,
  `src/types/modos.ts`, `src/shared/navegacion/modos.ts`, `iconosModo.ts`, `src/data/contenido.ts`,
  `src/theme/portadas.ts`, `assets/orden.json`, `src/features/practicar/logic/hoy.ts`,
  `src/domain/horarioNotificaciones.ts`, `assets/data/notificaciones.json`, `check-data.mjs`, `check-media.mjs`,
  `check-perf.mjs`, `audit-diseno.mjs`, `polly.mjs`, `package.json`. Sin tabla en la base; el ajuste
  `leyendaLecturaVista` muere sin migración. El logro "Lectura" se queda (solo comparte nombre).
- **Clips (tarea 4):** `src/features/clips/logic/paginaYoutube.ts:61,72`. La barra de YouTube es del video entero y
  la app solo conoce la ventana del clip; al pasar `fin` marca `terminado` y el siguiente play salta a
  `clip.inicio`. Sin confirmar si los mensajes de tiempo llegan en release.
- **Shadowing (tarea 2):** `assets/data/clips.json` trae 232 clips limpios (los arma `scripts/build-clips.mjs`);
  127 quedaron marcados `revisar` (192 líneas por escuchar). Solo id de YouTube y tiempos, sin medios locales.
- **Voz IA (tarea 1), diagnóstico previo:** `src/config/voz.ts` `workerUrl: ''`; `src/services/conversacionVoz.ts`
  es un stub; `check-conversacion.mjs` afirma ese estado. El Worker `wero-voz` sí está desplegado
  (`/voz/saldo` responde 401). Falta: guardar el idToken tras el login, captura de micrófono en streaming,
  reproducción de PCM, contador de minutos sincronizado. Requiere librería nativa de audio y APK nuevo.
- **Build:** release tarda ~9 min solo; 1 h 42 si corre junto con `verificar`.
- **Teléfono:** ayudas en `C:\Users\GAMER\AppData\Local\Temp\claude\s\174535966984\scratchpad\crash\`
  (`ui.sh`, `tap.sh`, `sono.sh`). Cuenta de prueba `werotestaplicacion`, nunca la de Javier.

## Rediseño completo (desde el 25 dic 2026)

Diseño en `diseno/wero-diseno/` (segunda entrega, con anuncios, planes y modo principiante). Si la captura y el HTML
no coinciden, manda el HTML. Los números del diseño son de ejemplo: solo datos reales.

| Fase | Qué | Estado |
|---|---|---|
| 1 | Tokens, fuentes y componentes (`check:componentes`) | hecho, con commit |
| 2 | Cinco pestañas, Inicio y Hablar nuevos (`check:inicio`) | hecho, con commit |
| 3 | Pantallas por grupo | seis grupos hechos, un commit por grupo; sin agentes; verificado (78 de 78) y con capturas |
| 4 | Mis notas (tabla v19, entra al respaldo de Google) | hecho, un commit por paso (`check:mis-notas`, `check:notas`); visto en el teléfono en la Fase 5 |
| 5 | Verificación, build y capturas contra el diseño | 79 de 79, APK instalado sin borrar datos, 80 capturas en `capturas-fase5-25dic.zip` |
| 6 | Modo principiante y «Practica una palabra» | hecho, con commit (`9eca4`, `check:palabra`); el Worker se despliega antes de instalar la app nueva |
| 7 | Planes y cobro (`check:cobros`) | código hecho y apagado (`COBROS_ACTIVOS`); falta Play Console: `GUIA-PLAY-CONSOLE.md` |
| 8 | Anuncios (`check:publicidad`) | código hecho con anuncios de prueba y apagado (`ANUNCIOS_ACTIVOS`); falta AdMob: `GUIA-ADMOB.md` |

Navegación: cada pestaña es una sola pantalla. Todo lo demás vive en la pila de `RootNavigator`. Para volver a las
pestañas se usa `popTo('Main')` o `volverAPestana`; `navigate('Main')` apilaría otra copia.

Para seguir la Fase 3: `src/data/repos/vistos.ts` guarda los temas y las líneas de clip vistas; `src/data/repos/seguir.ts`
da lo que quedó a medias (Inicio y Hablar) y corre después del arranque porque los clips pesan medio mega. El tiempo
hablado con Wero sale del historial de voz, que no entra al respaldo.

`check-diseno`: se quitó la excepción `paddingVertical: 2` de `TarjetaEscenario.tsx` (autorizado por Javier el 25 dic 2026).

Mis notas: todo está en la tabla `nota` (`src/data/repos/misNotas.ts`, `src/domain/notas.ts`). La migración v19 copió una vez
las de `nota_tema`, con su fecha y como Regla; esa tabla se conserva y la app ya no la usa. El ícono de nota (`BotonNota`)
abre la hoja `NotaRapida`; desde un clip es una pantalla normal, porque nada se pinta encima del reproductor de YouTube.

Los pendientes apuntados el 25 dic 2026 quedaron hechos el 27: identificador irreversible y precio de $99 en el Worker,
«Repasar mi mazo» y «Practicar estas 5», y los textos legales. El aviso público espera en la rama `privacidad-borrador`
de `wero-legal`. Sigue abierto: reintentar `POST /voz/olvidar` cuando se borra la cuenta sin internet.

Reglas viejas cambiadas por el diseño (autorizadas por Javier el 25 dic 2026; cada una se rompió a propósito y detecta): `check-color` COLOR-4 (blanco
puro en `surface`), `check-voz-en-vivo:716` (`riskStrong` distinto de `wrong`), `check-errores:261` (`Badge small`),
`check-shadowing:127` (`<Card elevated`), `check-ruleta:192` (`PhrasalVerbo` en TabNavigator). En la Fase 4, dos de `check-notas`:
las notas de un tema viven en `nota` y son varias, y se guardan con «Guardar nota» en vez de solas.

Planes (autorizado por Javier el 26 dic 2026; cada regla se rompió a propósito y detecta): `check-conversacion` y `check-minutos`
piden los tres planes en vez de 99 pesos; `check-voz-en-vivo` pide el aviso «sin minutos» abajo de la conversación, no arriba;
`check-perf` anota las dos listas de 3 de la pantalla Planes (la regla no cambia).

«Practica una palabra» (Fase 6; autorizado por Javier el 26 dic 2026; cada regla se rompió a propósito y detecta): en
`check-conversacion` y `check-minutos` el tope de las pruebas gratis pasa de 20 a 50 USD, y en `check-conversacion` el texto de la
prueba gratis dice las dos bolsas. Lo nuevo está en `check:palabra`. La bolsa de palabra vive en la tabla `minutos_palabra` (v20);
«Mis difíciles», en `voz/`, fuera del respaldo. El Worker se despliega ANTES de instalar esta versión de la app.

## Resumen del día (27 dic 2026)

### 1. Tabla de tareas

| # | Tarea | Estado | Commits |
|---|---|---|---|
| 1 | «Practica una palabra» | ✅ | `9eca4`; la parte del Worker espera tu deploy |
| 2 | Limpieza del Worker ($99 fuera, identificador irreversible) | ✅ | el Worker no está en Git; copia de antes en `respaldo_worker_voz_27dic` |
| 3 | «Repasar mi mazo» y «Practicar estas 5» | ✅ | `03344` |
| 4 | Textos legales dentro de la app | ✅ | `e596e` |
| 5 | Google Play Billing (apagado) | ✅ | `790b4` y Worker |
| 6 | AdMob con anuncios de prueba (apagado) | ✅ | `c7662` |
| 7 | Aviso de privacidad (borrador) y `DATOS-PLAY.md` | ✅ | `wero-legal` rama `privacidad-borrador`, `c72ba`; `e596e` |
| 8 | Inventario de Docker | ✅ | `wero-v7/DOCKER-INVENTARIO.md` |
| 9 | Cierre | ✅ | último commit de esta rama |

### 2. Pruebas

- App, `verificar` completo: **82 de 82**, sin build en paralelo, con el código final.
- Worker, `npm test`: **127 de 127**. También pasan los tipos y el ensayo de empaquetado (`wrangler deploy --dry-run`), sin desplegar.
- Además rompí el código a propósito para ver que las pruebas lo notan. Los huecos que aparecieron se cerraron con pruebas nuevas.
- Lo que ninguna prueba de aquí ve: la voz real, una compra real y un anuncio real. Eso es con teléfono y cuentas.

### 3. Pruebas viejas cambiadas

Cada una se rompió primero con el código nuevo, para confirmar que detecta, y luego se ajustó.

| Prueba | Regla de antes | Regla nueva |
|---|---|---|
| `check-atoradas` | Mi mazo no ofrece «Repasar» | Sí lo ofrece, y la pantalla sigue sin tocar las fechas de repaso por su cuenta |
| `check-atoradas` | Se me atoran no tiene botón principal | Tiene exactamente uno: «Practicar estas N» |
| `check-conversacion`, `check-minutos` | Tope de las pruebas gratis: 20 USD | 50 USD |
| `check-conversacion` | La prueba gratis es una bolsa de 5 minutos | Son dos: 5 de plática libre y 5 de palabra |
| Worker, `logica.test.ts` | El precio viejo es 99 | Ese precio ya no existe |
| Worker, `logica.test.ts` | Las cuentas se guardan y se listan con el `sub` de Google (varias pruebas) | Se guardan y se listan con el identificador irreversible |
| Worker, `logica.test.ts` | El gasto se revisa con el `sub` | Se revisa con el identificador irreversible |

En `check-detalles`, `check-conversacion` y `check-palabra` solo cambiaron piezas de mentira que la prueba necesita para montar la pantalla; sus reglas son las mismas.

### 4. Saltado y bloqueos

- Ninguna tarea quedó atorada. Lo que falta solo lo puedes hacer tú: deploy, secretos, Play Console, AdMob, publicar el aviso y probar en el teléfono.
- **Sin red al borrar la cuenta:** si no hay internet, el aviso al Worker no se reintenta. No regala otra prueba, y lo que queda guardado ya no dice quién es la persona.
- **Botón para reportar respuestas de Wero:** Google Play lo pide en las apps con chat de IA y la app no lo tiene. No estaba en el plan, así que no lo hice. Hay que decidirlo antes de publicar ([política de Google](https://support.google.com/googleplay/android-developer/answer/13985936?hl=en)).
- **Diferencia con el diseño:** el anuncio a pantalla completa lo dibuja Google, así que ahí no cabe tu botón «Quitar anuncios». Sí está en el banner y en la tarjeta.
- **`check:mis-notas` falló una vez anoche** (`ReferenceError: __DEV__ is not defined` al migrar la base). Fue error mío: agregué una migración sin subir el número de versión. Quedó corregido y `check:palabra` ahora lo vigila.

### 5. Comandos para ti, en orden

El Worker va **antes** de instalar la app nueva.

```powershell
cd C:\Users\GAMER\Downloads\wero-v7\wero-voz-worker
# 1. Secreto nuevo. Pega un texto al azar de 32 caracteres o más.
npx wrangler secret put CUENTA_SECRET
# 2. Pruebas y deploy
npm test
npx wrangler deploy
# 3. Pocas pruebas, para no gastar cuota
Probar principiante @{palabra="take off"}
Probar reponer @{sub="TU_SUB"; modo="palabra"}
```

- **Guarda `CUENTA_SECRET` en un lugar seguro y no lo cambies nunca.** Si se pierde, todas las cuentas parecen nuevas y reciben otra prueba gratis. Sin él, el Worker contesta 503 y no abre ninguna plática.
- `principiante` debe contestar con Wero empezando: qué significa «take off» y te pide una oración con ella.
- `reponer` debe contestar plan `prueba` y 300 segundos.
- **No regreses al Worker de antes después del deploy:** no encontraría las cuentas ya mudadas y les daría otra prueba.
- Más adelante, solo para cobrar: `Get-Content archivo.json -Raw | npx wrangler secret put PLAY_CUENTA_SERVICIO` (`GUIA-PLAY-CONSOLE.md`).
- Con la llave de Gemini de paga: borra la temporal, pon `correctorPartir: true` y sube `textoLlamadasPorMinuto` en `config.ts`. Hace falta antes de publicar.

### 6. Qué probar en el teléfono

Después del deploy y de instalar el APK encima, sin borrar datos.

1. **Abrir la app.** Entra a tu cuenta con tus datos. No sale ningún anuncio en ninguna pantalla.
2. **Hablar.** Hay dos tarjetas: «Plática libre» y «Practica una palabra», cada una con sus minutos.
3. **Practica una palabra, sin hablar.** Toca «Al azar»: aparece una palabra de tu Vocabulario. «Guardar en mi lista» la pone en «Mis difíciles», y la X la quita. Con el campo vacío o con números, «Practicar con Wero» avisa y no abre nada.
4. **Practicar una palabra (plática real).** La primera vez pide permiso para mandar tu voz. Wero habla primero y la palabra queda fija arriba. Al terminar, el resumen dice «Practicaste: …».
5. **Plática libre (plática real).** Sigue como antes y gasta de su propia bolsa: la de palabra no se mueve.
6. **Mi mazo.** Abajo está «Repasar mi mazo». Abre una sesión de hasta 10 frases y al final regresa a Mi mazo.
7. **Se me atoran.** Abajo está «Practicar estas N». Al final regresa a Se me atoran.
8. **Planes.** $199, $349 y $499, con el botón «Muy pronto» apagado.
9. **Ajustes, textos legales.** Hablan de la voz, Google Gemini y el tiempo que se conserva. Revisa que ningún texto salga cortado.

### 7. Aviso de privacidad

- El texto completo está en `C:\Users\GAMER\Downloads\wero-v7\wero-legal`, rama `privacidad-borrador` (ya en GitHub, sin merge): https://github.com/Solano204/wero-legal/tree/privacidad-borrador
- Léelo y publícalo tú. Tiene que estar publicado antes de subir la app a Play.
- Las respuestas para Play Console están en `DATOS-PLAY.md`.

### 8. APK

Compilado, sin instalar: `android/app/build/outputs/apk/release/app-release.apk` (27 dic, 11:56).

- Versión 1.3.2, versionCode 10. Pesa 194 MB porque trae las 4 arquitecturas.
- Compiló con Java 17 en 1 h 55 min; al principio Docker estaba abierto y la compu iba lenta.
- Revisado en el manifest del APK: el id de AdMob es el de prueba de Google y no pide el permiso `AD_ID`.
- Falta probarlo en el teléfono: nadie lo ha abierto todavía.
- Pide `SYSTEM_ALERT_WINDOW` (mostrar encima de otras apps). Conviene revisar si hace falta antes de subir a Play.

### 9. Autorrevisión

Leí todo el cambio del día en la app (`c739c..HEAD`) y el Worker contra su respaldo, con la lista de la sección 7.

Encontré y corregí:

- **Anuncio a pantalla completa:** dos toques seguidos navegaban dos veces. Ahora el segundo no cuenta; y si Google nunca avisa que se cerró, otro toque a los 3 segundos sí deja seguir (`c7662`).
- **Tarjeta de anuncio:** pintaba su propia superficie en vez de usar la tarjeta de la app (`c7662`).
- **Pruebas flojas de anuncios:** cuatro cambios malos pasaban sin que nadie lo notara. Ya se detectan (`c7662`).
- **Pruebas flojas de cobros en el Worker:** faltaba cubrir dos planes pagados a la vez y la renovación del permiso de Google. Ya están.

Sin problemas: secretos en código o commits, textos hablados en los registros del Worker, instrucciones mandadas desde la app, bolsas de minutos, tope de 50 USD, doble prueba gratis, app vieja con Worker nuevo, «Mis difíciles» y su borrado, cobros y anuncios apagados.

Queda a propósito: los candados viejos de contenido («ver anuncio y abrir») siguen en el código, apagados con `MUROS_ACTIVOS`.

### 10. Segundo intento

- **Docker (Tarea 8):** la primera vez el motor se apagó solo a los 8 minutos, con la máquina ocupada por las pruebas. La segunda vez lo abrí con la máquina libre y arrancó en unos 3 minutos. Lo cerré al terminar.
- **Lo que explica la lentitud:** Docker Desktop tiene Kubernetes encendido. Si no lo usas, apágalo en Settings → Kubernetes.
- **Lo que hay:** 74 GB de imágenes, 35 GB de datos y 21 GB de caché de construcción. La caché es lo más seguro de borrar. No borré nada.
- Las demás tareas no necesitaron segundo intento.

## Arreglos sin internet (28 dic 2026)

### 1. Tabla de arreglos

| # | Arreglo | Estado | Commits |
|---|---|---|---|
| A1 | «Descargar todo»: una descarga que se pausa, sigue sola y se ofrece en Inicio | ✅ | `9271290`, `d5a83` |
| A2 | Voz del teléfono cuando falta la grabación | ✅ | `9271290` |
| A3 | Rutina y Repaso: frase, traducción, explicación y audios al contestar; imagen desde el inicio | ✅ | `4b159` |
| A4 | Aventura: el inglés con su español debajo, y la respuesta con audio | ✅ | `ecc99` |
| A5 | Gramática: audio, pronunciación de palabras difíciles y español de las frases citadas | ✅ | `b8f13` |
| A6 | Cázala, Modo oído y Sonidos | ✅ | `2db5c` |
| A7 | Ningún error técnico en pantalla | ✅ | `51a5c`; el Worker espera tu deploy (punto 7) |
| A8 | Cada pantalla que necesita internet lo dice | ✅ | `af7a4` |

Nadie ha abierto todavía esta versión en un teléfono: todo lo de aquí está probado con la red apagada de mentira.

### 2. Pruebas

- App, `verificar` completo: **84 de 84**, sin build en paralelo.
- Worker, `npm test`: **127 de 127**, y pasan los tipos.
- Pruebas nuevas: `check:sin-internet` (32) y `check:errores-pantalla` (7).

### 3. Pruebas viejas cambiadas

Solo una cambió de regla. Se rompió primero con el código nuevo, para confirmar que detecta, y luego se ajustó.

| Prueba | Regla de antes | Regla nueva |
|---|---|---|
| `check-estudio-marco` | En «¿Qué significa?» y «Escucha y elige» la imagen se tapa hasta contestar | En los seis ejercicios se ve desde el inicio (aprobado en A3.4) |

`check-media` ahora también cuenta los audios nuevos de Gramática. En `importarTs` y `montar` solo se agregaron piezas de mentira para montar pantallas. `check-aventura` solo ganó pruebas.

### 4. Pantallas sin red

«Voz» es la voz del teléfono. Con el paquete descargado suena la grabación y se ven las imágenes.

| Pantalla | ¿Funciona sin red? | Qué ve el usuario |
|---|---|---|
| Rutina, Repaso, Mi mazo, Se me atoran | Sí | Todo. Lo no descargado suena con voz; la imagen dice «Imagen sin descargar» |
| Vocabulario, Detalle, Frases sueltas | Sí | Igual |
| Aventura | Sí | Igual, con el español debajo |
| Gramática, Phrasal verbs, Errores | Sí | Igual |
| Cázala, Modo oído y demás juegos | Sí | Igual |
| Sonidos y pares mínimos | Sí | Los sonidos sueltos vienen en la app; las palabras suenan con voz. Para calificar tu voz hace falta el inglés del teléfono, y si falta lo dice |
| Hablar (repetir frases) | Depende del teléfono | Si no reconoce inglés sin conexión, un aviso lo dice |
| Notas, Progreso, Ajustes | Sí | Todo |
| Descargas | Espera | «No hay conexión. Empieza sola en cuanto tengas internet.» |
| Hablar con Wero | No | Aviso y micrófono apagado. No gasta minutos |
| Practica una palabra | No, pero deja guardar palabras | Aviso y botón apagado |
| Clips | No | La lista se ve. El video dice «Este video necesita internet» |
| Planes | Se ve, no se compra | Aviso y botones apagados |
| Iniciar sesión | No | «No hay conexión», sin códigos |

### 5. Explicaciones (`REPORTE-EXPLICACIONES.md`)

- Revisadas: 3,746 frases.
- Corregidas: 314 avisos que no correspondían a su frase y 32 traducciones que traían la explicación pegada.
- Sospechosas, sin tocar: 36 avisos dudosos, 41 traducciones muy largas y 3 con una explicación corta pegada. **Te toca revisarlas.**
- El audio en español de esas 32 frases todavía dice la versión larga.

### 6. Audios de gramática

- Generados con Polly: **1,784**, sin fallas. Fueron 51,246 letras, unos **1.54 USD**.
- Ya están en R2 (`aud/v2/gram/`): los 1,784 comparados contra los de la compu, sin diferencias. La lista está en `GRAMATICA-AUDIOS.csv`.
- 15 renglones de tablas y reglas no llevan botón porque su texto está en español o es un esquema.
- Dos audios de antes leen texto en español con voz en inglés: «dígito por dígito» (`g_113`) y «clima, fin de semana…» (`g_58`). No los toqué: lo correcto es cambiar el ejemplo por uno en inglés, y eso lo decides tú.

### 7. Worker

Las rutas públicas ya no dicen qué falta por dentro: `sin_configurar`, `sin_cobros`, `google_no_disponible`, `sin_sesiones` y `modelo_no_disponible` ahora son `no_disponible`. Al colgar una plática la app recibe solo el motivo general; quién colgó, el código y la razón se quedan en los registros. `/voz/admin/*` conserva el detalle. Copias de antes: `respaldo_worker_voz_27dic_b` y `respaldo_worker_voz_28dic`.

El deploy es el mismo que quedó pendiente ayer, una sola vez para todo:

```powershell
cd C:\Users\GAMER\Downloads\wero-v7\wero-voz-worker
# Solo si no lo pusiste ayer. Pega un texto al azar de 32 caracteres o más, y guárdalo.
npx wrangler secret put CUENTA_SECRET
npm test
npx wrangler deploy
```

**Pruebas viejas del Worker cambiadas (con tu OK del 28 dic).** Se corrieron primero sin tocarlas, con el código nuevo: fallaron estas 4 y ninguna otra. Ya ajustadas pasan 127 de 127.

| Prueba (`logica.test.ts`) | Regla de antes | Regla nueva |
|---|---|---|
| Conversación: cuando cuelga un lado | La app recibe quién colgó, el código y la razón | La app recibe solo `motivo`; el detalle se sigue exigiendo en el registro |
| Entrada: abrir la conversación | Sin llave del modelo contesta `sin_configurar` | `no_disponible` |
| Identidad: sin `CUENTA_SECRET` | `/voz` y `/voz/saldo` contestan `sin_configurar` | `no_disponible`; `/voz/admin/reponer` sigue diciendo `sin_configurar` |
| Compras: sin la cuenta de servicio | `sin_cobros` | `no_disponible` |

**Los medios ya están empaquetados** (28 dic, más tarde): ver «Decisiones del 28 de diciembre», al final.

### 8. Autorrevisión y segundo intento

Encontré y corregí dos fallas en la descarga completa (`d5a83`):

- Si fallaba y volvías a Descargas, decía «Esperando wifi» aunque hubiera red, y ya no avanzaba.
- «Pausar» justo al empezar podía no respetarse.

Segundo intento: lo único a medias eran los textos del Worker del punto 7, y ya quedaron.

### 9. Qué probar en el teléfono

Instala el APK encima, sin borrar datos.

**Primero, con wifi:**

1. En Inicio, «Lleva Wero sin internet» → «Ver descarga». También está en Ajustes → «Descargar audios e imágenes».
2. Toca «Descargar todo» (unos 390 MB, 34,500 archivos). Pausa, sigue, cierra la app y ábrela: debe continuar donde iba.
3. **Antes de que termine**, pausa y pon modo avión: así pruebas la voz del teléfono en lo que falta. Debe salir la marca «Voz del teléfono».
4. Quita el modo avión, deja que termine y cierra la app.

**Después, en modo avión, abre la app y revisa cada captura:**

| Captura | Qué debe pasar |
|---|---|
| 01, 02 | Repaso: al contestar se ven la frase en inglés, su español y los botones Escuchar, Lento y Español |
| 03 | La explicación corresponde a la frase y se puede oír |
| 04 | La tarjeta nueva trae imagen y botones desde el inicio |
| 05, 06 | Aventura: español debajo de cada línea, y la respuesta suena |
| 07, 08 | Gramática, «So / neither»: botón en cada renglón y cómo se pronuncia «neither» |
| 09, 10 | Gramática, voz pasiva: suenan afirmativa y negativa |
| 11 | Cázala: botón grande «Escuchar», que pasa a «Otra vez» |
| 12 | Modo oído: suena y se ve la imagen |
| 13 | Sonidos: cada palabra (gotta, wanna…) suena al tocarla |
| 14 | Iniciar sesión sin red: «No hay conexión». **Déjala al final o sáltala: hay que cerrar sesión** |

También en modo avión: Hablar con Wero, Clips y Planes deben avisar, no quedarse en blanco.

### 10. APK

Compilado, sin instalar: `android/app/build/outputs/apk/release/app-release.apk` (28 dic, 02:56).

- Versión 1.3.2, **versionCode 11**. Pesa 195 MB porque trae las 4 arquitecturas.
- Compiló con Java 17 en 20 min. La firma es válida.
- No pide el permiso `AD_ID`. Sigue pidiendo `SYSTEM_ALERT_WINDOW`, pendiente de revisar antes de Play.

## Groserías, temas especializados y comunidad (28 dic 2026)

Los 6 pasos están hechos y subidos a `rediseno-claro`. Nada se desplegó ni se subió a R2, y no hice APK nuevo.

### 1. Lo que necesito de ti

1. **Revisa el aviso de inicio de sesión** (ya está en la app):
   > Wero enseña inglés coloquial, como se habla de verdad. Algunas expresiones son informales; puedes esconderlas con el Modo limpio. Para mayores de 16 años.
2. ~~Decide la edad.~~ **Resuelto:** 16 años en todos los textos.
3. **Revisa las respuestas para Google Play** (sección 2).
4. **Pásame el correo de la comunidad.** El botón «¿Es tu frase? Pide que la quitemos» está hecho y escondido hasta tenerlo. No usé el correo de tu aviso de privacidad sin preguntarte.
5. ~~Decide el límite de `wero-medios`.~~ **Resuelto:** se queda igual y los medios bajan en paquetes.

### 2. Google Play: clasificación de contenido (propuesta del 28 dic; la que se mandó el 30 está al final, «Clasificación enviada»)

La redacción de Play puede variar.

| Pregunta | Respuesta | Por qué |
|---|---|---|
| Lenguaje grosero | Sí, leve y poco frecuente | Quedan «pathetic» y «No freaking way», y clips con «stupid» o «idiot» |
| Contenido sexual o desnudos | No | Solo hay menciones de infidelidad («having an affair», un clip y Aventura) |
| Violencia | Sí, leve | Clips de películas y caricaturas, y unas 21 frases de pleitos o amenazas |
| Drogas | No | Ninguna frase nombra una droga. Falta decidir la sección «Estados de ánimo y sustancias» |
| Alcohol o tabaco | Sí, menciones e imágenes | «tipsy», «hungover», al menos 6 imágenes con bebidas o un bar y 3 sobre dejar de fumar |
| Apuestas | No | Las dos imágenes de póker ya se cambiaron |
| Los usuarios hablan entre sí | No | Las frases de la comunidad las eliges y publicas tú |
| Muestra contenido enviado por usuarios | Sí, cuando publiques la primera frase | Sale con su @usuario |
| Contenido generado con IA | Sí | Hablar con Wero |
| Compras dentro de la app | Sí, si los planes ya están activos | Hoy todavía no |

### 3. Groserías

- **119 frases** salieron de la app y entraron 33 nuevas; las demás marcadas se suavizaron. Incluye la 1735 (letra de canción) y las 28 cuyo sustituto no conservaba el sentido.
- También se limpiaron phrasal verbs, errores, escenarios, situaciones, clips y avisos.
- Nadie pierde avance: la frase retirada se esconde, pero su avance se queda. Los teléfonos que ya tienen la app reciben los cambios al actualizarla.
- El **Modo limpio** ahora esconde todo lo marcado en rutina, listas, Shadowing, Phrasal, opciones de respuesta y avisos. Quedan 24 frases marcadas, que solo se ven con él apagado.
- **Audio:** 322 archivos nuevos con las voces de siempre. Están solo en este disco (`assets/aud` no va a Git) y viajan en el siguiente APK. **Compila en esta computadora**, o esas frases sonarán con la voz del teléfono.
- **Worker de voz:** Wero ya no dice groserías, ni aunque se lo pidan, y no las repite al corregir o traducir. Pasan 128 pruebas con simulaciones; no lo probé contra el modelo real. Copia de antes: `respaldo_worker_voz_28dic_b`.

### 4. Temas especializados

- **189 frases** salieron de la rutina: tecnología 125, negocios 26, leyes 13, política 13, jerga de oficio 6 y medicina 6. Quedan 3,464 de vida diaria.
- Tampoco salen en Al azar, juegos, Shadowing ni avisos. Siguen en Vocabulario, el buscador, Mi mazo y Se me atoran.
- Vuelven de dos formas: al tocar «Estudiar este pack», o con el ajuste «Incluir temas especializados en mi rutina» (apagado).
- **Ojo:** a quien ya las estudiaba se le pausan todas, con su avance guardado, hasta que haga una de esas dos cosas.

### 5. Frases de la comunidad

- La guía completa está en `COMUNIDAD-GUIA.md`: texto para tus videos, comentario fijado, cómo aprobar, publicar y quitar.
- La app pregunta al abrirse, máximo cada 6 horas. Baja todo, cambia de paquete de un solo paso y avisa «🎉 N frases nuevas de la comunidad».
- Se suman hasta 2 al día a las 10 de la rutina. Tienen su sección en Vocabulario, de la más nueva a la más vieja, y no salen en los juegos.
- El mismo canal corrige la traducción o la explicación de una frase normal de Wero sin APK nuevo.
- El script rechaza groserías, repetidas, usuarios mal escritos y datos personales. **No puede saber si algo es letra de canción, película o de un famoso:** eso lo confirmas tú en la columna `revisada`.
- **`comunidad/` vive solo en tu disco.** Haz copia cada vez que publiques.
- La cláusula de permiso está en los términos de la app y en `wero-legal`, rama `privacidad-borrador`. Ya está subida a GitHub; falta publicarla (merge).

### 6. Comandos para ti

```powershell
# Worker de voz (incluye lo pendiente de ayer). Va antes de instalar la app nueva.
cd C:\Users\GAMER\Downloads\wero-v7\wero-voz-worker
# Solo si aún no lo pones. Texto al azar de 32 caracteres o más; guárdalo y no lo cambies nunca.
npx wrangler secret put CUENTA_SECRET
npm test
npx wrangler deploy

# Worker de medios: después de subir los paquetes (ver la última sección).
cd C:\Users\GAMER\Downloads\wero-v7\wero-medios
npm test
npx wrangler deploy
```

### 7. Pruebas

| Qué | Resultado |
|---|---|
| Pruebas de la app (tipos, lint y todas las `check:`) | Todas pasan |
| Worker de voz | 128 de 128 |
| Worker de medios, con la prueba del límite real | 24 de 24 |

- **Pruebas nuevas:** `check:limpieza` (7), `check:especializados` (7) y `check:comunidad` (12). Las tres se probaron rompiendo el código a propósito, y lo detectan.
- **Pruebas viejas ajustadas**, vistas fallar antes con el código nuevo: 8 por las groserías, 3 por los temas (`orden`, `srs`, `rutina-sesiones`) y 5 del Worker de voz. La comunidad no obligó a cambiar ninguna.
- **No corrí** `presupuesto` ni `audit:diseno`.

### 8. Pendiente o saltado

- **Imágenes por hacer:** 1150, los errores 002, 157, 158 y 159, y la situación `bar_amigos`.
- **210 audios que ya nadie usa** siguen en R2. La lista está en `preparacion\AUDIOS-SIN-USO.txt`; no borré ninguno.
- **Términos en la web:** todavía dicen «expresiones fuertes o vulgares». Conviene suavizarlo; no lo cambié porque no estaba aprobado.
- **Nada de esto se ha visto en un teléfono.** Revisa: la rutina, el ajuste nuevo, el pack de tecnología y, ya con un paquete publicado, la sección de la comunidad.

## Decisiones del 28 de diciembre: aplicadas

| Decisión | Cómo quedó |
|---|---|
| Edad mínima de 16 | Privacidad, términos (app y web) y aviso de inicio de sesión dicen 16. En los términos agregué «Quién puede usarla»: al menos 16 años y, si eres menor de edad, con permiso de tu madre, padre o tutor. En Google Play pon lo mismo |
| Medios en paquetes | 33,684 archivos en **11 zips, 372 MB**, ninguno de más de 50 MB. «Descargar todo» pasa de unas 33,700 peticiones a unas 100. El límite de 120 por minuto no cambió |
| Imágenes de póker | La 118 usa la de Wero encogiéndose de hombros y la 1968 la de Wero corriendo; las dos ya existían en la app |
| Correo de la comunidad | El botón sigue escondido |
| `wero-legal` | `privacidad-borrador` está en GitHub, sin merge |

### Orden para ti

**1. Sube los paquetes** (desde PowerShell). El `check` debe decir `0 differences` antes de seguir con el manifest:

```powershell
wsl -u root -- rclone copy "/mnt/c/Users/GAMER/Downloads/wero-v7/medios-paquetes/paquetes" r2:wero-medios/paquetes --exclude manifest.json --checksum --s3-no-check-bucket --progress
wsl -u root -- rclone check "/mnt/c/Users/GAMER/Downloads/wero-v7/medios-paquetes/paquetes" r2:wero-medios/paquetes --one-way --exclude manifest.json --checksum --s3-no-check-bucket
wsl -u root -- rclone copyto "/mnt/c/Users/GAMER/Downloads/wero-v7/medios-paquetes/paquetes/manifest.json" r2:wero-medios/paquetes/manifest.json --checksum --s3-no-check-bucket
```

**2. Worker de medios.** Su código se escribió aquí desde cero, así que puede ser distinto del que está en línea. Si algo falla al publicarlo, `npx wrangler rollback` regresa el anterior.

```powershell
cd C:\Users\GAMER\Downloads\wero-v7\wero-medios
npm test
npx wrangler deploy
```

**3. Worker de voz**, antes de instalar la app: los comandos están en la sección anterior, punto 6 (primero `CUENTA_SECRET`).

**4. Conecta el teléfono** para instalar el APK.

### Cómo baja ahora «Descargar todo»

- Pide cada zip en pedazos de 4 MB. Si se corta, sigue desde el último pedazo completo.
- Comprueba cada zip antes de sacar nada. Si está dañado lo baja otra vez, una sola; si vuelve a fallar, se detiene y lo dice.
- Mientras no subas los paquetes, baja archivo por archivo, como antes.
- **La app que ya está instalada no conoce los paquetes:** con el Worker nuevo, su «Descargar todo» tardaría casi 5 horas. Actualízala antes de usarlo.
- Un pack suelto desde «Descargas» sigue bajando archivo por archivo.
- Cuando cambien muchos medios, se rehacen con `npm run paquetes -- armar` (ver `docs/MEDIOS.md`).

### Pruebas

- App: todos los pasos de `npm run verificar` pasan, incluidos `presupuesto` y `audit:diseno`. Los corrí en paralelo. Fallaron dos y los arreglé: `check:perf` (`media.ts` tenía 403 líneas; el máximo es 400) y `check:medio-vivo` (su sustituto no tenía la función nueva). Después repetí esos dos y los relacionados con el cambio, no la lista entera.
- Worker de medios: 25 de 25. `check:paquetes` es nueva (7 pruebas) y detecta los errores que metí a propósito.
- `check:sin-internet` también falló con el código nuevo, por la dependencia de los paquetes; le agregué un sustituto que marca error si se piden paquetes de más.
- Los 11 zips se leen completos con otra herramienta (`tar`). **La descarga por paquetes no se ha probado contra R2 ni en un teléfono.**

### APK

Compilado, sin instalar: `android/app/build/outputs/apk/release/app-release.apk` (28 dic, 09:32).

- Versión 1.3.2, **versionCode 12**, 198 MB (trae las 4 arquitecturas). La firma es válida.
- Comprobé dentro del APK que están los 322 audios nuevos y que ya no está la imagen de póker.
- El primer intento traía 41 archivos sobrantes de compilaciones anteriores, entre ellos esa imagen. Aparté la carpeta generada y recompilé.

### Lo que vi y no cambié

- Las imágenes de las frases 424 y 1121 no parecen corresponder a su frase.
- Las 194 imágenes de errores (`img/err/`, unos 7 MB) van en los paquetes, pero ninguna pantalla las muestra.
- `medios-r2` y `medios-paquetes` ocupan unos 800 MB y al disco C: le quedan 39 GB. Puedes borrar `medios-r2` cuando la subida esté bien; se vuelve a bajar con `npm run paquetes -- lista`.

### Publicado por Javier (28 dic)

- Paquetes y manifest en R2 (`0 differences`), `wero-medios` (1480acbd) y Worker de voz (01edf3da). Comprobado en línea: el manifest responde y los zips aceptan descargas por pedazos.
- ~~Agregar `preview_urls = false` al `wrangler.toml` de `wero-medios`.~~ **Hecho el 29 dic**, falta publicarlo (ver la última sección).

### Prueba en el teléfono (28 dic, versionCode 12)

- Instalado encima, sin borrar datos. Entró con la cuenta de «Brayan», que se eligió a mano en el teléfono, y pidió la bienvenida porque los datos de Wero se habían borrado el 27 dic a las 15:35 desde los Ajustes de Android.
- **«Descargar todo» terminó bien en unos 6 min 15 s:** 33,684 archivos, 367.9 MB. Cada zip baja en segundos; casi todo el tiempo se va en sacar los archivos.
- Capturas: `capturas-apk12-28dic.zip`.

### Arreglos de la descarga (28 dic, para el siguiente APK)

Probados en el teléfono con el versionCode 13: ver la sección siguiente.

1. **La barra ya no se queda quieta.** Los archivos de cada zip cuentan mitad al bajarlo y mitad al sacarlos, y mientras se sacan dice «Preparando archivos… (pack X de 11)».
2. **Los packs se ponen al día solos**, al terminar cada zip y al terminar todo.
3. **Un solo total, el real: 367.9 MB.** «X MB de 367.9 MB en tu teléfono» y «Faltan unos N MB» siempre suman ese total, y el contador sube mientras baja.

De dónde salía cada número:

| Número | Qué era | Ahora |
|---|---|---|
| 116.2 MB | Suma de unos pesos escritos a mano en `packs.json`, viejos, y solo de los packs de frases: sin gramática, phrasal verbs, escenarios ni lo demás | Ya no se usa como total. El peso de cada pack se midió de nuevo; juntos son 189.3 MB, una parte de los 367.9 |
| 198 MB | Lo que faltaba a media descarga, con promedios por tipo de archivo | Se calcula con el peso real de cada sección |
| 367.9 MB | Lo que de verdad ocupan los 33,684 archivos | Es el único total |
| 372 MB (Inicio) | El peso de los zips, con su índice | 368 MB, el mismo total redondeado |

- A media descarga, el reparto entre «hay» y «faltan» usa el promedio de cada sección, por eso dice «unos». Al empezar y al terminar es exacto.
- Si se pausa a medio zip y se sale de la pantalla, el contador no incluye ese pedazo hasta seguir. No se vuelve a bajar.
- `npm run paquetes -- pesos` mide los tamaños, y `armar` ya no sigue si no cuadran con los de la app.
- Pruebas: los 89 pasos en verde. Es nueva `check:descarga-pantalla` (5), que detecta los 8 errores que metí a propósito. No edité ninguna prueba existente.

### Prueba en el teléfono (28 dic, versionCode 13)

- Instalado encima, sin borrar los datos de la app. Lo descargado se borró con «Borrar», en Ajustes › Audio e imágenes. Sin voz y sin tocar cuentas.
- **«Descargar todo» desde cero terminó bien en unos 6 min 10 s:** 33,684 archivos, 367.9 MB.
- **Bien:** la barra de arriba avanzó en todas las capturas (una cada 7 s, desde el segundo 53); salió «Preparando archivos… (pack X de 11)»; en las capturas revisadas, «X MB» más «Faltan unos N MB» suma 367.9; y todos los packs quedaron con palomita sin salir de la pantalla.
- **Sin comprobar en pantalla:** los 368 MB de Inicio. La tarjeta no salió porque ya se había ofrecido en este teléfono y espera 14 días. En el código sale del mismo total (367.9, redondeado).
- Capturas: `capturas-apk13-28dic.zip`.

Fallos encontrados (ya arreglados en el código, ver la sección siguiente):

1. **La barra de abajo («X MB de 367.9 MB») retrocede.** Con 159.1 MB marcaba 43 % y con 169.2 MB bajó a 32 % durante unos 50 s; luego pasó de 59 % a 49 %. El número siempre fue correcto y al final llegó a 100 %.
2. **El diálogo «¿Borrar lo descargado?» se queda pintado** después de borrar, y «Cancelar» no lo quita. Se sale con el botón atrás del teléfono. Además, el borrado tarda alrededor de un minuto sin ningún aviso visible.

Posible causa común, sin confirmar: las dos piezas (`ProgressBar` y `Hoja`) se mueven con Reanimated, y la pantalla vuelve a un valor viejo de la animación aunque la app ya tenga el nuevo.

### Arreglos de la barra y del borrado (28 dic, para el siguiente APK)

Compilado y probado en el teléfono con el APK 14 (sección siguiente).

**Causa de los dos fallos:** el cálculo no bajaba. Reanimated entrega a React el valor final de cada animación entre 1 y 2 segundos después de terminar; si el hilo de JS está ocupado en ese momento, lo borra sin entregarlo y el siguiente dibujo vuelve al valor anterior. Se ve en su código (`AnimatedPropsRegistry.cpp`) y coincide con las capturas: la barra volvía siempre al mismo punto, y el diálogo se fue al confirmar y reapareció al terminar de borrar.

1. **Barras de Descargas:** se apagó esa opción de Reanimated (`FORCE_REACT_RENDER_FOR_SETTLED_ANIMATIONS`, en `package.json`). Además, si el dato baja, la barra se queda quieta hasta que la alcance; el número siempre dice la verdad.
2. **Borrar lo descargado:** el diálogo se quita en cuanto se confirma o se cancela, sin animación de salida. Sale «Borrando…» con barra y «X de Y archivos» en Ajustes y en Descargas. Mientras tanto no se puede descargar nada, y si había una descarga en curso se detiene antes. Si la app se cierra a la mitad, la cuenta sigue siendo correcta.
3. **368 MB de Inicio:** la prueba nueva pinta Inicio y Descargas y confirma que dicen el mismo total (368 y 367.9).

- **Ojo al probar el siguiente APK:** la opción de Reanimated es de toda la app y solo cambia al compilar. Hay que mirar las animaciones en general, no solo Descargas.
- El cambio del diálogo aplica a todas las preguntas de la app que usan `Confirmacion`.
- Pruebas: los 90 pasos en verde. Es nueva `check:borrar-descargas` (7), que detecta los 22 errores que metí a propósito. No edité ninguna prueba existente.

### Prueba en el teléfono (28 dic, versionCode 14)

APK de 198.4 MB, instalado encima del 13 en el POCO, sin borrar datos y con la cuenta intacta. No se inició voz. Capturas y videos en `Downloads/wero-v7/capturas-apk14-28dic.zip`.

**Los dos arreglos funcionan:**

- **Cancelar:** el diálogo se cierra y no se borra nada.
- **Borrar:** el diálogo se cierra al momento, sale «Borrando… X de 33,684 archivos» en Ajustes y en Descargas, y termina en «Nada todavía». Tarda unos 2 min 40 s; antes tardaba cerca de 1 min, pero con la app congelada.
- **Descargar todo con wifi:** unos 7 min 15 s, 367.9 MB. En 66 capturas ninguna barra retrocede.

| Captura | Segundo | MB | Barra |
|---|---|---|---|
| 09 | 91 | 71.3 | 19 % |
| 10 | 221 | 169.2 | 46 % (el APK 13 bajó a 32 % por aquí) |
| 11 | 370 | 290.2 | 79 % |

**Animaciones:** se revisaron rutina (tarjeta, acierto, error, «Siguiente» y barra), Cázala, Modo oído, pestañas, diálogo de notas y la pantalla de Hablar. Sin saltos, sin parpadeos y ninguna desaparecida. Las que no están en esta lista no se revisaron.

**Lo que se encontró:**

- **Cázala, fallo viejo (30 sep, commit 41210):** las seis opciones cambian de lugar solas mientras suena el audio y después de cada toque, así que se puede tocar otra palabra. `useRondaCazala.ts` las revuelve en cada dibujo en vez de una vez por ronda. No es del APK 14. Corregido en la sección siguiente.
- **Diálogos:** al abrir suben hasta el borde de arriba y rebotan a su lugar. Así está configurado el resorte de `Hoja`; no es un fallo nuevo. Corregido en la sección siguiente.

### Cázala y los diálogos (28 dic, para el siguiente APK)

Va en el APK 15 (sección siguiente).

1. **Cázala:** sí, las opciones se barajaban en cada dibujado. El cambio del 30 de septiembre quitó la memorización a mano confiando en el React Compiler, pero el compilador no guarda ese cálculo porque hay otro hook en medio. Ahora las rondas se barajan una sola vez al entrar y cada una conserva su orden.
2. **El mismo patrón en otros lados:** revisé toda la app. Estaba en otros dos lugares, donde el compilador sí lo guardaba y por eso no se veía: la felicitación al terminar un juego (`useFinJuego.ts`) y el confeti (`Confetti.tsx`). Corregidos igual. Rutina, Modo oído, Sonidos, Aventura, Dulces, Colmena, Caída y Pares están bien.
3. **Diálogos:** entran en 320 ms, frenando al llegar, sin rebote. El cambio es en `Hoja`, así que también aplica a la pausa de Caída, la pregunta de Dulces y el aviso de actividad. La hoja de resultado de Cázala, que usa su propia animación, quedó igual en el APK 15.

- Pruebas: los 91 pasos en verde. Es nueva `check:orden-opciones` (3). Falló con el código anterior y detecta los 10 errores que metí a propósito. No edité ninguna prueba existente.
- **Qué mirar en el siguiente APK:** una ronda de Cázala completa con audio repetido, un diálogo de notas, la pausa de Caída y la pregunta de Dulces.

### Prueba en el teléfono (28 dic, versionCode 15)

APK de 198.4 MB instalado encima del 14 en el POCO, sin borrar datos y con la cuenta intacta. Los 91 pasos de la verificación en verde antes de compilar. No se inició voz.

- **Cázala, orden bien:** 3 rondas con audio, repetición, «Lento», opción correcta e incorrecta. Las opciones no cambiaron de lugar entre ellas en ninguna.
- **Diálogos, bien:** resultado de Cázala, pausa de Caída, notas, borrar descargas y aviso de actividad entran suave y no se pasan de su lugar.
- **Modo oído, Sonidos y rutina, bien.**
- **Borrar:** «Cancelar» no borra nada (33,684 archivos, 367.9 MB). «Borrar» tardó unos 2 min 45 s en llegar a «Nada todavía».
- **Aviso de actividad:** salió «Estás sin conexión» en Gramática. Wifi y datos se apagaron dos veces, unos 16 s cada una, y quedaron prendidos.
- **Descarga completa:** 367.9 de 367.9 MB en unos 7 min 20 s (13:53:19 a 14:00:41 como máximo). «Wero funciona sin internet».
- **Dulces:** no se puede abrir; se quitó de la app en el commit bd265. Su pregunta usa la misma `Hoja`.
- **Fallo nuevo (visto una vez):** al entrar a Cázala sin descargas y sin internet, las opciones quedaron encima de la tarjeta de audio más de 10 s. Corregido abajo.

Capturas: `Downloads\wero-v7\capturas-apk15-28dic.zip` (fuera del repo).

### Cázala: borde, salto y opciones encimadas (28 dic, para el siguiente APK)

Compilado en el APK 16 y probado en el POCO (sección siguiente).

- **Borde punteado de «Esta sí iba»:** `BordePunteado` usaba las medidas de afuera del renglón, sin descontar su borde. Ahora mide su propio lugar. Con eso se corrige también la celda de Niveles que se abre con un anuncio, que tenía el mismo error.
- **Salto al tocar «Revisar»:** la instrucción se apaga pero guarda su lugar. Botones y opciones ya no suben.
- **Opciones encimadas:** se quitó la animación de acomodo (`layout`) de la tarjeta y de la lista. Es la causa probable: el fallo no se pudo repetir a voluntad.
- **Pruebas:** dos nuevas en `check:orden-opciones`. Fallan con el código anterior y con los cambios rotos a propósito. Verificación completa en verde: 91 de 91, sin compilar.

### Prueba en el teléfono (28 dic, versionCode 16)

APK de 198.4 MB instalado encima del 15 en el POCO, sin borrar datos ni tocar cuentas. No se inició voz.

- **Borde de «Esta sí iba», bien:** completo por los cuatro lados.
- **Tocar «Revisar», bien:** nada sube. Los renglones que quedan debajo de «Esta sí iba» bajan alrededor de 1 dp, porque ese renglón lleva una línea más.
- **Celda del anuncio en Niveles, no se puede ver:** con los anuncios apagados se dibuja como nivel bloqueado normal (`useNivelesJuego`). El arreglo solo está cubierto por `check:orden-opciones`.
- **Cázala sin descargas y sin red, 3 entradas grabadas:** las opciones nunca quedaron encima del audio.
- **Visto en la primera de esas 3 entradas, SIN CORREGIR:** la pantalla completa apareció unas 110 px más arriba, con el encabezado metido bajo la barra de estado, y a los 2.4 s bajó sola a su lugar. En las otras dos y en la entrada con internet no pasó. Parece que la pantalla se dibuja antes de recibir el margen de la barra de estado (`SafeAreaView` en `Screen.tsx`). Es probable que sea el origen del fallo del APK 15: ahí todo bajó menos la lista, porque su animación de acomodo se quedó a medias. Falta confirmarlo; podría pasar en otras pantallas.
- **Red:** wifi y datos apagados 55 s (15:29:43 a 15:30:38) y prendidos de nuevo.
- **Descarga completa:** 367.9 de 367.9 MB en unos 7 min (15:31:41 a 15:38:36).

Capturas: `Downloads\wero-v7\capturas-apk16-28dic.zip` (fuera del repo).

### Pantalla corrida y pastillas de Cázala (28 dic, para el siguiente APK)

Compilado en el APK 17 y probado en el POCO (sección siguiente).

- **Causa de la pantalla corrida:** `Screen` usaba el `SafeAreaView` de la librería. En Android cada uno nace con margen 0 y pide el correcto después, en una actualización que pasa por el hilo de JS. Si ese hilo está ocupado al abrir, la pantalla se queda bajo la barra de estado hasta que se libera.
- **Por qué no `initialWindowMetrics`:** el `SafeAreaProvider` ya espera a tener los márgenes para dibujar la app. El dato existía; era el `SafeAreaView` nativo el que no lo usaba. Ese cambio no habría corregido nada.
- **Arreglo:** `Screen` pone el margen con `useSafeAreaInsets()`, que ya lo tiene en el primer dibujado. Cubre las 57 pantallas que usan `Screen`, es decir, todas menos `NotaRapidaScreen`, que ya lo hacía así.
- **Fallo del APK 15 (opciones encima del audio):** cubierto por dos lados. El margen tardío movía la lista y eso arrancaba su animación de acomodo, que se podía quedar a medias. Ya no hay margen tardío ni animación. Es la explicación más probable, no una reproducción: el margen explica 111 de los 124 px que se midieron.
- **Pastillas del resultado:** cada letra iba en una celda de 10 dp y «chilling» se leía separado. Ahora cada letra lleva su ancho natural. La transformación letra por letra se conserva desde la primera letra que cambia.
- **Prueba nueva:** `check:margen-pantalla`, 3 pruebas. Falla con el código anterior y con 6 cambios rotos a propósito. Verificación completa en verde: 92 de 92.

### Prueba en el teléfono (28 dic, versionCode 17)

APK de 198.4 MB instalado encima del 16 en el POCO, sin borrar datos ni tocar cuentas. No se inició voz. Sin fallas.

- **Margen superior, bien:** Inicio, Hablar, Vocabulario, Practicar, Notas, Tu progreso, Ajustes, Descargas, Gramática, Clips, Aventura, Colmena, Pares, Caída y Cázala. Ningún encabezado queda bajo la barra de estado y ninguna pantalla salta al abrir. Se midió en el video de cada apertura; la misma medida sí detecta el salto del APK 16. En Colmena, Pares y Caída se abrió su pantalla de niveles, no una partida.
- **Cázala sin red, bien:** 5 entradas grabadas, sin pantalla corrida ni opciones encima del audio. En el APK 16 había salido en 1 de 3. Las descargas no se borraron, así que no es exactamente la misma condición.
- **Pastillas, bien:** «chilling», «talking» y «riding» se leen normal.
- **Red:** wifi y datos apagados 63 s (16:09:17 a 16:10:20) y prendidos de nuevo.

Capturas: `Downloads\wero-v7\capturas-apk17-28dic.zip` (fuera del repo).

### Diagnóstico: turnos sin corregir en «Practica una palabra» (29 dic)

Conversación de «You look sharp», 15 turnos de la persona: 9 con corrección o sugerencia, 3 con «Bien dicho» y 3 sin nota. Tres fallaron. No se inició voz ni se cambió el Worker.

| Turno | Texto transcrito | Qué salió | Causa | Certeza |
|---|---|---|---|---|
| 6 | «like dark with a hat. They want they want to believe in by himself. I like a» | Nada | a) cortada: termina en «a» sin punto y el Worker no manda el turno al corrector | Confirmada con `quedoCortada` del Worker |
| 8 | «Look, look, look. I will The most of the time I go for another style… like a export like a I don't know how to say deportista.» | «Bien dicho» | c) el corrector lo dio por bueno. «The most of the time» sí lo corrigió en los turnos 5 y 12 | Confirmada por la pantalla |
| 10 | «Basically, a sweater and a pants and a good tennis and yeah, I would like to feel comfortable.» | Nada | b) el corrector no contestó: cuota (429), tiempo agotado u otro error | Por descarte; falta `/costos` para saber cuál |

- El turno 7 («Mmm») tampoco lleva nota, y es correcto.
- **Transcripción (d):** en el turno 6 parece que también falló («dark», «believe in by himself», empieza a media frase). No hay audio guardado para comprobarlo.
- **Límite:** el Worker no guarda texto ni estado por turno, solo cuentas por conversación. La tabla sale del teléfono y del código.
- **Pendiente (Javier):** correr `Downloads\wero-v7\diagnostico-voz-29dic.ps1` (fuera del repo) con su ADMIN_TOKEN. Lee `/costos` y repite hasta 6 frases. Probado solo contra un servidor local simulado.

Propuesta, sin aplicar:

1. **Cortada:** quitar solo la última frase incompleta y revisar lo anterior, en lugar de saltarse el turno entero.
2. **Sin respuesta:** reintentar una vez más tarde y, si no se logra, mostrar «No se pudo revisar» en lugar de nada.
3. **Dado por bueno:** agregar al prompt los errores que se escaparon, probar el nivel de pensamiento LOW y no poner «Bien dicho» en turnos con tropiezos o español mezclado.
4. **Registro:** guardar por turno solo el motivo (cortada, cuota, tiempo, sin errores, corregido), sin texto.

Capturas: `Downloads\wero-v7\capturas-voz-29dic.zip` (fuera del repo).

### Arreglos del corrector (29 dic): Worker desplegado

`/costos` cerró el turno 10: fue tiempo agotado (8 s), no cuota. En esa plática el corrector tuvo 1 falla de 13 y ninguna por cuota.

1. **Cortada:** se quita solo la última frase incompleta y se corrige el resto. Si no queda nada, se salta. Un turno cortado no recibe «Bien dicho».
2. **Sin respuesta:** 429 no se reintenta. Tiempo agotado, sin red, 500, 502 y 504 se piden una vez más. El 503 ya se pedía 4 veces por dentro y se queda igual. Si no se logra, el Worker manda `sin_revisar` y la app dice «No se pudo revisar esta frase». El APK 17 ignora ese aviso: hace falta un APK nuevo para verlo.
3. **Dado por bueno:** reglas y ejemplos nuevos en el prompt, mismo nivel de pensamiento. Los ejemplos se parecen a los turnos 8 y 10, pero no son esas frases. «Bien dicho» ya no sale con español metido ni sin verbo. Límite: no hay diccionario, así que una palabra suelta como «ropa» depende del corrector.
4. **Registro:** `/costos` trae `revisiones: [{turno, motivo}]`, sin texto. Una palabra suelta («Mmm») no se revisa y no aparece.

- **Pruebas del Worker:** 137 de 137 en verde: las 128 de antes y 9 nuevas (`test/turnos-sin-corregir.test.ts`), que fallan todas con el código anterior.
- **Prueba vieja ajustada, con OK de Javier:** «una frase que se quedó a la mitad…». Un turno con oraciones completas antes del corte se revisa sin el fragmento final; uno que es solo fragmento se salta y no se cobra. Rota a propósito de 3 formas, falla en las 3.
- **Por qué 2 llamadas en esa prueba:** son 2 turnos distintos, 1 llamada cada uno. Antes el largo se saltaba.
- **Una frase larga, 1 sola llamada:** un turno de más de 200 letras que al recortarse quedaba en menos se podía pedir 2 veces si la corrección no cuadraba. Ahora cuenta el largo original. Solo se repite por tiempo agotado, 5xx o una opción rechazada (400).
- **Prueba de la app:** `check:sin-revisar`, 4 pruebas; falla con el código anterior.
- **Respaldo:** `Downloads\wero-v7\respaldo_worker_voz_29dic`.
- **Desplegado por Javier (a362550e).** Repetición contra el corrector real: turnos 6, 8 y 10 corregidos, con 5 llamadas.
- **Detalle menor, sin cambiar:** en el turno 8 propone «sporty one» y la frase queda «more sporty one»; lo natural es «more like a sporty one».

### APK versionCode 18 (29 dic)

APK de 198.4 MB instalado encima del 17 en el POCO a las 14:54, sin borrar datos ni tocar cuentas. No se inició voz.

- **Trae:** el aviso «No se pudo revisar esta frase» en las conversaciones con Wero.
- **Comprobado:** abre sin cerrarse y conserva la fecha de primera instalación (23 dic).
- **Falta ver en el teléfono:** el aviso mismo. Solo sale cuando el corrector no contesta en una plática real; por ahora lo cubre `check:sin-revisar`.

### Diagnóstico: textos largos sin corregir, plática de las 15:07 (29 dic, APK 18)

«Better than ever», 10 turnos de la persona. No se inició voz ni se cambió nada.

- **Causa principal, por descarte:** el corrector contesta, pero en turnos largos encuentra poco o nada. Ningún turno quedó cortado (los 10 lo confirman con `quedoCortada`) y en ninguno salió «No se pudo revisar». Los turnos 1, 3 y 8 quedaron sin nota porque el corrector no marcó errores y la regla del español quitó el «Bien dicho». El 7 recibió un «Bien dicho» equivocado («the only way that I has», «enfriarla»). El 2, el 4 y el 5 traen 1 sola corrección y tenían más errores. Falta confirmarlo con `/costos`.
- **Por qué:** un turno largo va entero en 1 llamada (`correctorPartir: false`, por la llave gratis) y con pensamiento MINIMAL.
- **Interrupciones:** en esta plática hay 1 caso visible: «Uh», contesta Wero, y la persona sigue. La pantalla no guarda tiempos, así que no se puede medir la pausa.
- **Fin de turno:** solo está puesto `startOfSpeechSensitivity: LOW`. Los demás van de fábrica: `endOfSpeechSensitivity` HIGH, `silenceDurationMs` unos 800 ms (documentación de Google); `prefixPaddingMs` sin poner. `gemini-live-1` sí admite ajustarlos.
- **Corrección y traducción:** no se cancelan aunque Wero hable o la persona siga. Lo que dice la persona nunca se traduce, por diseño: solo se traduce a Wero.
- **Pedazos seguidos:** se corrigen por separado. Un pedazo de 1 palabra no se revisa.
- **Fallo encontrado:** si se acaban los minutos con la persona hablando, ese último turno no se revisa ni se registra.

Plan propuesto, sin aplicar:

1. **Turnos largos:** mandar el turno dividido en partes numeradas, en la misma llamada, y pedir un resultado por cada parte. Si trae español y el corrector no marcó nada, no quedarse callado.
2. **Fin de turno:** `silenceDurationMs` 1200 y `endOfSpeechSensitivity` LOW. Subir a 1500 solo si todavía interrumpe.
3. **Pedazos seguidos:** si Wero fue interrumpido, revisar el segundo pedazo con el primero como contexto. Cada nota sigue en su burbuja y no hace falta APK.
4. **Último turno:** revisarlo también cuando se acaban los minutos.

Pendiente (Javier): correr `Downloads\wero-v7\motivos-voz-29dic-15h.ps1`. Capturas: `Downloads\wero-v7\capturas-voz-29dic-15h.zip` (fuera del repo).

### Textos largos y español en el corrector (29 dic): programado, SIN desplegar

Los 4 puntos del plan están en `wero-voz-worker/src`. No hace falta APK.

1. **Turnos largos:** más de 120 letras van divididos en partes numeradas, en la misma llamada, con un resultado por parte. Más de 200 letras: 1 sola llamada, como antes. El tope de respuesta sube de 2048 a 4096 tokens para que quepa.
2. **Español:** el corrector primero hace la lista de lo que oyó en español con su versión en inglés. Lo que no ponga como error lo agrega el Worker. Si trae español que el Worker reconoce y no llega ninguna corrección, la app dice «No se pudo revisar esta frase» (motivo nuevo en `/costos`: `espanol`).
3. **Interrupciones:** `silenceDurationMs` 1200 y `endOfSpeechSensitivity` LOW.
4. **Pedazos seguidos:** si Wero fue interrumpido, el segundo pedazo lleva el primero como contexto. Cada nota sigue en su burbuja.
5. **Último turno:** se revisa también cuando se acaban los minutos. Si no llega en 3 s, se avisa.

- **Pruebas:** 147 de 147 en verde. Las 10 nuevas (`test/turnos-largos.test.ts`) fallan todas con el código anterior, y cada punto roto a propósito hace fallar alguna.
- **Prueba vieja ajustada, con OK de Javier:** «setup: el modelo de voz ya no reporta correcciones…» (`test/logica.test.ts:896`). Ahora exige `startOfSpeechSensitivity: 'START_SENSITIVITY_LOW'`, `endOfSpeechSensitivity: 'END_SENSITIVITY_LOW'` y `silenceDurationMs: 1200`, exactos. Rota a propósito de 5 formas (sin cada uno de los tres valores, con 1199 y con 1500), falla en las 5.
- **Cambios de comportamiento:** una frase entera en español también recibe su versión en inglés. Un final cortado que trae español ya no se quita, para que ese español no se pierda.
- **Límites:** una palabra sola («enfriarla») no se revisa. El Worker reconoce el español por palabras comunes, acentos y terminaciones, sin diccionario: una palabra como «ropa» depende de que el corrector la vea. En un turno largo con otras correcciones, una palabra que el corrector no vea se queda sin nota.
- **Sin comprobar:** todo es simulado. Falta ver qué contesta el modelo real y cuánto tarda (espera máxima: 8 s).
- **Respaldo:** `Downloads\wero-v7\respaldo_worker_voz_29dic_b`.
- **Pendiente (Javier), en orden:** deploy y `Downloads\wero-v7\repite-turnos-15h.ps1` (turnos 1, 3, 7 y 8, máximo 8 llamadas; probado solo con servidores simulados).

### Plática de las 15:40 (29 dic, Worker f5752df2, APK 18): revisión sin cambios

«Better than ever», 5 turnos de la persona. No se inició voz ni se cambió nada.

| Turno | Letras | Texto | Qué salió | Español sin inglés |
|---|---|---|---|---|
| 1 | 35 | «Okay, the first example I would say» | 1 corrección, equivocada («would say is») | No |
| 2 | 63 | «Hold on. I would say that is my channel are getting good views.» | 1 corrección | No |
| 3 | 2186 | «Okay, the type of video basically I'm going to tell you my history…» | 15 correcciones, el tope | Sí: «a veces», «Entonces», «de $200», «tú sabes estas, ¿cómo se llama? Estas». El dicho «el que poco aprieta…» quedó a medias |
| 4 | 106 | «Yeah, I could say that my they are better than ever right now…» | 1 corrección | No |
| 5 | 392 | «Yeah, I'm going to still make the same, you know what I'm saying?…» | 7 correcciones | Sí: «sabes» (en «you sabes») |

- **Sin nota:** 0 de 5. A las 15:07 fueron 5 de 10 (1, 3, 6, 8 y 10), más un «Bien dicho» equivocado (7). «No se pudo revisar»: 0 en las dos.
- **Partido por interrupción:** 1 caso, turnos 1 y 2. Wero contestó «Take your time, I am listening» y la persona siguió con «Hold on. I would say…». A las 15:07 también hubo 1. La pantalla no guarda tiempos, así que no se sabe cuánto duró la pausa.
- **Tope de 15:** `unirErrores` corta por orden y no aparta lugar para el español. La nota 15 es «después lo que hago»; nada de lo que sigue quedó marcado, ni en español ni en inglés («best results»). Eso apunta al tope, pero la respuesta del corrector no se guarda. «a veces», «Entonces», «de» y «sabes» están antes de ese corte o en un turno con lugar: ahí el corrector no los marcó.
- **Correcciones equivocadas:** turno 1, por ser una frase a medias. Turno 5, «I don't I don't» marcado como error: es una repetición y la instrucción pide no marcarlas.
- **En la app:** en la burbuja de Wero sale «como» y «Este el» tachados junto a «like» y «this». Es el resaltado de la corrección anterior, pero parece que Wero lo dijo.
- **Repetición con el corrector real** (`repite-turnos-15h.json`): 5 llamadas, entre 1.1 y 3.4 s. Los turnos 1, 3, 7 y 8 con todo su español en inglés. El 7 salió REVISAR solo porque marcó «has» y el script buscaba «I has».
- **Capturas:** `Downloads\wero-v7\capturas-voz-29dic-1540.zip` (fuera del repo).

### Español que faltaba, correcciones equivocadas y burbuja de Wero (29 dic): programado, SIN desplegar ni compilar

**Worker** (`wero-voz-worker/src`, respaldo `Downloads\wero-v7\respaldo_worker_voz_29dic_c`):

1. **Tope:** el español nunca se cae por el tope; si algo sobra, se quitan otros errores, los últimos primero. En turnos largos el español va primero. Cada bloque de unas 600 letras tiene su propio tope de 15, todo en 1 sola llamada.
2. **Palabras sueltas sin el modelo:** entonces, (tú) sabes, no sabes, a veces, o sea, este/esta/esto/estas/estos, cómo se llama, pues, bueno y de. Si el modelo no las marcó, las agrega el Worker. «de» no se marca en nombres, platillos ni expresiones usadas en inglés.
3. **Correcciones equivocadas:** no se completa el final a medias de un turno y no se marcan las repeticiones al titubear.
4. **Silencio:** 1500 ms. La prueba del arranque se ajustó con OK de Javier; rota de 5 formas, falla en las 5.
5. **Agregado para el script:** `/voz/admin/corrector` acepta `llamadas`, el máximo de peticiones al modelo, reintentos incluidos. Las pláticas no lo usan.

- **Pruebas:** 155 en total, 152 en verde. Las 8 nuevas (`test/espanol-suelto.test.ts`) fallan todas con el código anterior.
- **3 pruebas viejas en rojo, sin editar, esperan OK de Javier:**
  - `test/logica.test.ts:1837` pide una sola corrección, la del turno 7. Ahora el turno 2 también corrige «o sea» → «I mean» (punto 2).
  - `test/turnos-largos.test.ts`, «largo: las correcciones de cada parte vuelven juntas…», pide una sola corrección. Ahora también sale «de» → «of» en «videos de other people» (punto 2).
  - `test/turnos-largos.test.ts:166` pide 1200 ms; ahora son 1500 (punto 4).
- **Límite:** «este» sin nota del modelo sale como «um», aunque ahí quiera decir «this» («tuve este problema»); el porqué explica los dos usos.

**App** (sin compilar): en la burbuja de Wero ya no salen las palabras del usuario.

- **Por qué salían:** no era una mezcla de datos. Desde el 24 dic, cuando Wero decía una forma correcta, la app ponía antes, tachado, lo que había dicho la persona. Con palabras comunes («like», «this») pasaba en cualquier respuesta.
- **Ahora:** solo queda en verde la forma correcta. Las palabras equivocadas siguen marcadas en la burbuja de la persona.
- **Prueba nueva:** `check:burbuja-wero`, falla con el código anterior.
- **`check:voz-en-vivo` en rojo, sin editar, espera OK de Javier:** la prueba de la línea 760 exige justo ese tachado. Las otras 46 pasan.

**«Al azar» en «Practica una palabra»** (solo investigado): sale del catálogo, con 984 frases posibles, y el azar es real. Pero lo ya visto y no dominado va siempre primero: con 2 frases así, solo salen esas 2. Cambiarlo choca con `check:palabra` («Al azar: primero lo que ya vio y no domina…»).

- **Pendiente (Javier), en orden:** OK a las pruebas, deploy y `Downloads\wero-v7\repite-turnos-1540.ps1` (turnos 3 y 5, máximo 4 llamadas; probado solo con servidores simulados).

### Pruebas ajustadas y «Al azar» nuevo (29 dic): LISTO PARA DEPLOY, sin desplegar ni compilar

- **Las 4 pruebas que chocaban** ya exigen la regla autorizada por Javier, y cada una falla al romper el código a propósito: 1837 (sin «o sea», con otro inglés, sin la lista), partes («de» con otro inglés, sin la lista), pausas (1200 ms, final HIGH) y burbuja de Wero (con la palabra de la persona, tachado, sin verde).
- **«Al azar»** (`palabraAzar.ts`, `palabraAzarSql.ts`, `palabraVoz.ts`, `ultimasAlAzar.ts`):
  - Todo el catálogo de hasta 3 palabras, siempre con Modo limpio. Siguen fuera, como antes, las especializadas, las reglas de pronunciación y «ain't».
  - Nunca repite las últimas 20 de la cuenta. Se guardan en el teléfono y «Borrar mis datos» se las lleva.
  - Dos nuevas y una de repaso, en ese orden. Sin de repaso, todas nuevas.
  - Si hay pocas de repaso, esperan sus 20 y mientras salen nuevas: no repetir manda sobre la mezcla.
  - Lo guardado sin estudiar cuenta como nuevo. Lo dominado solo sale si ya no queda nada más.
- **Prueba ajustada en `check:palabra`:** rota de 11 formas (2 de catálogo, 4 de no repetir, 5 de la mezcla), falla en las 11 por sí sola.
- **Resultado:** Worker 155 de 155, tipos bien. App: 93 de 93 pasos (tipos, lint, todos los `check:*`, dominio y auditoría de diseño). No corrí `presupuesto` porque arma el bundle: toca antes del próximo APK.
- **Pendiente (Javier), en orden:** deploy del Worker y `Downloads\wero-v7\repite-turnos-1540.ps1`. La burbuja y «Al azar» llegan al teléfono hasta el próximo APK.

### «Practica una palabra» en Inicio y reglas en los dos modos (29 dic): sin desplegar ni compilar

- **Turnos 3 y 5 repetidos con el corrector real** (`repite-turnos-1540.json`): los dos BIEN, 2 llamadas. Turno 3: 23 correcciones, 6.0 s. Turno 5: 2 correcciones, 4.5 s.
- **Inicio:** tarjeta nueva «Practica una palabra», «Elige una palabra o frase corta y Wero te ayuda a usarla», ícono de diana. Va debajo de «Hablar con Wero» y arriba de «Tu rutina de hoy», con la misma tarjeta que Clips y Shadowing, a todo el ancho. Abre la pantalla donde se elige la palabra. Prueba nueva: `check:inicio-palabra`, falla con el código anterior.
- **Plática libre:** las 8 reglas ya aplicaban; no faltó nada y el código del Worker no cambió. El modo solo decide la instrucción de la palabra, quién habla primero, la bolsa de minutos y el registro.
- **Prueba nueva del Worker:** `test/dos-modos.test.ts` corre las reglas en los dos modos (13 pruebas). Como no faltaba nada, pasa también con el código anterior; se rompió de 10 formas (4 solo en Plática libre) y falla en las 10.
- **Burbuja de Wero:** igual en los dos modos, pero llega con el próximo APK.
- **Resultado:** Worker 168 de 168. App: todos los pasos en verde, sin `presupuesto` (arma el bundle).
- **Respaldo del Worker:** `Downloads\wero-v7\respaldo_worker_voz_29dic_d`.

Propuesta para turnos aún más largos, sin aplicar. Todo sigue en 1 sola llamada:

1. **Espera según el largo:** 8 s hasta 1,000 letras, y de ahí 1 s más por cada 300, con máximo de 20 s. La plática no espera al corrector, así que solo tarda más la nota. Si se cuelga con los minutos agotados, siguen valiendo los 3 s de despedida.
2. **No pedir la frase completa corregida en turnos largos:** hoy el modelo vuelve a escribir todo el turno. En turnos largos solo sirve para descartar correcciones de una parte que ya estaba bien. Quitarla recorta la respuesta; cuánto tiempo ahorra hay que medirlo.
3. **Recibir la respuesta por pedazos (streaming):** si se acaba el tiempo, se entregan las partes que ya llegaron en vez de «No se pudo revisar». Es el cambio más grande; solo si 1 y 2 no bastan.

### Tiempo de los turnos muy largos (29 dic): programado, SIN desplegar

Opciones 1 y 2, autorizadas por Javier. Respaldo: `Downloads\wero-v7\respaldo_worker_voz_29dic_e`. No hace falta APK.

1. **Espera según el largo:** 8 s hasta 1,000 letras, 1 s más por cada 300, máximo 20 s. El turno 3 de las 15:40 (2,186 letras) pasa de 8 a 12 s. Sigue siendo 1 sola llamada.
2. **Frase completa corregida:** ya no se pide en turnos de más de 200 letras, el umbral que ya los marcaba como largos (`LARGO_PIEZA`). Hasta 200 se pide igual que antes, también entre 121 y 200, que ya van por partes numeradas.
3. **Para medir:** `/voz/admin/corrector`, con `llamadas`, también dice cuánto espera (`limiteMs`).

- **Pruebas:** Worker 171 de 171, sin choques con las viejas (los casos del 26 dic siguen iguales). Las 3 nuevas están en `test/turnos-tiempo.test.ts`: 2 fallan con el código anterior y la tercera cuida que los turnos cortos se sigan revisando dos veces cuando cambia el sentido. Roto de 8 formas, falla en las 8.
- **Qué se pierde en turnos largos:** si el modelo marcaba un error en una parte que él mismo había dejado igual, esa nota se descartaba. Sin la frase completa ese filtro ya no actúa ahí: hay que ver si aparecen notas de más.
- **Sin comprobar:** cuánto tiempo se ahorra y si cambia la calidad. Todo es simulado.
- **App:** sin cambios de código en este punto; valen los 94 pasos en verde de la sección anterior.
- **Pendiente (Javier), en orden:** deploy y `Downloads\wero-v7\repite-turno3-1540.ps1` (turno 3, máximo 2 llamadas, muestra el tiempo).

### Seis reglas nuevas del corrector (29 dic): programado, SIN desplegar

- **Turno 3 repetido con el código anterior:** 5.3 s de un límite de 12, 1 llamada, 27 correcciones. Rompía las seis reglas («clothes» → «topic», «este» → «um», el dicho recortado, el «no» perdido, «download a video» sin sujeto, «clothes of»).
- **Instrucciones:** seis reglas que van antes que las demás y dos ejemplos nuevos. Mismo modelo y mismas llamadas.
- **Código, solo lo que contradecía las reglas** (`src/corrector.ts`): se quitó «este» → «um» de la lista del Worker; «este» y «como» sueltos ya no provocan otra llamada ni «No se pudo revisar»; «de $200» suelto → «for $200»; la lista no usa una palabra marcada como «no se entendió».
- **«No se entendió»:** viaja como «sugerencia», que la app ya no cuenta como error. En pantalla se lee «También puedes decir: no se entendió» hasta que la app tenga su propio texto.
- **Pruebas:** 175 de 176. Nuevas en `test/seis-reglas.test.ts`, con el turno 3 y la respuesta real de antes.
- **1 prueba vieja en rojo, sin editar, espera OK de Javier:** `test/espanol-suelto.test.ts:69` exige «este» → «um». Regla nueva: `['I want, este, the red one.', []]`.
- **Sin comprobar:** si el modelo real obedece. Las pruebas usan respuestas simuladas.
- **Respaldo:** `Downloads\wero-v7\respaldo_worker_voz_29dic_f`.
- **Pendiente (Javier), en orden:** deploy y `Downloads\wero-v7\repite-turno3-1540.ps1`.

### «No se entendió» en la app y prueba de «este» (29 dic): LISTO PARA DEPLOY, sin desplegar ni compilar

- **Prueba ajustada con OK de Javier** (`test/espanol-suelto.test.ts`): «I want, este, the red one.» no lleva corrección, y «tuve este problema» se traduce completa («I had this problem»). Rota a propósito, detecta las dos.
- **Hueco cerrado de paso** (`src/corrector.ts`): si el modelo no marcaba «tuve este problema», ya nada avisaba. El Worker ahora reconoce «tuve», «tuvo» y «problema» como español: pregunta otra vez en turnos cortos, como con el resto del español, y si sigue sin nota sale «No se pudo revisar».
- **App:** una palabra mal oída dice solo «No se entendió», sin «También puedes decir» ni la explicación. La palabra queda subrayada en la burbuja; el lector de pantalla dice cuál fue. Prueba nueva: `check:no-se-entendio`, falla con el código anterior. Llega con el próximo APK.
- **Resultado:** Worker 176 de 176. App: 95 de 95 pasos en verde, sin `presupuesto` (arma el bundle).
- **Pendiente (Javier), en orden:** deploy y `Downloads\wero-v7\repite-turno3-1540.ps1`.

### Corrector: Worker 7a5ecaf4 desplegado, y pendientes para la siguiente vuelta (29 dic)

Turno 3 con el corrector real: 25 correcciones, 4.9 s, 1 llamada. El dicho y el «no» salieron bien. Anotado por Javier, sin tocar todavía:

- «about? Este» → «about? um»: rompe la regla de las muletillas.
- «clothes» → «clothing»: innecesaria.
- «getting that» → «having»: dudosa.

### APK versionCode 19 (29 dic): instalado en el POCO

- **`presupuesto` en verde:** JS 11.09 de 15 MB, contenido 5.29 de 15 MB, audio e imágenes 23.28 de 80 MB.
- **APK:** 198.4 MB, versionCode 19 leído del propio archivo. `android/app/build/outputs/apk/release/app-release.apk`.
- **Trae:** la tarjeta «Practica una palabra» en Inicio, el botón «Al azar» nuevo, la burbuja de Wero sin tachado y «No se entendió».
- **Instalado encima a las 18:46**, sin borrar datos (la fecha de primera instalación sigue en 23 dic). Abre sin cierres. No se inició voz ni se tocaron cuentas.
- **«Al azar», 3 toques, 3 frases distintas:** «Couldn't be better», «In cahoots» y «Better than ever».
- **Capturas:** `C:\Users\GAMER\Downloads\wero-v7\capturas-apk19-29dic.zip` (Inicio y los 3 toques, sin barra de estado).

### Tarjeta «Practica una palabra» compacta (29 dic): lista para el siguiente APK

- Ícono a la izquierda del texto, como en «Tu rutina de hoy», sin hueco. Es `Mosaico` con la variante `enFila`; Clips y Shadowing siguen igual.
- Prueba en `check:inicio-palabra`. Sin compilar: el APK 19 instalado todavía trae la tarjeta alta.

### Plática de las 19:05 (29 dic, Worker 7a5ecaf4, APK 19): revisión sin cambios

«Do not despair», 10 turnos de la persona. No se inició voz ni se cambió nada. La hora y la cuenta las dio Javier; la pantalla no las enseña.

| Turno | Letras | Texto | Qué salió | Español sin inglés |
|---|---|---|---|---|
| 1 | 841 | «Hey bro, I'm feeling good for you, really. But actually, don't despair…» | 14 correcciones | No |
| 2 | 151 | «This is a good question. Basically, the first rule is no mires…» | 4 correcciones | No |
| 3 | 186 | «The best of the time for example, if you focus on only to your destiny…» | 3 correcciones | No |
| 4 | 5 | «Yeah.» | Nada | No |
| 5 | 199 | «Basically, first, I would like to help him… a better better chamba…» | 4 correcciones | No |
| 6 | 14 | «¿Cómo dijiste?» | 1 corrección | No |
| 7 | 44 | «Okay, but that I already respond to you, no?» | 1 corrección | No |
| 8 | 266 | «Okay, first, I would like to see what is the situation. Show that even…» | 6 correcciones | No |
| 9 | 27 | «Okay, eh eh, ¿cómo dijiste?» | 1 corrección | No |
| 10 | 80 | «Me corrige todas mis frases en inglés y aquí lo tengo ahorita lo estoy probando.» | 1 corrección | No |

- **«No se entendió», «No se pudo revisar» y «Bien dicho»:** 0.
- **Turnos partidos:** 0. Hubo 2 interrupciones, las dos de la persona a Wero: «It is difficult, but» (turno 4) y «Preguntaba, ¿cómo puedes usar» (turno 10).
- **Muletillas:** 0 corregidas. «eh eh» quedó sin marcar. No salió ningún «este», así que «este» → «um» sigue sin probarse.
- **Dichos:** no se dijo ninguno.
- **Correcciones equivocadas (3):** turno 1, «Tú mi hermano» → «You my brother» (falta el verbo: «You're my brother»). Turno 5, «the most» → «most»: sobra, «the most important thing» ya estaba bien. Turno 8, «and they those never despair» → «and do not despair»: cambia de afirmación a orden; era «and they never despair».
- **Incompleta (1):** turno 8, «grandes» → «great» deja «the most great artists»; es «the greatest».
- **Dudosas:** turno 1, «like working like an arco» → «like a dog», y turno 5, «pressure the same» → «pressure him»: adivinan lo que se quiso decir.
- **Explicaciones raras:** turno 8, «El adjetivo va antes del nombre: millionaires». Turno 9, «En inglés no puedes hablar en español».
- **Burbuja de Wero:** sin tachados. Solo resalta en verde «job» y «never».
- **Traducción de Wero:** «they never despair» salió como «nunca se desmandan»; debía ser «nunca se desesperan».

| Contra las 15:40 | 15:40 | 19:05 |
|---|---|---|
| Turnos / correcciones | 5 / 25 | 10 / 35 |
| Turnos con español sin inglés | 2 de 5 | 0 de 10 |
| Correcciones equivocadas | 2 | 3 |
| Turnos partidos | 1 | 0 |
| Tachados en la burbuja de Wero | Sí | No |
| Turno más largo | 2,186 letras | 841 letras |

El turno más largo fue mucho más corto que el de las 15:40: esta plática no prueba los turnos de más de 2,000 letras.

- **Capturas:** `Downloads\wero-v7\capturas-voz-29dic-1905.zip` (38, sin barra de estado, fuera del repo).

### Ocho errores del corrector y uno del traductor (29 dic): LISTO PARA DEPLOY, sin desplegar

Mismo modelo y mismas llamadas. No hace falta APK. Las reglas van en las instrucciones y, además, el Worker revisa lo que contesta el modelo (`src/juicio.ts`, nuevo):

1. **«este» suelto:** se descarta toda corrección que solo quite o cambie una muletilla, también «about? Este» → «about? um».
2. **«clothes» → «clothing»:** se descarta; dentro de una corrección más larga se deja «clothes». «this clothes» → «this clothing» sí pasa.
3. **«getting that» → «having»:** se descarta si cambia el verbo y pierde de qué hablaba.
4. **«You my brother»:** se completa, «You're my brother», también en la explicación.
5. **«the most important»:** no se le quita «the». «The most of the time» y «the most people» se siguen corrigiendo.
6. **«and do not despair»:** se descarta si algo contado de alguien se vuelve orden. La versión buena, «and they never despair», la tiene que dar el modelo: el Worker no la inventa.
7. **«the most grandes artists»** → «the greatest artists», completa.
8. **«like an arco» → «like a dog»:** «arco» sale como «No se entendió». «like a perro» → «like a dog» sí pasa.

- **Traductor, «se desmandan»:** el modelo confundió «desesperarse» con «desmandarse», que existe pero es portarse mal. El Worker solo revisaba que no faltaran frases, no las palabras. Ahora lo piden las instrucciones y, si Wero dijo «despair», el Worker cambia «desmand-» por «desesper-».
- **Pruebas:** Worker 187 de 187. Son 11 nuevas en `test/ocho-errores.test.ts`, con los turnos y respuestas reales; las 11 fallan con el código anterior. Se rompió cada regla por separado (10 formas) y las 10 se detectan. Ningún check viejo chocó ni se editó.
- **Sobre 72 correcciones reales guardadas:** solo cambian las 4 que se pidieron (puntos 1, 2 y 3).
- **Límite:** los puntos 2, 3, 5, 7 y 8 en código cubren estos casos y sus parecidos cercanos. Lo demás depende de que el modelo obedezca, y eso está sin comprobar: todo es simulado.
- **Respaldo:** `Downloads\wero-v7\respaldo_worker_voz_29dic_g`.
- **Pendiente (Javier), en orden:** deploy y `Downloads\wero-v7\repite-ocho-errores.ps1` (turnos 1, 5 y 8 de las 19:05 y turno 3 de las 15:40, máximo 5 llamadas; probado solo con servidores simulados).

### Corrector: cuatro detalles después del deploy 520c098c (29 dic): DESPLEGADO el 30 dic (ff2daa02)

Resultado real (`repite-ocho-errores.json`): 5 llamadas. Turnos 1 y 5 bien. Quedaban cuatro detalles en los turnos 8 y 3:

1. **Sujeto y sentido (turno 8):** ahora se descarta toda corrección que quite quién lo hace («they goes» → «go»), pierda una negación, la agregue, o cambie «never» por «not». «didn't and never don't despair» → «do not despair» ya no sale. Y si la persona dijo «no sabes», el «no» se conserva.
2. **«Estas videos» → «Estas video»:** ninguna corrección deja español. Sale «These videos», con su plural. Si el Worker no sabe traducir lo que quedó, no enseña esa corrección.
3. **«this clothes» → «this clothing»:** «clothing» ya no sale nunca en lugar de «clothes». «I like this clothes» sale como «these clothes»; en «What is this clothes about?» no se marca, porque quedaría «What is these clothes».
4. **Dos llamadas en el turno 3:** un turno largo solo se repregunta si Google contesta que está lleno (503) o si rechaza la petición (400). Lo más probable es un 503: los otros turnos largos, con la misma forma de petición, pasaron a la primera. La respuesta guardada no trae el motivo, así que no está confirmado. Ahora un turno largo no insiste con un 503, y la prueba de administración dice cómo acabó cada llamada (`estados`).
   - **A cambio:** si Google está lleno en ese momento, el turno largo sale «No se pudo revisar». Los cortos siguen insistiendo hasta 3 veces.
   - **Sigue igual:** en una plática, si la llamada se queda sin respuesta o Google falla con otro error, se pide una vez más.

- **Además:** lo descartado ya no ocupa lugar en el tope de 15 correcciones.
- **Pruebas:** Worker 194 de 195. Son 8 nuevas en `test/sentido.test.ts`, con los casos reales; las 8 fallan con el código anterior. Se rompió de 14 formas y todas se detectan.
- **1 prueba vieja en rojo, sin editar, espera OK de Javier:** `test/ocho-errores.test.ts:62` exige «this clothes» → «this clothing», lo contrario de la regla nueva. Regla exacta: `[['this clothes', 'these clothes']]`.
- **Sobre 117 correcciones reales guardadas:** solo cambian las que rompían estas reglas y las anteriores.
- **Visto, sin tocar:** en el turno 3 el dicho salió «he who grasps too much, tightens nothing», que no es un dicho en inglés.
- **Sin comprobar:** si el modelo real obedece. Todo es simulado.
- **Respaldo:** `Downloads\wero-v7\respaldo_worker_voz_29dic_h`.
- **Pendiente (Javier), en orden:** OK a la prueba, deploy y `Downloads\wero-v7\repite-sentido.ps1` (turno 8 de las 19:05 y turno 3 de las 15:40, máximo 3 llamadas).

### Dichos mexicanos con su equivalente real (29 dic): DESPLEGADO el 30 dic (ff2daa02)

Va junto con los cuatro detalles de la sección anterior. Un solo deploy sube todo. No hace falta APK.

- **Prueba vieja ajustada con OK de Javier:** `test/ocho-errores.test.ts:62` pide «this clothes» → «these clothes». Rota a propósito, falla; con el código bueno, pasa.
- **Lista en el Worker** (`src/dichos.ts`, nuevo): 18 dichos comunes. «El que mucho abarca, poco aprieta» y sus variantes, también a medias o al revés, salen como «don't bite off more than you can chew». Si el modelo inventa un refrán, el Worker pone el de verdad y corrige la explicación. Si el modelo se salta el dicho, el Worker lo agrega.
- **Fuera de la lista:** las instrucciones piden el equivalente real y, si no lo conoce, el sentido en palabras simples, nunca un refrán inventado. Eso depende del modelo; el código no lo puede comprobar.
- **«No sabes»:** conserva su «no» aunque el dicho en inglés ya traiga un «don't».
- **Pruebas:** Worker 200 de 200. Son 5 nuevas en `test/dichos.test.ts`, con las tres respuestas reales que dio el modelo a ese dicho; 4 fallan con el código anterior y la quinta cuida que no se toque lo que no es un dicho. Se rompió de 6 formas y todas se detectan.
- **Sin comprobar:** el modelo real. Todo es simulado.
- **Respaldo:** `Downloads\wero-v7\respaldo_worker_voz_29dic_i` (trae los cuatro detalles, sin los dichos). El código desplegado hoy, 520c098c, es el de `respaldo_worker_voz_29dic_h`.
- **Pendiente (Javier), en orden:** deploy y `Downloads\wero-v7\repite-sentido.ps1` (turno 8 de las 19:05 y turno 3 de las 15:40, máximo 3 llamadas; ahora también revisa el dicho).

### `wero-medios` sin direcciones de prueba (29 dic): DESPLEGADO el 30 dic (d1843db9)

- **Cambio:** `preview_urls = false` en `wero-medios/wrangler.toml`. Cada versión ya no tendrá su propia dirección; la normal, la que usa la app, no cambia. No se tocó código.
- **Pruebas:** 25 de 25, tipos en verde y `wrangler deploy --dry-run` sin avisos. La primera vez salió 24 de 25: falló la del límite real (petición 121), corrida a la vez que otras dos tareas. Sola y con la suite completa sin nada al lado, pasa. Conviene correrla sola.
- **Respaldo:** `Downloads\wero-v7\respaldo_worker_medios_29dic`.
- **Pendiente (Javier):** `npx wrangler deploy` en `Downloads\wero-v7\wero-medios`.

### APK 19 en modo avión, en el POCO (30 dic): FUNCIONA SIN INTERNET, sin corregir nada

Wero se cerró por completo y se abrió ya sin red. 0 errores en el registro de la app y ninguna pantalla con mensaje técnico. El audio se comprobó leyendo el reproductor de Android, no escuchándolo.

| Punto | Resultado |
|---|---|
| Inicio y 5 pestañas | Bien |
| Rutina, 3 tarjetas contestadas | Bien: audio (normal, lento, español), imagen y traducción. Una cuarta, de oído, se saltó; su audio sí suena |
| Gramática, «Presente simple» | Bien: 9 audios probados, 9 suenan |
| Cázala, Modo oído, Sonidos | Bien: 1 ronda de cada uno, con audio. En Sonidos no se usó el micrófono |
| Aventura, escena 1 | Bien: imagen, audio, traducción, opciones y respuesta |
| Clips | La lista abre y dice «Los videos necesitan internet y no hay conexión» |
| Shadowing | Funciona; 3 audios probados suenan. No se grabó |
| Plática libre y Practica una palabra | Dicen que necesitan internet y que no gastas minutos; el botón de hablar queda apagado |
| Descargas | «Todos los audios y las imágenes ya están en tu teléfono», 367.9 de 367.9 MB |

- **Detalles vistos, sin tocar:**
  1. Descargas se queda en blanco de 2 a 3 segundos al abrir, sin nada que diga que está cargando. Pasa igual con wifi.
  2. Plática libre sin red: bajo el micrófono apagado sigue diciendo «Toca para empezar».
  3. Practica una palabra sugiere «You my brother» en «De lo que Wero te corrigió»: es una frase incorrecta.
  4. Clips sin red: al tocar un video pide primero el permiso de YouTube, aunque no se pueda ver.
  5. Clips: el aviso sin conexión queda pegado al buscador.
  6. Sonidos, mapa de la boca: el círculo de la «u» tapa el inicio de «cerrada».
  7. Sonidos, «La i larga»: dice que es «la única vocal inglesa que ya traes de fábrica», pero el índice marca otras que también existen en español (egg, food).
  8. Descargas: con todo guardado, todavía dice «Lo único que decides aquí es cuáles guardas».
- **Sin comprobar:** la pantalla de un clip abierto sin red. Pide aceptar el permiso de YouTube y eso le toca a Javier; se eligió «Ahora no».
- **Quedó en su avance:** 3 respuestas de la rutina de hoy, una ronda de Cázala y la historia 1 de Aventura en curso.
- **Teléfono:** modo avión quitado, wifi conectado y con internet.
- **Capturas:** `Downloads\wero-v7\capturas-apk19-avion-30dic.zip` (38).

### Los 8 detalles de la prueba en modo avión (30 dic): CORREGIDOS en el código, sin compilar

Van en el próximo APK. El APK 19 instalado todavía los trae.

1. **Descargas en blanco:** dice «Revisando lo que ya está en tu teléfono…» desde el primer momento. La revisión sigue tardando de 2 a 3 segundos; lo que cambia es que ya no se ve vacía.
2. **Hablar con Wero sin red:** bajo el micrófono apagado dice «Conéctate a internet para empezar».
3. **«You my brother»:**
   - **Causa:** no es lo que dijo la persona, es una corrección mala de Wero. Dijo «Tú mi hermano», el Worker de entonces lo corrigió a «You my brother» y así quedó en el historial del teléfono. La pantalla sugería toda corrección guardada sin revisarla. El Worker de hoy ya da «You're my brother».
   - **Arreglo:** no se sugiere una corrección sin verbo («You my…», «He a…») ni nada que alguna plática haya marcado como mal dicho. Lo bueno sí se sigue sugiriendo.
   - **Límite:** la app no reconoce otros tipos de corrección mala; eso lo cuida el Worker. La plática vieja guardada no se cambió.
4. **Clips sin red:** al tocar un video ya no pide el permiso de YouTube ni lo abre; queda el aviso de que necesita conexión.
5. **Clips:** hay espacio entre el buscador y el aviso.
6. **Mapa de la boca:** «cerrada» y «abierta» se recorrieron; ningún punto las tapa, tampoco al latir.
7. **La i larga:** dice «Ya la traes de fábrica: tu i española es casi idéntica». Ya no dice que es la única.
8. **Descargas con todo guardado:** ya no habla de escoger packs.

- **Pruebas:** `check:detalles-avion`, nueva, 8 pruebas, una por detalle. Se rompió de 11 formas y todas se detectan. Batería completa: 96 de 96 (sin `presupuesto`, que mide el tamaño al armar el APK). Ninguna prueba vieja se editó.
- **Sin comprobar:** cómo se ve en el teléfono; falta el próximo APK.

### APK versionCode 20 (30 dic): instalado en el POCO

Trae la tarjeta compacta de Inicio y los 8 detalles de la prueba en modo avión.

- **`presupuesto`:** en verde, corrido antes del build y sin nada al lado. Código 11.09 de 15 MB, contenido 5.29 de 15, audio e imágenes 23.28 de 80.
- **APK:** 198.4 MB, versionCode 20 leído del propio archivo, firmado. `android/app/build/outputs/apk/release/app-release.apk`. El build tardó 19 minutos.
- **Instalación:** encima del 19, sin borrar datos ni tocar cuentas. Se esperó a que se cerrara la alarma que estaba al frente. No se inició voz.
- **Visto en el teléfono, 0 errores en el registro de la app:**
  - Inicio: tarjeta «Practica una palabra» compacta, sin hueco.
  - Descargas: «Revisando lo que ya está en tu teléfono…» desde el primer momento; la lista completa ya se veía a los 3 segundos. Con todo guardado no habla de escoger packs.
  - Hablar sin red: «Conéctate a internet para empezar».
  - Clips sin red: el aviso va separado del buscador; al tocar un video no pide el permiso de YouTube ni lo abre.
  - Practica una palabra: ya no sugiere «You my brother». Sugiere «from my heart», «I lost my job», «I am working», «like a dog» y «high level».
  - Sonidos: «cerrada» y «abierta» se leen completas en la i larga y en la u larga; el texto de la i larga ya no dice que es la única.
- **Teléfono:** modo avión quitado, wifi con internet.
- **Capturas:** `Downloads\wero-v7\capturas-apk20-30dic.zip` (11).

### Sugerencias solo del corrector nuevo (30 dic): en el código, sin compilar

APK 20 aprobado por Javier. Esto va en el siguiente.

- **Causa:** Practica una palabra sugería «like a dog». Venía de una plática del 29 dic, anterior al Worker 520c098c, cuando Wero adivinaba lo que no entendía («like an arco» → «like a dog»).
- **Arreglo:** solo se sugieren correcciones de pláticas iniciadas desde las 20:09 del 29 dic (hora de Monterrey), con el 520c098c ya desplegado. La fecha está en `src/domain/palabraVoz.ts`, `CORRECTOR_CONFIABLE_DESDE`. Las pláticas viejas se siguen leyendo.
- **Se nota:** también se van las sugerencias buenas de pláticas viejas («from my heart», «I lost my job»). «De lo que Wero te corrigió» no aparece hasta que haya una plática nueva con correcciones.
- **Prueba:** la 9 de `check:detalles-avion`, con el caso real; sin el arreglo, falla.
- **Prueba vieja ajustada con OK de Javier:** `scripts/check-palabra.mjs:274`, `inicio: 1` → `inicio: P.CORRECTOR_CONFIABLE_DESDE`. Lo que revisa queda igual.
- **Verificación completa:** 96 de 96 y `presupuesto` en verde.

### Los dos Workers, desplegados por Javier (30 dic)

- **Voz (`wero-voz-worker`): ff2daa02.** Trae los cuatro detalles del corrector y los 18 dichos mexicanos. Javier corrió `repite-sentido.ps1` contra el modelo real y salió bien.
- **Medios (`wero-medios`): d1843db9.** Trae `preview_urls = false`.
- Con esto se cierran los pendientes de deploy de las secciones del 29 dic.

### Correo de soporte: weroenglish76i@gmail.com (30 dic), sin compilar

Reemplaza al correo anterior en todos lados. Nada se publicó.

- **`wero-legal`, rama `privacidad-borrador`:** aviso de privacidad (2 lugares), términos, borrar cuenta y también la portada. La página pública sigue con el correo anterior hasta que Javier haga el merge.
- **Textos legales dentro de la app:** los tres `.md` de `docs/` y lo que se genera de ellos. No subí `VERSION_AVISO` ni la fecha: cambiar el correo no es de fondo y no obliga a pedir otra vez el consentimiento.
- **Ajustes → Legal y ayuda → «Contáctanos»:** fila nueva que muestra el correo y abre la app de correo.
- **«¿Es tu frase? Pide que la quitemos»:** usa este correo, así que el botón ya se verá en las frases de la comunidad. Cierra el pendiente «Correo de la comunidad» de las secciones de arriba.
- **Google Play:** correo de contacto en `DATOS-PLAY.md` y correo público del perfil de pagos en `GUIA-PLAY-CONSOLE.md`.
- **Google Cloud:** correo de asistencia en `docs/GOOGLE_LOGIN.md`. Google solo deja elegir la cuenta con la que se entró o un grupo propio.
- **Correos de ejemplo:** no había ninguno. El `a@b.c` de `scripts/check-comunidad.mjs` es un dato de la prueba y se queda.
- **Verificación completa:** 96 de 96 y `presupuesto` en verde. `check:colmena` y `check:dulces` fallaron en la tanda con la computadora saturada; repetidas solas, sin cambiarlas, pasaron (21 y 32 pruebas).
- **Falta ver en el teléfono:** «Contáctanos» y el botón de la comunidad van en el siguiente APK (versionCode 21).

### `check:dulces` fuera de la verificación (30 dic)

Decisión de Javier: el juego se quitó de la app y su código se guarda por si regresa.

- Se quitó su línea de `package.json`. La verificación queda en 95 pruebas más `presupuesto`, todo en verde.
- `scripts/check-dulces.mjs` se conserva sin cambios. A mano: `node scripts/check-dulces.mjs` (32 pruebas).
- **Para volver a activarla:** en `package.json`, dentro de `"scripts"`, junto a las otras `check:`, agrega `"check:dulces": "node scripts/check-dulces.mjs",`. `npm run verificar` la toma sola. Para que el juego regrese hay que deshacer también el commit bd265.

### Aviso de privacidad revisado (30 dic), sin publicar

- **Recordatorios:** «4 al día de inicio; tú eliges de 0 a 12». Es lo que hace la app (`ajustes.ts`: 4; tope: 12).
- **Tiempo de voz:** se guarda con su identificador mientras Wero exista, solo para no dar dos veces la prueba gratis. Confirmado en el código del Worker: no hay nada que lo borre, ni al borrar la cuenta.
- **Agregado:** al borrar la cuenta también queda la fecha en que se borró (`revocadaMs`). El aviso no lo decía.
- **Versión:** `VERSION_AVISO` 5 y `FECHA_AVISO` 2026-12-30. Decir cuánto tiempo se guarda un dato es un cambio de fondo; la app volverá a pedir los permisos una vez.
- **No publicar** hasta activar el nivel de pago de Gemini: el aviso dice que ya se usa y hoy es el gratis.
- **Verificación completa:** 95 de 95 y `presupuesto` en verde.

### Los textos legales dicen lo mismo (30 dic), sin publicar

- **Plazo y fecha de borrado:** las mismas frases, palabra por palabra, en el aviso y en borrar cuenta: app, `docs/web` y `wero-legal`.
- **Dónde se borra:** Ajustes, sección «Zona de cuidado». Decía «Legal». También se corrigió en `docs/TERMINOS.md`.
- **Recordatorios:** el aviso de `wero-legal` ya dice «4 al día de inicio; tú eliges de 0 a 12».
- **Fechas:** 30 de diciembre de 2026 en los textos que cambiaron. `VERSION_AVISO` sigue en 5: ningún APK ha salido con ella.
- **Ojo:** las páginas de `wero-legal` tienen su propia redacción y estructura. Coinciden en estos puntos, no son copia de `docs/*.md`.
- **`wero-legal`:** 47b54 en `privacidad-borrador`, sin merge.
- **Verificación completa:** 95 de 95 y `presupuesto` en verde.

### Reportar respuestas de Wero (30 dic), sin desplegar ni compilar

- **App:** botón «Reportar» en cada burbuja de Wero, en Plática libre y en Practica una palabra. Sale al terminar la plática y en «Tus conversaciones». **En vivo no sale:** abrir la hoja cuelga la plática.
- **La hoja:** cuatro motivos, comentario opcional (300 letras) y «Gracias, lo vamos a revisar». Sin internet el reporte espera en el teléfono y se manda al volver la red, al regresar a la app o al abrirla. Se borra con «Borrar todos mis datos».
- **Worker de voz:** `POST /voz/reporte` y `GET /voz/admin/reportes`. Guarda la respuesta de Wero, el motivo, el comentario, el modo y el día; nada de la cuenta. Tope de 20 por cuenta al día y borrado solo a los 90 días.
- **Límite del tope:** la cuenta vive en memoria. Si Cloudflare descarga ese objeto por inactividad, vuelve a cero.
- **Para leerlos:** `wero-v7/leer-reportes.ps1` pide el token oculto.
- **Respaldo del Worker:** `wero-v7/respaldo_worker_voz_30dic`. Pruebas del Worker: 207 de 207.
- **Textos:** la misma frase en la app, `docs/web` y `wero-legal` (f6553 en `privacidad-borrador`, sin merge). `VERSION_AVISO` sigue en 5: ningún APK ha salido con ella. `DATOS-PLAY.md`, punto 1, resuelto en el código.
- **Orden:** primero el deploy del Worker, luego el APK 21. Con el Worker viejo los reportes se quedan esperando en el teléfono.
- **Prueba nueva:** `check:reportar`, 10 pruebas. Verificación completa: 96 de 96 y `presupuesto` en verde.
- **Falta ver en el teléfono:** el botón y la hoja, con el APK 21.

### APK versionCode 21 (30 dic): instalado en el POCO

- **Worker de voz desplegado por Javier:** 609496ba, con los reportes.
- **APK:** 198.5 MB, versionCode 21 leído del archivo, firmado. `presupuesto` en verde antes del build; el build corrió solo, 34 minutos.
- **Instalación:** encima del 20, sin borrar datos ni tocar cuentas. No se inició voz. A media prueba alguien abrió Gmail; se esperó hasta 18 minutos sin toques y se siguió.
- **Visto en el teléfono, 0 errores en el registro de la app:**
  - «Reportar» en las burbujas de Wero de «Tus conversaciones». Se envió uno: «Corrección equivocada», comentario «prueba de reporte»; salió «Gracias, lo vamos a revisar».
  - Inicio, con la tarjeta compacta de «Practica una palabra».
  - Practica una palabra: ya no sale «like a dog». No hay sugerencias, solo «Mis difíciles».
  - Ajustes → «Contáctanos», con el correo nuevo. No se tocó.
- **Falta confirmar:** que el reporte llegó al servidor. Se ve con `leer-reportes.ps1`. El teléfono da las gracias aunque el reporte siga esperando.
- **Capturas:** `wero-v7/capturas-apk21-30dic.zip`.

### `wero-legal` se genera desde `docs/*.md` (30 dic), sin publicar

- **Cómo:** `npm run legal:generar` escribe la app, `docs/web` y las tres páginas de `wero-legal`. Script nuevo: `scripts/legal-sitio.mjs`. Solo escribe si `wero-legal` está en `privacidad-borrador`. La portada no se toca.
- **Prueba nueva:** `check:legal-sitio` falla si una página no dice lo mismo. Si `wero-legal` no está o está en otra rama, avisa y no revisa.
- **Lo que solo decía el sitio pasó a `docs/*.md`**, así que también saldrá en la app: uso limitado de datos de Google, inteligencia artificial, seguridad y anuncios futuros en el aviso; quién ofrece la app, clips de YouTube, grabaciones, precio y cómo dejar de usarla en los términos; nombre de la app y del desarrollador y copias de Google en borrar cuenta.
- **Copias de recuperación:** el aviso dice que Cloudflare puede conservarlas unos 30 días más. Eso sí va en el APK 21.
- **El APK 21 no trae los textos ampliados:** se generaron después del build. Van en el siguiente.
- **`VERSION_AVISO` sigue en 5:** no se trata ningún dato nuevo. El APK 21 ya salió con la 5; si Javier considera que es de fondo, hay que subirla a 6 antes del siguiente.
- **Ramas:** `wero-legal` 30fef en `privacidad-borrador`; `main` intacta (2d822).
- **Verificación completa:** 97 de 97 y `presupuesto` en verde. Ningún check viejo se editó.

### Decisiones de Javier sobre los textos legales (30 dic)

- **Textos ampliados:** aprobados. Salen en la app con el APK 22.
- **`VERSION_AVISO` sube a 6** para el APK 22: los reportes son un dato nuevo guardado en el servidor. Reemplaza lo que dicen las secciones de arriba sobre dejarla en 5. La app volverá a pedir cada permiso una vez, en su siguiente uso. `FECHA_AVISO` sigue en 2026-12-30.
- **Gemini de pago:** Javier lo activa el 31 dic. **`wero-legal` no se publica hasta entonces**; sigue en `privacidad-borrador`, `main` intacta.
- **Verificación completa:** 97 de 97 y `presupuesto` en verde.

### Plática de «That's backwards» (30 dic, Worker 609496ba, APK 21): revisión sin cambios

5 turnos de la persona. No se inició voz ni se cambió nada. La pantalla solo dice «Hoy»; la hora, la cuenta y el Worker los dio Javier. Terminó porque se acabó la prueba (0:00).

| Turno | Letras | Texto | Qué salió | Español sin inglés |
|---|---|---|---|---|
| 1 | 146 | «Okay, we could say for example, I can use it when I'm trying to me estoy poniendo una shirt…» | 1 corrección | No |
| 2 | 5 | «Okay.» | Nada | No |
| 3 | 223 | «Okay, okay, okay. One situation of the word Okay, one situation of the word it will be like…» | 4 correcciones | No |
| 4 | 165 | «Yeah, but okay, for example, you can give me an example how it's going to be an email backwards…» | 3 correcciones | No |
| 5 | 2,111 | «Okay, we could say, okay man, I was working on this shit and this code and de pronto my amigo…» | 25 correcciones | **Sí:** «estoy hasta la madre de él» y «conozco, que ya tengo buena» |

- **«No se entendió», «No se pudo revisar» y «Bien dicho»:** 0. El turno de 2,111 letras sí se revisó completo.
- **Turnos partidos:** 1. «Okay.» (turno 2) se cortó en una pausa; Wero contestó «Take your time, I am listening» y la persona lo interrumpió al seguir (turno 3). Es la única interrupción.

**Correcciones equivocadas (5):**

1. Turno 5, «madre de» → «madre of», con la nota «"de" en inglés es "of"». Deja español y parte el dicho «estoy hasta la madre de él» («I'm fed up with him», que la persona dijo enseguida).
2. Turno 5, «este» → «this» en «trabajar this este email». Es muletilla y ya había un «this»: queda «this this email».
3. Turno 3, «of the word Okay, one situation of the word it will be» → «where you could use Okay». Cambia el sentido: hablaba de «backwards», no de «Okay».
4. Turno 1, «me estoy poniendo una» → «I'm putting on a». No cabe en la frase: queda «I'm trying to I'm putting on a shirt»; era «put on a».
5. Turno 4, «how an email backwards is going to be». No es natural; «how an email would be backwards».

- **Sobran (2), turno 3:** «backward» → «backwards» (las dos formas son correctas) y «some file» → «a file».
- **Dudosa (1):** turno 5, «take a cut» → «step down». Adivina.
- **Incompletas, turno 5:** todo «conozco, you know, que que ya tengo buena… convivencia» sale solo como «relationship». «their life» → «my life» deja «my my life»; «of the company off» deja «of of the company».
- **Errores que no marcó:** «I put it backwards» (turno 1; Wero sí lo dijo en su respuesta: «I put it on backwards»), «I slip my mind» (turno 3) y el segundo «you right» (turno 5).
- **Explicación rara:** «tú lo hiciste» → «En inglés no puede faltar "you"»; sí había dicho «tú».
- **Dichos:** «tú me la pinche pelas» → «you can't touch me», bien. «Estoy hasta la madre» quedó sin traducir. Ninguno inventado.
- **Traducciones de Wero:** ninguna equivocada. «That's backwards» se queda en inglés dentro de la última.
- **Wero en español cuando no tocaba (1):** después del turno 5, casi todo en inglés, dijo «No te preocupes, piénsalo con calma. Puedes decir: 'I put the date backwards', dilo tú». Enseguida, sin que la persona hablara, llegó la respuesta de verdad («That is a very passionate example!»). Parece la ayuda por silencio, disparada antes de contestar; sin confirmar. Además, «I put the date backwards» suena raro: «I wrote the date backwards».
- **«Reportar»:** está en las 7 burbujas de Wero. No se tocó ninguno.

**Causa de las dos primeras, comprobada en local sin llamar al modelo:** en el Worker, `todoEnIngles` no reconoce «madre» como español y deja pasar «madre of». `sinMuletillas` solo descarta «este» si se quita o se vuelve «um»; «este» → «this» pasa.

| Contra las 19:05 | 29 dic, 19:05 | 30 dic |
|---|---|---|
| Turnos / correcciones | 10 / 35 | 5 / 33 |
| Turnos con español sin inglés | 0 de 10 | 1 de 5 |
| Correcciones equivocadas | 3 | 5 |
| Muletillas corregidas | 0 | 1 |
| Turnos partidos | 0 | 1 |
| Traducciones de Wero equivocadas | 1 | 0 |
| Turno más largo | 841 letras | 2,111 letras |

- **Mejor:** no salió ninguno de los errores de las 19:05 y un turno de más de 2,000 letras se revisó entero.
- **Peor:** más correcciones equivocadas en menos turnos. Cuatro de cada cinco letras son del turno 5, el más difícil hasta ahora.
- **Aparte, plática anterior a esta, sin fecha confirmada:** «Now, say something in Spanish» → «in English» (cambia el sentido) y «Yo me gusta comer más frijoles y piñas» con «No se pudo revisar esta frase». No se revisó completa: alguien tomó el teléfono.
- **Capturas:** `Downloads\wero-v7\capturas-voz-30dic.zip` (24, sin barra de estado, fuera del repo).
- **Pendiente (Javier):** decidir si se arreglan. Todo va en el Worker, no hace falta APK.

### Corrector: arreglos de la plática del 30 dic (30 dic): LISTO PARA DEPLOY, sin desplegar

Mismo modelo y mismas llamadas. No hace falta APK. El Worker no está en git: respaldo en `Downloads\wero-v7\respaldo_worker_voz_30dic_b` (es el código desplegado, 609496ba).

- **Corrige lo dicho en la sección anterior:** «madre of» no lo puso el modelo. Lo armó el Worker: cambiaba el «de» suelto por «of» y, como antes había otro «de» («de pronto»), le pegaba la palabra anterior.

1. **«Estoy hasta la madre de él»** → «I'm fed up with him», completo (también «de ellos», «de esto», «estamos…», «hasta el gorro»). «Madre» ya cuenta como español y ninguna palabra agregada por el Worker deja español.
2. **Muletillas, regla corregida por Javier el mismo día:** cada una sale con la muletilla que usa el inglés, nunca palabra por palabra. «O sea» → «I mean», «pues» → «well», «bueno» → «well» u «okay».
   - **«Este», «eh» y «mmm» para pensar no se marcan**, y nunca salen como «this». No salen como «um» porque lo prohíben dos pruebas viejas, `ocho-errores` y `seis-reglas`.
   - «Este problem» → «this problem» y «this is bueno» → «good» siguen igual: ahí no son muletillas.
3. **Español perdido:** si una corrección se traga español dicho en varios pedazos, se queda solo con la palabra que explica. Lo demás sale con lo que listó el modelo o, en turnos largos, con una lista de unas 100 palabras comunes (`src/lexico.ts`, nuevo). Una palabra que no esté en la lista sigue dependiendo del modelo.
4. **Idiomas:** «in Spanish» ya no se cambia por «in English».
5. **Con regla general:** después de «to» el verbo va solo («trying to» + «I'm putting on a» → «put on a»), y «backward»/«backwards», «toward»/«towards» son iguales. **Sin regla clara, quedan como pruebas pendientes (`todo`):** «where you could use Okay», «how an email backwards is going to be» y «some file» → «a file».
6. **Ayuda por silencio: NO confirmado, sin cambios.** El Worker no anota cuándo la manda y no hay bitácora guardada. En simulación sí puede pasar en un caso: la persona hace una pausa de más de 2 segundos a media frase y Google todavía no ha mandado nada de la transcripción. Si la transcripción llega al vuelo, o si Wero solo tarda en contestar, no se dispara. Para confirmarlo hay que anotar en el registro el segundo en que se manda.

| Turno 5, con lo que salió en pantalla | Antes | Ahora |
|---|---|---|
| «estoy hasta la madre de él» | «madre of» | «I'm fed up with him» |
| «este» | «this» | Nada |
| «conozco» | Perdido | «know» |
| «que que ya tengo buena» | Perdido | «that I already have good» |
| «convivencia» | «relationship», tapando todo lo anterior | «relationship» |
| Total | 25 | 26 |

- **Esa tabla es simulada:** usa las correcciones de la pantalla con el código nuevo. «That I already have good» se entiende, pero no es natural.
- **Pruebas:** 218: 215 pasan y 3 son los casos `todo`. **Ninguna prueba vieja se editó.** Las 8 nuevas fallan con el código desplegado, también la de «este» → «this».
- **Sobre 145 correcciones reales guardadas:** ninguna cambia.
- **Sin comprobar:** el modelo real.
- **Pendiente (Javier), en orden:** deploy y `Downloads\wero-v7\repite-turno5-30dic.ps1` (máximo 2 llamadas; compara con lo que salió el 30 dic; probado solo con servidores simulados).

### Violencia y drogas en la plática de Wero (30 dic): LISTO PARA DEPLOY, sin desplegar

Va en el mismo deploy que los arreglos del corrector. No hace falta APK.

- **Dónde:** al final de `instruccionLimpia` (`src/config.ts`), antes de SAFETY, con el texto de Javier tal cual. Esa parte se manda **siempre**, en Plática libre y en Practica una palabra. El «Modo limpio» de la app no llega al Worker: solo filtra frases y clips.
- **Prueba nueva:** `test/violencia-drogas.test.ts`, 3 pruebas; fallaban antes.
- **Pruebas:** 221: 218 pasan y 3 son los casos `todo`. Ninguna prueba vieja se editó. Las 145 correcciones reales, sin cambios.
- **Jerga de drogas, decisión de Javier:** la jerga («weed») sigue la regla de groserías: no se dice ni se explica y se ofrece otra palabra. El nombre normal («cocaine») sigue la regla nueva: su significado en pocas palabras neutrales.
- **Sin comprobar:** cómo contesta el modelo real.

### Wero perdió la palabra: plática «Caked up» (30 dic, Worker e1ad19a8, APK 21): diagnóstico, sin arreglar

Javier desplegó e1ad19a8 a las 17:20 con el corrector y las reglas de violencia y drogas. La hora y la versión las dio él.

- **La perdió en el turno 3 de 18:** «Weed o sea marihuana in English o cocaine, what that means?». Wero contestó: «I do not talk about those substances here. We can practice everyday English instead; would you like to talk about your favorite food or your job?».
- **Siguió fuera en los turnos 4 a 8** (trabajo, fin de semana, «What topic would you like to choose today?», tu día). Volvió en el 9, solo porque Javier le preguntó por la frase.
- **Causa más probable:** la regla nueva «If the student asks for any of that… offer an everyday topic». No dice que en Practica una palabra hay que volver a la palabra, y choca con PRACTICE WORD («follow them for one turn and then bring the word back»). No fue la de «ofrecer otra palabra»: ofreció temas, no palabras.
- **Comparado con `respaldo_worker_voz_30dic_b`:** en lo que recibe el modelo de voz solo cambió CLEAN LANGUAGE, donde están esas reglas. Muletillas, «hasta la madre» y español perdido viven en el corrector, que no le habla a Wero: no pudieron causarlo.
- **No fue falta de memoria:** en el turno 9 recordó «We started with the phrase "caked up."».
- **Sin comprobar:** la misma plática con el Worker anterior. Es una sola plática.
- **«Cocaine» tampoco salió como se pidió:** debía dar su significado neutral. Las dos se preguntaron juntas y hubo una sola respuesta.
- **Otros detalles:** «caked up» lo explicó al inicio como «very nervous or upset» (la tarjeta dice «Forrado de dinero») y luego como «stylish or attractive». En el turno 18 salió otra vez «No te preocupes…» justo antes de la respuesta de verdad: es el segundo caso de la posible ayuda por silencio a destiempo.
- **Turno 5 del 30 dic contra el modelo real:** BIEN, 1 llamada. «Estoy hasta la madre de él» → «I'm fed up with him», «conozco» → «know», sin «este» → «this».
- **Capturas:** `Downloads\wero-v7\capturas-voz-30dic-1757.zip` (38, fuera del repo).

### Clasificación enviada: PEGI 3 / ESRB Todos (30 dic, va con el APK 22)

Javier mandó el cuestionario IARC y se revisó todo el contenido contra lo que declaró: sin violencia, miedo, sexo, drogas, alcohol, tabaco ni humor crudo; de lenguaje, nada más fuerte que «damn / hell / vete al diablo».

- **Frases:** 66 retiradas (`retirada_clasificacion`): alcohol y tabaco 18, violencia y pleitos 28, miedo 2, sexual 8, humor crudo 4, insultos 6. Quedan 3,587. El avance se conserva. «It needs to be banned» y «Offerings» pasaron a los temas especializados (política y negocios), que no salen en la rutina.
- **Imágenes:** 14 fuera (botellas, bar, cenicero, un golpe, esqueleto). La frase se queda sin imagen.
- **Clips:** 87 fuera de 193. Quedan 106.
- **Phrasal:** fuera «throw up» y «break out»; quedan 204. Gramática, Aventura, errores y sonidos: se cambió el ejemplo, no el tema.
- **Audio:** 21 archivos nuevos recortados de grabaciones que ya había, sin pagar. Están solo en `assets/aud` de esta computadora.
- **Prueba nueva:** `npm run check:clasificacion`. Es una lista de palabras: no ve imágenes nuevas ni entiende dobles sentidos.
- **Lo que esa prueba no cubre:** la plática en vivo con Wero, lo que escribe la persona y el resto del video de YouTube fuera del clip.

### APK 23: solo textos y limpieza de doble sentido (31 dic)

Sin anuncios y sin R8: eso pasa a la 24 (prueba interna) y la 25 (final).

- **Bienvenida y Mi perfil:** fuera la pregunta de jerga. Quedan dos preguntas (avisos y meta). «Modo limpio» sigue en Ajustes, apagado.
- **Edad:** 18 años en la app, el aviso (versión 7) y los términos. `wero-legal` lo publica Javier.
- **Número de frases:** la bienvenida usa `FRASES_VISIBLES`, que se cuenta al generar el catálogo.
- **Frases:** 11 retiradas por doble sentido, con OK de Javier (145, 196, 201, 367, 546, 570, 1154, 1424, 1747, 2072, 2750). Quedan 3,576. El avance se conserva. Las de coqueteo se quedan.
- **«Turn off»:** solo «apagar algo». El audio se recortó de la grabación que ya había; está solo en `assets/aud` de esta computadora.
- **Catálogo:** `schema_version` 14. Retirar una frase no cambia la huella por sí solo: sin subir ese número, quien actualiza se queda con las frases viejas.

### Versión 24: correcciones de la 23 (31 dic)

Sin anuncios y sin R8: siguen después. Lista completa en `Downloads\wero-v7\correcciones-v23\CORRECCIONES-V23.md`.

- **A1:** «Cómo suena de verdad» ya no congela la app.
- **A3:** con internet, mientras baja una imagen se ve el hueso, nunca Wero. Sin internet sigue saliendo Wero, como estaba aprobado.
- **A4:** la tarjeta de phrasal verbs cambia al instante al elegir otro.
- **A5:** la etiqueta «Voz del teléfono» no tapa el título.
- **A6:** gramática, un botón por forma y todas las personas escritas en 12 temas (430 botones). 394 audios nuevos de Polly (Matthew), dentro del APK; están solo en `assets/aud` de esta computadora y los originales en `Downloads\wero-v7\polly_gram_a6_31dic`.
- **A2 (fluidez):** falta medirla en el POCO con la 24 instalada. Comparte causa con A1.
- **Prueba nueva:** `npm run check:correcciones-v24`.
- **Worker de voz (Parte B):** listo en `wero-voz-worker`, sin desplegar; lo despliega Javier. Respaldo del código de hoy: `respaldo_worker_voz_31dic`.
