import AsyncStorage from '@react-native-async-storage/async-storage';
import * as pool from './pool';
import { fallo } from './registro';
import { asegurarAudioListo } from './sesion';
import { TOPE_NATIVO_MS, conTope } from './tipos';
import { PAQUETES, type SfxKey, type SfxPackId } from './paquetesSfx';

/* ---------- efectos cortos ----------
   Canal separado de la voz: uno reproduce catálogo (rutas variables, se resuelven con media.resolve), el
   otro sonidos fijos empaquetados.

   CUATRO ranuras, ni una más, creadas la primera vez que de verdad suena un efecto y reutilizadas toda la
   sesión (ver pool.ts). Cada efecto toma la ranura que ya trae su archivo cargado y solo rebobina; si no
   hay, le cambia el archivo a una ranura callada con `replace()`. Antes se creaba un player por archivo
   del paquete y se «quitaban» con remove(), que en expo-audio 57 NO libera nada en nativo: esos players
   huérfanos son la mitad de la falla de 1.3.1. */

let paqueteActivo: SfxPackId = 'D';

/** Solo __DEV__: el Muestrario de sonidos la usa para probar un paquete sin reiniciar la app. */
export function setPaqueteSfx(id: SfxPackId): void {
  if (paqueteActivo === id) return;
  paqueteActivo = id;
  // Las ranuras traen cargado un archivo del paquete anterior: basta con olvidar qué tenían para que el
  // próximo efecto les haga `replace()`. Nada que liberar: el pool es el mismo.
  pool.olvidarFuentesSfx();
}

export function paqueteSfxActual(): SfxPackId {
  return paqueteActivo;
}

/** Solo __DEV__: dónde el Muestrario de sonidos guarda qué paquete se probó por última vez. */
const CLAVE_PAQUETE_DEV = 'wero:dev:paquete_sfx';

let paqueteDevCargado = false;

/** Se lee una sola vez, la primera vez que suena un efecto (en release no hace nada). */
async function cargaPaqueteDevGuardado(): Promise<void> {
  if (paqueteDevCargado) return;
  paqueteDevCargado = true;
  if (!__DEV__) return;
  try {
    const guardado = await AsyncStorage.getItem(CLAVE_PAQUETE_DEV);
    if (guardado === 'A' || guardado === 'B' || guardado === 'C' || guardado === 'D') paqueteActivo = guardado;
  } catch {
    // Sin lo guardado, se queda en D.
  }
}

/** La usa el Muestrario al tocar «Usar este paquete»: lo aplica ya y lo deja guardado para el próximo arranque. */
export async function guardaPaqueteDevPreferido(id: SfxPackId): Promise<void> {
  setPaqueteSfx(id);
  if (!__DEV__) return;
  try {
    await AsyncStorage.setItem(CLAVE_PAQUETE_DEV, id);
  } catch {
    // Se queda aplicado en esta sesión, aunque no se pudiera guardar.
  }
}

let sfxEnabled = true;
/** Cada variante activa (para no repetir la anterior) y, para `success`, el escalón de la racha. */
const ultimaVariante = new Map<SfxKey, number>();
let escalonRacha = 1;
const MAX_ESCALON_RACHA = 5;

/** Al fallar o al empezar una sesión nueva. */
export function reiniciaRacha(): void {
  escalonRacha = 1;
}

/** Una variante 0-2 distinta de la última usada para esa clave (si solo hay una, la repite). */
function variante(key: SfxKey, total: number): number {
  if (total <= 1) return 0;
  const anterior = ultimaVariante.get(key) ?? -1;
  let v = Math.floor(Math.random() * total);
  if (v === anterior) v = (v + 1) % total;
  ultimaVariante.set(key, v);
  return v;
}

/**
 * Ajuste de tono ±2 % por variante: el mismo `setPlaybackRate` que usa la voz pero SIN corrección de
 * tono, que es justo el detune que pide el diseño.
 */
const DETUNE_MAX = 0.02;
export function tasaDetune(): number {
  return 1 + (Math.random() * 2 - 1) * DETUNE_MAX;
}

function moduloDe(key: SfxKey): number {
  const f = PAQUETES[paqueteActivo];
  if (key === 'success') {
    // Este acierto usa el escalón actual; el SIGUIENTE acierto seguido sube uno (tope en el 5.º).
    const escalon = escalonRacha;
    escalonRacha = Math.min(MAX_ESCALON_RACHA, escalonRacha + 1);
    return f.success[escalon - 1]![variante('success', 3)]!;
  }
  if (key === 'fail' || key === 'tap' || key === 'match') {
    // Reiniciar aquí (no solo en playFail()) porque playRoundResult()/playRoundResultBilingue() llaman
    // playSfx('fail') directo, sin pasar por playFail().
    if (key === 'fail') reiniciaRacha();
    const lista = f[key];
    return lista[variante(key, lista.length)]!;
  }
  return f[key] as number;
}

const sfxUltimaVez = new Map<SfxKey, number>();

/** Toques rápidos no saturan: por debajo de esto, el toque se ignora. */
const SFX_THROTTLE_MS = 60;

/** Interruptor de «sonidos de feedback» en ajustes. */
export function setSfxEnabled(v: boolean): void {
  sfxEnabled = v;
}

/** Sonidos apagados en Ajustes, o el mismo efecto hace menos de SFX_THROTTLE_MS: este toque no suena. */
export function efectoPermitido(key: SfxKey): boolean {
  if (!sfxEnabled) return false;
  const ahora = Date.now();
  if (ahora - (sfxUltimaVez.get(key) ?? 0) < SFX_THROTTLE_MS) return false;
  sfxUltimaVez.set(key, ahora);
  return true;
}

/** La ranura en la que de verdad sonó cada clave: lo que `esperarSfx` mira. */
const ultimaRanuraPorClave = new Map<SfxKey, pool.Ranura>();

/** Lo que tarda como mucho un efecto en pasar de play() a sonando. */
const SFX_ARRANQUE_MS = 400;

/**
 * Reproduce un efecto. Nunca crea más de las 4 ranuras del pool y NO toca la voz: un efecto se mezcla con
 * lo que esté diciendo la app en vez de cortarlo (el foco de audio en expo-audio es uno para todo el
 * módulo, así que no se lo quitan entre ellos).
 */
export async function tocarEfecto(key: SfxKey): Promise<void> {
  if (!efectoPermitido(key)) return;
  try {
    await cargaPaqueteDevGuardado();
    await conTope(asegurarAudioListo(), TOPE_NATIVO_MS, undefined);

    const modulo = moduloDe(key);
    const r = pool.sfxPara(modulo);
    const p = pool.asegurar(r, modulo);
    ultimaRanuraPorClave.set(key, r);

    // Rebobinar: con tope, porque un seekTo nativo que no vuelve dejaría el efecto mudo para siempre.
    await conTope(p.seekTo(0), TOPE_NATIVO_MS, undefined);
    pool.marcar(r, { playing: false, currentTime: 0, arrancando: false });
    // Sin corrección de tono: aquí SÍ se quiere que el tono se mueva con la velocidad (el detune).
    pool.prepararParaSonar(r, tasaDetune(), false);
    p.play();
    pool.marcar(r, { arrancando: true });
    pool.marcarTocada(r);
  } catch (err) {
    fallo(`sfx:${key}`, String(err));
    if (__DEV__) console.warn('[audio] no se pudo reproducir el efecto', key, err);
  }
}

/**
 * Se resuelve cuando ese efecto termina, o de inmediato si no sonó. Mira el estado que avisa el player,
 * nunca `.playing` (que bloquea a JS), y nunca pasa de `timeoutMs`.
 */
export async function esperarSfx(key: SfxKey, timeoutMs = 2000): Promise<void> {
  const inicio = Date.now();
  const r = ultimaRanuraPorClave.get(key);
  if (!r) return;
  // Justo después de play() el aviso de «sonando» tarda un instante: sin esta espera corta se creería que
  // ya terminó cuando apenas empieza.
  while (r.arrancando && Date.now() - inicio < SFX_ARRANQUE_MS) {
    await new Promise((res) => setTimeout(res, 30));
  }
  while (pool.suena(r) && Date.now() - inicio < timeoutMs) {
    await new Promise((res) => setTimeout(res, 40));
  }
}

/** Pausa los efectos que pueden estar sonando, sin liberar nada: el pool sigue vivo. */
export function pausarEfectosVivos(): void {
  for (const r of pool.ranuras()) {
    if (r.nombre === 'voz') continue;
    if (!r.player || (!pool.suena(r) && !r.arrancando)) continue;
    try {
      r.player.pause();
    } catch {
      /* sin consecuencia */
    }
    pool.marcar(r, { playing: false, arrancando: false });
  }
}

/** Al liberar el pool hay que olvidar en qué ranura sonó cada clave. */
export function olvidarRanuras(): void {
  ultimaRanuraPorClave.clear();
}
