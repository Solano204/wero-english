import {
  AudioModule,
  RecordingPresets,
  createAudioPlayer,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioRecorder,
} from 'expo-audio';
import { createRecordingOptions } from 'expo-audio/build/utils/options';
import { fallaGrave, modoAplicado } from './registro';
import { usar } from './pool';
import type { EstadoNativo, FabricaPlayers, FuenteAudio, PlayerNativo } from './tipos';

/**
 * El ÚNICO archivo de Wero que habla con expo-audio.
 *
 * Todo lo demás (pool, reproductor, efectos, pantallas) pasa por las interfaces de `tipos.ts`.
 * `npm run check:audio` falla si alguien más importa expo-audio, crea players o toca el modo de audio.
 *
 * La pieza que arregla la falla de 1.3.1 está en `liberar()`: en expo-audio 57 `remove()` NO libera el
 * ExoPlayer, solo lo saca del registro del módulo. Hay que llamar además a `release()` (el de los objetos
 * compartidos de expo-modules-core), que es lo que dispara `sharedObjectDidRelease()` y con él el
 * `ExoPlayer.release()` nativo que suelta el AudioTrack, el decodificador y la MediaSession.
 * Ver https://github.com/expo/expo/issues/41852.
 */

/** Lo que expo-audio expone de más sobre el player: `release()` le viene de SharedObject. */
type PlayerExpo = AudioPlayer & { release?: () => void };

function envolver(p: AudioPlayer): PlayerNativo {
  const expo = p as PlayerExpo;
  return {
    play: () => p.play(),
    pause: () => p.pause(),
    seekTo: (seg) => p.seekTo(seg),
    setPlaybackRate: (rate, corregirTono) => {
      // En Android lo que decide si el tono se corrige es `shouldCorrectPitch` (el segundo argumento de
      // setPlaybackRate se ignora): la voz en «Lento» lo quiere corregido para no sonar grave, y el
      // detune de los efectos lo quiere SIN corregir, que es el movimiento de tono que pide el diseño.
      p.shouldCorrectPitch = corregirTono;
      p.setPlaybackRate(rate, corregirTono ? 'high' : 'low');
    },
    setVolumen: (v) => {
      p.volume = v;
    },
    setMudo: (m) => {
      p.muted = m;
    },
    replace: (fuente) => p.replace(fuente),
    escuchar: (cb) => {
      const sub = p.addListener('playbackStatusUpdate', (s) => {
        const e: EstadoNativo = {
          playing: Boolean(s.playing),
          currentTime: s.currentTime,
          duration: s.duration,
          playbackRate: s.playbackRate,
        };
        cb(e);
      });
      return () => sub.remove();
    },
    liberar: () => {
      // El orden importa: primero remove() (lo saca del registro del módulo, para que expo-audio no
      // vuelva a tocar un player ya soltado al perder el foco de audio) y luego release(), que es lo
      // que de verdad libera el ExoPlayer en nativo.
      try {
        p.remove();
      } catch {
        /* sin consecuencia */
      }
      if (typeof expo.release === 'function') expo.release();
      else avisarSinRelease();
    },
  };
}

/**
 * El seguro del seguro: si una versión de expo-audio/expo-modules-core dejara de exponer `release()` en
 * los objetos compartidos, volveríamos a la fuga de 1.3.1 sin ninguna señal. Queda anotado una vez en el
 * registro, así que se ve en Ajustes → Diagnóstico de audio.
 */
let avisado = false;
function avisarSinRelease(): void {
  if (avisado) return;
  avisado = true;
  fallaGrave('el player no tiene release(): remove() no libera el nativo (ver docs/AUDIO_DIAGNOSTICO.md)');
}

const fabrica: FabricaPlayers = {
  crear: (fuente: FuenteAudio | null, intervaloMs: number) =>
    // Se le pasa el módulo de require() tal cual: resolverlo antes a una `uri` depende de bajar el
    // archivo desde el packager y fallaba en silencio (el player quedaba con la URL del bundler).
    envolver(createAudioPlayer(fuente, { updateInterval: intervaloMs })),
};

usar(fabrica);

/**
 * El modo de audio de la app. Se aplica UNA vez al arrancar y se vuelve a aplicar solo cuando hace falta
 * (al volver de segundo plano y después de usar el micrófono): expo-audio suelta el foco de audio al
 * irse al fondo y deja los players inactivos, así que sin reaplicarlo todo lo que suene después sale
 * mudo sin que la app se entere.
 *
 * `doNotMix` es a propósito: el foco de audio en expo-audio es uno para TODO el módulo (un solo
 * `focusAcquired` en AudioModule.kt), así que la voz y los efectos NO se quitan el foco entre ellos; lo
 * que hace `doNotMix` es callar la música de fuera mientras Wero habla, que es lo que se quiere en una
 * lección. Con `mixWithOthers` no se pediría foco en absoluto y la música de fuera sonaría encima.
 */
export async function aplicarModoAudio(motivo: string): Promise<void> {
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    interruptionMode: 'doNotMix',
  });
  modoAplicado(motivo);
}

/** Una grabación del micrófono: se arranca, se detiene (da la ruta `file://` del archivo) y se libera. */
export interface GrabadoraNativa {
  empezar: () => Promise<void>;
  terminar: () => Promise<string | null>;
  liberar: () => void;
}

/** Pide (o confirma) el permiso del micrófono. */
export async function permisoMicrofono(): Promise<boolean> {
  return (await requestRecordingPermissionsAsync()).granted;
}

/**
 * Una grabadora para una sola toma. Mientras graba, el modo de audio permite el micrófono; quien la usa va dentro
 * de `conMicrofono()`, que al salir vuelve a aplicar el modo de reproducción de la app.
 */
export function crearGrabadora(): GrabadoraNativa {
  const r = new AudioModule.AudioRecorder(createRecordingOptions(RecordingPresets.HIGH_QUALITY)) as AudioRecorder & {
    release?: () => void;
  };
  return {
    empezar: async () => {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true, shouldPlayInBackground: false, interruptionMode: 'doNotMix' });
      await r.prepareToRecordAsync();
      r.record();
    },
    terminar: async () => {
      await r.stop();
      const uri = r.uri;
      if (!uri) return null;
      return uri.startsWith('file://') ? uri : `file://${uri}`;
    },
    liberar: () => {
      try {
        r.release?.();
      } catch {
        /* sin consecuencia */
      }
    },
  };
}
