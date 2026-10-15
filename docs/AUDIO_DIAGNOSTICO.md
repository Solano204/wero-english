# Diagnóstico del audio

Cómo averiguar qué pasa con el sonido de Wero en un teléfono de verdad, sin cable.

- [La causa de la falla de 1.3.1](#la-causa-de-la-falla-de-131)
- [La arquitectura de 1.3.2](#la-arquitectura-de-132)
- [Diagnóstico dentro de la app](#diagnóstico-dentro-de-la-app)
- [Log nativo sin cable (depuración inalámbrica)](#log-nativo-sin-cable-depuración-inalámbrica)
- [Qué buscar en el log](#qué-buscar-en-el-log)
- [Si vuelve a pasar](#si-vuelve-a-pasar)

---

## La causa de la falla de 1.3.1

**Síntoma:** a los 2-3 minutos de uso, en todos los modos y en todos los teléfonos, el audio deja de
sonar entero (voces, lecturas, fonemas y efectos). No hay crash ni mensaje: la app sigue avanzando en
silencio. A los 5-10 minutos vuelve solo, sin cerrar la app.

**Causa:** en `expo-audio` 57, `player.remove()` **no libera el player nativo**. Es, literalmente, una
línea:

```kotlin
// node_modules/expo-audio/android/.../AudioModule.kt
Function("remove") { player: AudioPlayer ->
  players.remove(player.id)   // solo lo saca del registro del módulo
}
```

El `ExoPlayer` —con su `AudioTrack`, su decodificador `MediaCodec` y su `MediaSession`— se libera en
`BaseAudioPlayer.sharedObjectDidRelease()` → `releasePlayer()` → `ref.release()`, y eso solo ocurre
cuando el objeto compartido se suelta con `release()` (el de `expo-modules-core`) **o cuando el
recolector de basura de JS finaliza el objeto**.

Wero 1.3.1 creaba un `createAudioPlayer()` por cada archivo distinto que sonaba (cada frase, cada
traducción, cada lectura, cada fonema, cada par mínimo) y lo «quitaba» con `remove()`. En una sesión
normal eso son 20-30 players por minuto. A los 2-3 minutos había 30-60 `ExoPlayer` huérfanos sonando a
nada: Android se quedaba sin `AudioTrack` disponibles para el proceso y **ningún sonido nuevo podía
sonar, sin error visible**. Cuando el recolector de JS pasaba (minutos después, en Hermes, sin presión de
memoria) los finalizaba, se liberaban los `AudioTrack` y el audio volvía solo. De ahí los 5-10 minutos.

Hay un agravante del mismo origen: cada player arranca en su constructor un bucle
`while (true) { emit; delay(updateInterval) }` en el hilo principal (`BaseAudioPlayer.startUpdating()`),
que solo se cancela en `releasePlayer()`. Con 60 players huérfanos a 100 ms eso son ~600 despertares por
segundo del hilo de UI, lo que retrasa los `runOnMain` de `play()`/`pause()`/`seekTo()` más allá del tope
de arranque de 1,5 s: el vigilante daba el player por muerto y lo rehacía… creando **otro** huérfano.

**Es un bug conocido de la librería, todavía abierto:**
<https://github.com/expo/expo/issues/41852> — «[expo-audio] stops working after certain number of audio
playing». Reproducido en `expo@57.0.8` / `expo-audio@57.0.3`, falla alrededor de la reproducción 40, y en
el hilo un usuario reporta el mismo arreglo que se aplicó aquí: «calling `player.release()` in addition
to `player.remove()` fixed it — `player.remove();` is not enough».

Por qué los intentos anteriores no sirvieron: quitar la música bajaba el número de players pero no la
tasa de fuga, y rearmar la sesión de audio al volver de segundo plano (commit `9030e`) arreglaba otra
cosa (el modo de audio) que no era esto.

## La arquitectura de 1.3.2

- **Un solo dueño.** `src/services/audio/pool.ts` es el único que crea, reutiliza y libera players.
  Ninguna pantalla, componente ni hook lo hace; `npm run check:audio` falla si alguien lo intenta.
- **Un solo archivo habla con expo-audio**: `src/services/audio/nativo.ts`. Ahí vive el arreglo:
  `liberar()` hace `remove()` **y** `release()`, en ese orden.
- **Número fijo de players: 5.** Uno de voz (frases, traducciones, lecturas, fonemas, pares mínimos,
  gramática, phrasal), que cambia de archivo con `replace()` sobre el mismo `ExoPlayer`, y cuatro ranuras
  de efectos que se reparten los sonidos cortos.
- **Un oyente por player**, puesto al crearlo y quitado al liberarlo. Nunca uno por reproducción.
- **El modo de audio** se aplica una vez y se vuelve a aplicar solo al volver de segundo plano y después
  del micrófono (en un `finally`, en `sesion.ts`).
- **Vigilante**: si un `play()` no arranca en 1,5 s se libera ese player en nativo, se crea uno y se
  reintenta una vez; si vuelve a fallar se rehace el pool y queda anotado como falla grave.
- **Invariante**: players vivos ≤ 5 y oyentes ≤ 5. `registro.ts` lo revisa en cada creación y lo cuenta.

## Diagnóstico dentro de la app

Funciona **también en release**, que es donde los testers ven la falla.

1. **Ajustes → Acerca de → toca 7 veces «Versión 1.3.2»** (toques seguidos; si pasan más de 2 s entre
   dos, la cuenta vuelve a empezar). Se abre **Diagnóstico de audio**.
2. Arriba están los contadores en vivo. Lo que importa:
   - **Players vivos / máximo**: tiene que quedarse en **5 o menos, siempre**. Si sube, hay fuga.
   - **Oyentes vivos / máximo**: igual, 5 o menos.
   - **Creados / liberados**: en una sesión normal «creados» se queda en 5 y «liberados» en 0.
   - **Fallaron**, **Players rehechos**, **Fallas graves** e **Invariantes rotas**: deben ser 0.
3. **Prueba de estrés**: 600 sonidos seguidos (inglés, español, modo lento y efectos de acierto/fallo)
   con pausas de 300-800 ms; unos 5 minutos de uso real comprimido. Deja el teléfono quieto y con la
   pantalla encendida (la pantalla no se apaga sola mientras la prueba corre). Al final dice cuántos
   arrancaron, cuántos fallaron, **desde qué número** empezaron las fallas y el máximo de players y
   oyentes vivos.
4. **Prueba con micrófono**: 20 vueltas de escuchar → frase → efecto, para ver si el audio vuelve después
   de hablar. Di cualquier cosa en cada vuelta o deja que se agote el tiempo.
5. **Copiar reporte**: deja en el portapapeles los contadores y los últimos 300 eventos con hora y
   pantalla. Pégalo en un mensaje. **Nada sale del teléfono solo.**

Criterio de éxito: 600 sonidos con **0 fallas** y players/oyentes constantes de principio a fin.

## Log nativo sin cable (depuración inalámbrica)

Solo hace falta si el diagnóstico de la app dice que algo falla y quieres ver qué dice Android. Android
11 o más nuevo, teléfono y PC en la misma wifi. Todo desde **Git Bash** en Windows.

**En el teléfono, una vez:** Ajustes → Acerca del teléfono → toca 7 veces «Número de compilación» (se
activan las Opciones de desarrollador) → Opciones de desarrollador → **Depuración inalámbrica**: ON.

**Emparejar (solo la primera vez por PC):**

1. En el teléfono: Depuración inalámbrica → **Emparejar dispositivo con código de emparejamiento**.
   Apunta la IP\:puerto y el código de 6 dígitos que muestra.
2. En Git Bash:

   ```bash
   # adb vive en el SDK de Android; si `adb` no se encuentra, agrégalo al PATH de esta terminal:
   export PATH="$PATH:/c/Users/$USERNAME/AppData/Local/Android/Sdk/platform-tools"
   adb --version

   # la IP y el puerto de la pantalla de EMPAREJAMIENTO (el puerto cambia cada vez)
   adb pair 192.168.1.50:41234
   # pega el código de 6 dígitos cuando lo pida
   ```

**Conectar (cada vez):**

```bash
# ojo: la IP y el puerto de la pantalla principal de «Depuración inalámbrica»,
# NO los de la pantalla de emparejamiento
adb connect 192.168.1.50:37009
adb devices        # debe salir  192.168.1.50:37009   device
```

Si `adb devices` sale vacío: `adb kill-server && adb start-server` y vuelve a conectar. Si el teléfono se
reinicia o se sale de la wifi hay que volver a conectar (emparejar, no).

## Qué buscar en el log

Deja esto corriendo, usa la app 5 minutos (o corre la prueba de estrés) y mira si aparece algo:

```bash
adb logcat -c    # limpia el buffer antes de empezar

# el filtro de audio: todo lo que puede decir «me quedé sin recursos»
adb logcat -v time \
  AudioTrack:V AudioFlinger:V AudioSink:V MediaCodec:V MediaCodecList:V \
  ACodec:V CCodec:V ExoPlayerImplInternal:V ExoPlayer:V Media3:V \
  AudioManager:V AudioFocus:V AudioService:V MediaSessionService:V \
  ExpoAudio:V AudioModule:V ReactNativeJS:V \
  '*:S'
```

`*:S` silencia todo lo demás; sin eso el log es ilegible. Para guardarlo en un archivo y mandarlo:

```bash
adb logcat -v time AudioTrack:V AudioFlinger:V MediaCodec:V ExoPlayer:V Media3:V AudioManager:V ReactNativeJS:V '*:S' > audio.log
# Ctrl+C para cortar
```

Para ver solo lo de Wero (sin filtrar por etiqueta, útil para los `console.warn` de `__DEV__`):

```bash
adb logcat --pid=$(adb shell pidof -s com.wero.app) -v time
```

> El id del paquete sale de `app.json` (`android.package`). Si `pidof` no devuelve nada, la app no está
> corriendo.

**Las líneas que confirman que se agotaron los recursos nativos** (es decir, que volvió la fuga):

| Línea | Qué significa |
| --- | --- |
| `AudioTrack: AudioFlinger could not create track, status: -12` | no hay memoria/track disponible (`-12` = `NO_MEMORY`) |
| `AudioTrack: createTrack_l(...): AudioFlinger could not create track` | igual: no quedan tracks para el proceso |
| `AudioFlinger: createTrack() ... exceeds max tracks per uid` | se pasó el tope de tracks por aplicación |
| `AudioTrack: init failed` / `AudioSink: open failed` | el player se creó pero no puede sonar |
| `MediaCodec: Codec reported err ...` / `MediaCodecList: no codec found` | se agotaron los decodificadores |
| `ExoPlayerImplInternal: Playback error ... AudioSink$InitializationException` | ExoPlayer no pudo abrir la salida |
| `AudioManager: requestAudioFocus ... AUDIOFOCUS_REQUEST_FAILED` | el foco de audio no se concedió |
| `MediaSessionService: ... too many sessions` | se fugaron MediaSession (una por player) |

Con la arquitectura de 1.3.2 ninguna de estas debería aparecer en 30 minutos de uso. Si aparece alguna,
copia también el reporte del diagnóstico de la app: el número de la primera falla y el máximo de players
dicen enseguida si es fuga nuestra o un problema del teléfono.

## Si vuelve a pasar

1. Abre el **Diagnóstico de audio** y mira **Players vivos / máximo**.
   - **Pasa de 5** → es una fuga: algo volvió a crear players fuera del pool. `npm run check:audio` debe
     atraparlo; si no, mira qué archivo nuevo importa `expo-audio`.
   - **Se queda en 5 pero «Fallaron» sube** → los players están vivos y aun así no suenan. Captura el log
     nativo con el filtro de arriba: busca `AudioTrack init failed` o `AUDIOFOCUS_REQUEST_FAILED`.
   - **«Fallas graves» sube** → el vigilante rehízo el pool y siguió sin sonar. Casi seguro es foco de
     audio (otra app lo tomó) o el modo de audio; mira el contador «Modo listo ahora» y
     «Micrófono (inicios / fines)»: si los inicios no cuadran con los fines, una escucha quedó abierta.
2. Corre la **prueba de estrés** y apunta el número de la primera falla. Si falla cerca de la 40, es
   exactamente el patrón del issue 41852 y hay que revisar que `liberar()` siga llamando a `release()`.
3. Si el problema está en la librería y no en Wero: el plan B para los efectos es `SoundPool` de Android
   (hecho para sonidos cortos: no crea un `AudioTrack` por sonido ni pide foco) con un módulo nativo en
   Kotlin dentro de `modules/`, igual que `wero-google-auth`. La voz se queda en `expo-audio` con un solo
   player.
