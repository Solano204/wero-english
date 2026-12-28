import * as media from '@/services/media';
import * as pool from './pool';
import { vigilarArranque } from './rearranque';
import { arranco, fallo, pedida } from './registro';
import { asegurarAudioListo } from './sesion';
import { sinConexion } from '@/services/conexion';
import { textoDeAudio } from './textoDeAudio';
import * as telefono from './vozTelefono';
import {
  ARRANQUE_TIMEOUT_MS,
  ESPERA_DESCARGA_MS,
  FIN_MARGEN_MS,
  FIN_TIMEOUT_SIN_DURACION_MS,
  POLL_MS,
  TOPE_ABSOLUTO_MS,
  TOPE_NATIVO_MS,
  conTope,
  type FuenteAudio,
} from './tipos';

/**
 * La voz: reproducir con cola y token, esperar el fin, pausar, reanudar y saltar.
 *
 * UN SOLO player para toda la voz (frases, traducciones, lecturas, fonemas, pares mínimos, gramática,
 * phrasal). Cambiar de archivo es `replace()` sobre el MISMO player, nunca un player nuevo: crear uno por
 * archivo es lo que agotaba los AudioTrack de Android a los 2-3 minutos (ver el comentario de `pool.ts`).
 */

/** Una frase acaba de arrancar. La usa la onda de voz de Estudio; el audio no depende de ella. */
export interface ArranqueFrase {
  ruta: string;
  rate: number;
}

const oyentesFrase = new Set<(e: ArranqueFrase) => void>();

/** Avisa cada vez que una frase arranca (y solo entonces). Devuelve cómo dejar de escuchar. */
export function alReproducir(oyente: (e: ArranqueFrase) => void): () => void {
  oyentesFrase.add(oyente);
  return () => {
    oyentesFrase.delete(oyente);
  };
}

function avisarReproduccion(ruta: string, rate: number): void {
  for (const oyente of oyentesFrase) {
    try {
      oyente({ ruta, rate });
    } catch {
      // Un oyente roto no puede tumbar el audio.
    }
  }
}

/**
 * Token de reproducción vigente. Cada play()/playSlow() saca uno nuevo; si al llegar a tocar el player el
 * suyo ya no es el vigente (llegó un salto más nuevo mientras esperaba), aborta sin tocar nada.
 * `cancelar()` también lo avanza, para invalidar lo que esté en camino.
 */
let reproduccionId = 0;
/**
 * Cola de la voz. Encadenar sobre esta promesa garantiza que nunca haya dos `replace()`/`play()` de voz
 * en el aire a la vez. Cada paso lleva su propio tope: si un await nativo no vuelve, la cola sigue con la
 * próxima reproducción en vez de quedarse atorada el resto de la sesión.
 */
let cola: Promise<void> = Promise.resolve();
/** Qué archivo trae cargada la ranura de voz, para saber si hay que rebobinar o cambiar de fuente. */
let rutaActual: string | null = null;

/** Generación actual del token. La usa «Repetir» de P-10 para apagarse si otro botón tomó la voz. */
export function generacionActual(): number {
  return reproduccionId;
}

/**
 * Invalida cualquier reproducción en camino y calla la voz YA MISMO (sin esperar turno en la cola): es la
 * cancelación limpia que pide una reproducción nueva o un stop().
 */
export function cancelar(): void {
  reproduccionId++;
  telefono.callar();
  const r = pool.voz();
  if (!r.player) return;
  try {
    r.player.pause();
  } catch {
    /* sin consecuencia */
  }
  pool.marcar(r, { playing: false, arrancando: false });
}

type Fuente = NonNullable<Awaited<ReturnType<typeof media.resolve>>> | { kind: 'telefono'; texto: string; idioma: telefono.IdiomaVoz };

/**
 * De dónde sale la voz de una ruta: el archivo del teléfono, el que se baja en este momento (si llega pronto) o la voz
 * del teléfono leyendo el mismo texto. La descarga sigue aunque la voz se adelante: la próxima vez suena la grabación.
 */
async function buscarFuente(relPath: string): Promise<Fuente | null> {
  // Una grabación propia (Shadowing) ya es un archivo del teléfono: no pasa por el mapa de medios.
  if (relPath.startsWith('file://')) return { kind: 'file', uri: relPath };
  const archivo = media.resolve(relPath);
  if (media.estaLocal(relPath)) return archivo;
  const aTiempo = sinConexion() ? null : await conTope(archivo, ESPERA_DESCARGA_MS, null);
  if (aTiempo) return aTiempo;
  const idioma = await telefono.idiomaListo(relPath);
  const texto = idioma ? await textoDeAudio(relPath) : null;
  return idioma && texto ? { kind: 'telefono', texto, idioma } : archivo;
}

function reproducir(relPath: string | null, rate: number): Promise<boolean> {
  if (!relPath) {
    if (__DEV__) console.warn('[audio] play() llamado con relPath null');
    return Promise.resolve(false);
  }

  pedida(relPath);
  // La anterior se calla aquí mismo, no al llegar su turno: así diez toques de «Saltar» no dejan voces
  // encimadas mientras la cola se desahoga.
  cancelar();
  const miId = reproduccionId;
  const vigente = () => miId === reproduccionId;
  let resultado = false;

  const paso = async () => {
    // Todo el paso va en un solo try/catch: si algo truena (incluso media.resolve), la cola sigue viva.
    // Un throw sin atrapar aquí dejaría `cola` rechazada para siempre y ninguna voz volvería a sonar.
    try {
      if (!vigente()) return;

      const resolved = await buscarFuente(relPath);
      if (!vigente()) return;
      if (!resolved) {
        fallo(relPath, 'media.resolve() no encontró el archivo');
        return;
      }
      if (resolved.kind === 'telefono') {
        telefono.hablar(resolved.texto, resolved.idioma, rate);
        resultado = true;
        arranco(relPath);
        avisarReproduccion(relPath, rate);
        return;
      }

      await conTope(asegurarAudioListo(), TOPE_NATIVO_MS, undefined);
      if (!vigente()) return;

      const r = pool.voz();
      const fuente: FuenteAudio = resolved.kind === 'bundled' ? resolved.module : { uri: resolved.uri };
      const mismoArchivo = r.player !== null && rutaActual === relPath;
      // `asegurar` crea el player la primera vez y a partir de ahí solo le cambia el archivo.
      const p = pool.asegurar(r, fuente);
      rutaActual = relPath;

      if (mismoArchivo) {
        // Mismo archivo: hay que rebobinar a mano (un `replace` ya habría dejado la posición en 0). Con
        // tope, porque un seekTo nativo que no vuelve atoraba la cola y ninguna frase volvía a sonar.
        await conTope(p.seekTo(0), TOPE_NATIVO_MS, undefined);
        pool.marcar(r, { playing: false, currentTime: 0, arrancando: false });
      }
      if (!vigente()) return;

      // Estado limpio SIEMPRE: volumen 1, sin mute y la velocidad pedida. Es lo que evita que «Lento»
      // se quede pegado al volver a «Escuchar», o que un fundido viejo deje la voz en volumen 0.
      pool.prepararParaSonar(r, rate, true);
      p.play();
      pool.marcar(r, { arrancando: true });
      vigilarArranque({ vigente, rate, desde: 0, ruta: relPath });
      resultado = true;
      arranco(relPath);
      avisarReproduccion(relPath, rate);
    } catch (err) {
      fallo(relPath, String(err));
      if (__DEV__) console.warn('[audio] no se pudo reproducir', relPath, err);
    }
  };

  cola = cola.then(() => conTope(paso(), TOPE_ABSOLUTO_MS, undefined));
  // Y quien llamó a play()/playSlow()/playAndWait() recibe respuesta aunque la cola traiga pasos
  // anteriores atorados.
  return conTope(
    cola.then(() => resultado),
    TOPE_ABSOLUTO_MS,
    false
  );
}

/** Reproduce siempre a velocidad normal (1.0). */
export function play(relPath: string | null): Promise<boolean> {
  return reproducir(relPath, 1.0);
}

/** Reproduce siempre a velocidad reducida. Para el modo lento de Cázala y P-10. */
export function playSlow(relPath: string | null, rate = 0.7): Promise<boolean> {
  return reproducir(relPath, rate);
}

/**
 * ¿Está sonando algo ahorita? Del último aviso del player, no de `player.playing`: esa lectura bloquea el
 * hilo de JS hasta que contesta el de UI.
 */
export function isPlaying(): boolean {
  return telefono.hablando() || pool.suena(pool.voz());
}

/**
 * ¿Se le acaba de dar play() y el player todavía no avisa que suena? Es la señal de «está por arrancar»,
 * no de «ya terminó»: así no se mete una espera muerta de hasta arranqueTimeoutMs en algo como
 * «Siguiente» cuando el audio ya se acabó hace rato.
 */
function pareceAPuntoDeArrancar(): boolean {
  const r = pool.voz();
  return !isPlaying() && r.arrancando;
}

/**
 * Cuánto se espera, como mucho, a que termine lo que suena: su duración (a la velocidad a la que va) más
 * FIN_MARGEN_MS. Sin duración conocida, FIN_TIMEOUT_SIN_DURACION_MS.
 */
function topeFin(finTimeoutMs?: number): number {
  if (finTimeoutMs !== undefined) return finTimeoutMs;
  if (telefono.hablando()) return telefono.topeMs();
  const r = pool.voz();
  if (r.duration <= 0) return FIN_TIMEOUT_SIN_DURACION_MS;
  return (r.duration * 1000) / r.rate + FIN_MARGEN_MS;
}

/**
 * Espera a que el player REALMENTE arranque (hasta arranqueTimeoutMs) y luego a que termine de sonar. Se
 * corta de inmediato si el token cambia mientras espera: alguien más tomó la voz y ya no hay nada que
 * esperar aquí.
 */
async function esperaReproduccion(miId: number, arranqueTimeoutMs: number, finTimeoutMs?: number): Promise<void> {
  const vigente = () => reproduccionId === miId;

  if (pareceAPuntoDeArrancar()) {
    const t0 = Date.now();
    while (pareceAPuntoDeArrancar() && vigente() && Date.now() - t0 < arranqueTimeoutMs) {
      await new Promise((r) => setTimeout(r, 30));
    }
  }
  if (!vigente()) return;

  // El tope se recalcula en cada vuelta: la duración puede llegar en un aviso del player después de que
  // ya empezó a sonar.
  const t1 = Date.now();
  while (isPlaying() && vigente() && Date.now() - t1 < topeFin(finTimeoutMs)) {
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

/** Tope de toda una espera (arranque + fin), por si el bucle de arriba se quedara sin turno. */
function topeEspera(arranqueTimeoutMs: number, finTimeoutMs?: number): number {
  return arranqueTimeoutMs + topeFin(finTimeoutMs);
}

export interface OpcionesReproduccion {
  /** 1.0 = velocidad normal. */
  rate?: number;
  /** Cuánto esperar a que el audio arranque antes de darlo por perdido. */
  arranqueTimeoutMs?: number;
}

/**
 * Reproduce y no resuelve hasta que el audio TERMINÓ de sonar de verdad. Es lo que necesita una secuencia
 * (Modo Oído) para no cortar una frase larga con la siguiente. Cancelable con el mismo token.
 */
export async function playAndWait(relPath: string | null, opciones: OpcionesReproduccion = {}): Promise<boolean> {
  const sonó = await reproducir(relPath, opciones.rate ?? 1.0);
  if (!sonó) return false;
  const arranque = opciones.arranqueTimeoutMs ?? ARRANQUE_TIMEOUT_MS;
  await conTope(esperaReproduccion(reproduccionId, arranque), topeEspera(arranque), undefined);
  return true;
}

/** Se resuelve cuando el audio actual termina de sonar: espera arranque real y luego fin real. */
export async function waitUntilDone(timeoutMs?: number): Promise<void> {
  if (!pool.voz().player && !telefono.hablando()) return;
  await conTope(
    esperaReproduccion(reproduccionId, ARRANQUE_TIMEOUT_MS, timeoutMs),
    topeEspera(ARRANQUE_TIMEOUT_MS, timeoutMs),
    undefined
  );
}

/** Pausa la voz sin cancelarla: NO toca el token, así que resumeFrase() sigue donde iba. */
export function pauseFrase(): void {
  telefono.pausar();
  const r = pool.voz();
  try {
    r.player?.pause();
  } catch {
    /* sin consecuencia */
  }
  pool.marcar(r, { playing: false, arrancando: false });
}

/** Reanuda la voz pausada donde iba. Devuelve false si no hay player o si no pudo arrancar. */
export function resumeFrase(): boolean {
  if (telefono.reanudar()) return true;
  const r = pool.voz();
  if (!r.player) return false;
  const desde = pool.posicionDe(r);
  const rate = r.rate;
  pool.prepararParaSonar(r, rate, true);
  try {
    r.player.play();
  } catch {
    return false;
  }
  pool.marcar(r, { arrancando: true });
  const miId = reproduccionId;
  vigilarArranque({ vigente: () => miId === reproduccionId, rate, desde, ruta: rutaActual ?? 'reanudar' });
  return true;
}

/**
 * Lleva la voz que suena (o está en pausa) a `seg` segundos, sin cambiar si suena o no. No toca el token:
 * es el mismo audio, solo que desde otro punto. La usa la lectura acompañada al tocar una oración.
 */
export async function saltarFrase(seg: number): Promise<boolean> {
  if (telefono.ocupada()) return false;
  const r = pool.voz();
  if (!r.player) return false;
  try {
    return await conTope(r.player.seekTo(Math.max(0, seg)).then(() => true), TOPE_NATIVO_MS, false);
  } catch {
    return false;
  }
}

/** Posición y duración de la voz actual, en segundos. */
export function progresoFrase(): { pos: number; dur: number } {
  // La onda, el karaoke y la lectura la leen cada 50 ms: sale del último aviso del player más lo que
  // avanzó desde entonces, nunca de `currentTime`/`duration` (bloquean el hilo de JS).
  if (telefono.ocupada()) return telefono.progreso();
  const r = pool.voz();
  return { pos: pool.posicionDe(r), dur: r.duration };
}

/** Al liberar el pool hay que olvidar qué archivo traía cargada la ranura. */
export function olvidarRuta(): void {
  rutaActual = null;
}
