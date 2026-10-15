import {
  MAX_PLAYERS_VIVOS,
  oyentePuesto,
  oyenteQuitado,
  playerCreado,
  playerLiberado,
  playerRecreado,
} from './registro';
import type { FabricaPlayers, FuenteAudio, PlayerNativo } from './tipos';

/**
 * EL DUEÑO ÚNICO de los players de audio.
 *
 * Por qué existe (la causa de la falla de 1.3.1): en expo-audio 57, `player.remove()` solo saca el player
 * del registro del módulo nativo; NO libera el ExoPlayer, su AudioTrack ni su decodificador. Eso solo pasa
 * cuando el objeto compartido se suelta (`release()`) o cuando el recolector de basura de JS lo finaliza.
 * Wero creaba un player por cada archivo distinto que sonaba (una frase, una lectura, un fonema, un par
 * mínimo) y lo «quitaba» con remove(): a los 2-3 minutos había 30-60 ExoPlayer huérfanos, Android se
 * quedaba sin AudioTrack y nada nuevo podía sonar, sin error. Pasados 5-10 minutos el recolector los
 * finalizaba y el audio volvía solo. Ver https://github.com/expo/expo/issues/41852.
 *
 * El arreglo: un número FIJO de players, creados una vez y reutilizados toda la sesión. La voz cambia de
 * archivo sobre el MISMO player con `replace()`. Los efectos van en 4 ranuras que se reparten. Total:
 * nunca más de 5 players vivos. Cuando hay que tirar uno (no arranca), se libera EXPLÍCITAMENTE en nativo
 * antes de crear su reemplazo.
 *
 * Puro a propósito (sin expo-audio): la fábrica se inyecta con `usar()`. Así `npm run check:audio` lo
 * prueba con players simulados y demuestra que 2000 reproducciones no crean más players que el pool.
 */

/** Ranuras de efectos. Con la de voz, 5 players en total. */
export const RANURAS_SFX = 4;

/** La voz avisa cada 100 ms: lo que necesitan la onda, el karaoke y la lectura acompañada. */
const INTERVALO_VOZ_MS = 100;
/** Un efecto dura menos de un segundo y nadie dibuja su progreso: el aviso fino no sirve de nada. */
const INTERVALO_SFX_MS = 1000;

export interface Ranura {
  readonly nombre: string;
  readonly intervaloMs: number;
  player: PlayerNativo | null;
  /** De dónde se cargó: para rehacerla igual si deja de responder. */
  fuente: FuenteAudio | null;
  /** Última foto del estado, por eventos. Nadie lee `player.playing` (bloquea el hilo de JS). */
  playing: boolean;
  currentTime: number;
  duration: number;
  rate: number;
  /** Se le dio play() y el player todavía no avisa que suena. */
  arrancando: boolean;
  /** Date.now() de la última foto. */
  en: number;
  /** Date.now() del último play(): con esto se elige qué ranura de efecto reusar. */
  tocadoEn: number;
  quitarOyente: (() => void) | null;
}

function nuevaRanura(nombre: string, intervaloMs: number): Ranura {
  return {
    nombre,
    intervaloMs,
    player: null,
    fuente: null,
    playing: false,
    currentTime: 0,
    duration: 0,
    rate: 1,
    arrancando: false,
    en: Date.now(),
    tocadoEn: 0,
    quitarOyente: null,
  };
}

const ranuraVoz = nuevaRanura('voz', INTERVALO_VOZ_MS);
const ranurasSfx = Array.from({ length: RANURAS_SFX }, (_, i) => nuevaRanura(`sfx${i}`, INTERVALO_SFX_MS));
const todas: readonly Ranura[] = [ranuraVoz, ...ranurasSfx];

let fabrica: FabricaPlayers | null = null;

/** La instala `nativo.ts` al cargarse (y la prueba, con players simulados). */
export function usar(f: FabricaPlayers): void {
  fabrica = f;
}

export function ranuras(): readonly Ranura[] {
  return todas;
}

export function vivos(): number {
  return todas.filter((r) => r.player !== null).length;
}

/** Dónde va la ranura según su última foto: si sonaba, lo que avanzó desde entonces. */
export function posicionDe(r: Ranura): number {
  if (!r.playing) return r.currentTime;
  const p = r.currentTime + ((Date.now() - r.en) / 1000) * r.rate;
  return r.duration > 0 ? Math.min(p, r.duration) : p;
}

/** Corrige la foto desde aquí mismo (pausa, rebobinado) sin esperar el aviso del player. */
export function marcar(
  r: Ranura,
  cambios: Partial<Pick<Ranura, 'playing' | 'currentTime' | 'duration' | 'rate' | 'arrancando'>>
): void {
  r.currentTime = posicionDe(r);
  Object.assign(r, cambios);
  r.en = Date.now();
}

export function suena(r: Ranura | null | undefined): boolean {
  return r ? r.playing : false;
}

function claveFuente(f: FuenteAudio | null): string {
  if (f === null) return '';
  return typeof f === 'number' ? `m:${f}` : `u:${f.uri}`;
}

function crear(r: Ranura, fuente: FuenteAudio): PlayerNativo {
  if (!fabrica) throw new Error('audio: no hay fábrica de players (falta importar services/audio/nativo)');
  // Si el pool ya está lleno, algo rompió el invariante: mejor que quede anotado que crecer en
  // silencio como en 1.3.1.
  if (r.player === null && vivos() >= MAX_PLAYERS_VIVOS) playerRecreado(r.nombre, 'pool lleno al crear');
  const p = fabrica.crear(fuente, r.intervaloMs);
  r.player = p;
  r.fuente = fuente;
  r.playing = false;
  r.currentTime = 0;
  r.duration = 0;
  r.rate = 1;
  r.arrancando = false;
  r.en = Date.now();
  playerCreado(r.nombre);
  // UN oyente por player, puesto al crearlo y quitado al liberarlo. Nunca uno por reproducción: esa
  // era la otra fuga (miles de suscripciones vivas retienen el player y saturan el hilo de JS).
  r.quitarOyente = p.escuchar((e) => {
    const playing = Boolean(e.playing);
    r.playing = playing;
    // Solo un aviso de «suena» termina el arranque: uno viejo de pausa que llegue tarde no lo da por
    // terminado.
    r.arrancando = r.arrancando && !playing;
    r.currentTime = Number.isFinite(e.currentTime) ? e.currentTime : 0;
    r.duration = Number.isFinite(e.duration) && e.duration > 0 ? e.duration : 0;
    r.rate = e.playbackRate > 0 ? e.playbackRate : 1;
    r.en = Date.now();
  });
  oyentePuesto();
  return p;
}

/** Libera el player de la ranura EN NATIVO (remove + release) y la deja vacía. */
export function liberar(r: Ranura): void {
  const p = r.player;
  if (!p) return;
  r.player = null;
  r.playing = false;
  r.arrancando = false;
  if (r.quitarOyente) {
    try {
      r.quitarOyente();
    } catch {
      /* sin consecuencia */
    }
    r.quitarOyente = null;
    oyenteQuitado();
  }
  try {
    p.liberar();
  } catch {
    /* sin consecuencia */
  }
  playerLiberado(r.nombre);
}

/**
 * Deja la ranura lista para sonar `fuente`: la crea si no existe, o le cambia el archivo sobre el MISMO
 * player si ya existe y traía otro. Devuelve el player.
 */
export function asegurar(r: Ranura, fuente: FuenteAudio): PlayerNativo {
  if (!r.player) return crear(r, fuente);
  if (claveFuente(r.fuente) !== claveFuente(fuente)) {
    r.player.replace(fuente);
    r.fuente = fuente;
    marcar(r, { playing: false, currentTime: 0, duration: 0, arrancando: false });
  }
  return r.player;
}

/** La ranura de voz (frases, traducciones, lecturas, fonemas, pares mínimos, gramática, phrasal). */
export function voz(): Ranura {
  return ranuraVoz;
}

/**
 * Una ranura para ese archivo de efecto. En orden: la que YA lo trae cargado y está callada (lo más
 * rápido: solo rebobinar y sonar), una vacía, una callada, o la que sonó hace más tiempo.
 */
export function sfxPara(fuente: FuenteAudio): Ranura {
  const clave = claveFuente(fuente);
  const misma = ranurasSfx.find((r) => r.player && claveFuente(r.fuente) === clave && !suena(r) && !r.arrancando);
  if (misma) return misma;
  const vacia = ranurasSfx.find((r) => !r.player);
  if (vacia) return vacia;
  const callada = ranurasSfx.find((r) => !suena(r) && !r.arrancando);
  if (callada) return callada;
  return ranurasSfx.reduce((a, b) => (a.tocadoEn <= b.tocadoEn ? a : b));
}

/** Se le acaba de dar play(): se anota para elegir bien la próxima ranura de efecto. */
export function marcarTocada(r: Ranura): void {
  r.tocadoEn = Date.now();
}

/**
 * Olvida qué archivo trae cargada cada ranura de efecto, para que el próximo efecto le haga `replace()`.
 * La usa el Muestrario al cambiar de paquete de sonidos: no hay nada que liberar, el pool es el mismo.
 */
export function olvidarFuentesSfx(): void {
  for (const r of ranurasSfx) r.fuente = null;
}

/**
 * Tira el player de la ranura y lo rehace desde la misma fuente. Lo usa el vigilante cuando un play() no
 * arranca: el player viejo se libera EXPLÍCITAMENTE en nativo antes de crear el nuevo.
 */
export function recrear(r: Ranura, motivo: string): PlayerNativo | null {
  const fuente = r.fuente;
  playerRecreado(r.nombre, motivo);
  try {
    r.player?.pause();
  } catch {
    /* sin consecuencia */
  }
  liberar(r);
  if (!fuente) return null;
  return crear(r, fuente);
}

/** Rehace TODAS las ranuras con player. El último recurso del vigilante. */
export function recrearTodas(motivo: string): void {
  for (const r of todas) if (r.player) recrear(r, motivo);
}

/** Pausa todo lo que puede estar sonando, sin liberar nada: el pool sigue vivo. */
export function pausarTodas(): void {
  for (const r of todas) {
    if (!r.player || (!suena(r) && !r.arrancando)) continue;
    try {
      r.player.pause();
    } catch {
      /* sin consecuencia */
    }
    marcar(r, { playing: false, arrancando: false });
  }
}

/**
 * Libera TODO. Solo al cerrar sesión o al destruir la app: una pantalla al salir detiene el sonido
 * (`pausarTodas`), no destruye el pool. Recrearlo por pantalla era volver a crear players sin parar.
 */
export function liberarTodas(): void {
  for (const r of todas) liberar(r);
}

/**
 * Estado limpio antes de cada play(): volumen 1, sin mute y la velocidad pedida, siempre explícitos. Sin
 * esto, un fundido o el modo lento podían dejar la ranura en volumen 0 o a 0.72 y reutilizarse así.
 */
export function prepararParaSonar(r: Ranura, rate: number, corregirTono: boolean): void {
  const p = r.player;
  if (!p) return;
  // El orden importa y no es el obvio. En expo-audio, poner `muted = false` hace
  // `setVolume(previousVolume)` con el valor de ESE instante, y `volume = v` aplica el volumen en una
  // corrutina posterior. Si se pusiera el volumen primero, el `muted` le pasaría encima con el volumen
  // viejo y la voz podía quedarse a medio volumen. Primero quitar el mute, luego fijar el volumen.
  try {
    p.setMudo(false);
  } catch {
    /* sin consecuencia */
  }
  try {
    p.setVolumen(1);
  } catch {
    /* sin consecuencia */
  }
  try {
    p.setPlaybackRate(rate, corregirTono);
  } catch {
    // Si el dispositivo no soporta cambiar la velocidad, suena a la normal.
  }
}
