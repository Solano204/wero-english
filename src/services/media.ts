import { Directory, File, Paths } from 'expo-file-system';
import { Asset } from 'expo-asset';
import type { ImageSourcePropType } from 'react-native';
import { PACKS_INCLUIDOS, bundledModule } from '@/assets/bundled';
import { Lru } from '@/domain/lru';
import { MEDIOS_IGNORAR_EMPAQUETADO, MEDIOS_REINTENTO_MS, esRutaDeMedio, rutaRemota, urlDeMedio } from '@/config/medios';
import { bajarConReintentos, concurrenciaPermitida, type Fin } from './bajarMedio';
import { registrarMedio, registrarMedios } from '@/data/repos/medios';
import { alGuardar, vigente } from '@/services/cuenta/consentimiento';
import { esWifi, escucharRed, sinConexion, suscribirRed } from '@/services/conexion';
import { avisarFalta } from '@/services/faltaAudio';
import { avanceBorrado } from '@/services/estadoBorrado';

// Lo empaquetado se pregunta aquí: features y shared no importan el mapa generado directo.
export { BUNDLED_COUNT, isBundled } from '@/assets/bundled';

/** ¿El pack viene completo en el APK? Sale del mapa de assets, no de un campo de packs.json. */
export function packIncluido(packId: string): boolean {
  return PACKS_INCLUIDOS.includes(packId);
}

/**
 * Resuelve una ruta relativa del JSON ("aud/18.mp3", "img/err/err_001.webp")
 * a algo que el teléfono pueda abrir.
 *
 * El orden importa:
 *   1. Empaquetado en el APK  → instantáneo, siempre disponible
 *   2. Ya bajado a disco      → media/<la misma ruta>
 *   3. Se baja de R2          → con el consentimiento de descargas; si no se puede, null
 *   4. Nada                   → null, y la UI se degrada sin romperse
 *
 * Sin el paso 1 los medios del pack gratis nunca se encontrarían: Metro
 * no puede hacer require() con una ruta variable, así que hace falta el
 * mapa generado en assets/bundled.ts.
 */

/** La carpeta donde viven los medios descargados, con la misma estructura de carpetas que el bucket (versión incluida). */
export const MEDIA_DIR = new Directory(Paths.document, 'media');

type Resolved =
  | { kind: 'bundled'; module: number; uri: string }
  | { kind: 'file'; uri: string }
  | null;

/**
 * Tope de las dos cachés de rutas de abajo: más que las rutas que una sesión larga toca (una pantalla usa decenas), menos
 * que todo el catálogo (~8k medios), para que no crezcan sin fin.
 */
const TOPE_CACHE_RUTAS = 1500;

const IGNORAR_EMPAQUETADO = __DEV__ && MEDIOS_IGNORAR_EMPAQUETADO;

/** Caché de resolución. Evita un stat al disco por cada toque. Solo guarda aciertos: un faltante puede bajarse después. */
const cache = new Lru<string, Resolved>(TOPE_CACHE_RUTAS);

function empaquetado(relPath: string): number | null {
  return IGNORAR_EMPAQUETADO ? null : bundledModule(relPath);
}

/** En disco va con la ruta del bucket: un archivo de una versión vieja nunca pasa por el de la nueva, se vuelve a bajar. */
export function fileFor(relPath: string): File {
  return new File(MEDIA_DIR, rutaRemota(relPath));
}

function enDisco(relPath: string): boolean {
  try {
    return fileFor(relPath).exists;
  } catch {
    return false;
  }
}

export async function resolve(relPath: string | null): Promise<Resolved> {
  if (!relPath) return null;

  const hit = cache.get(relPath);
  if (hit) return hit;

  const mod = empaquetado(relPath);
  if (mod !== null) {
    // Nada de downloadAsync aquí: el reproductor recibe el módulo de
    // require() tal cual (ver audio.ts), así que bajar el asset a caché
    // solo para obtener una uri que nadie usa era un viaje a red inútil
    // (y en Expo Go, un fallo silencioso si el packager no respondía).
    const out: Resolved = {
      kind: 'bundled',
      module: mod,
      uri: Asset.fromModule(mod).uri,
    };
    cache.set(relPath, out);
    return out;
  }

  try {
    if (enDisco(relPath) || (await descargar(relPath))) {
      const out: Resolved = { kind: 'file', uri: fileFor(relPath).uri };
      cache.set(relPath, out);
      return out;
    }
  } catch {
    // Un fallo de FS o de red no debe tumbar la pantalla: se sigue sin el medio.
  }
  return null;
}

/** La URI lista para reproducir, o null si el archivo no está. */
export async function uriFor(relPath: string | null): Promise<string | null> {
  const r = await resolve(relPath);
  return r?.uri ?? null;
}

/**
 * Caché de `expo-image` para los medios de la app. Son archivos locales (del APK o descargados): en Android la política
 * por defecto (`disk`) se salta la caché de memoria y vuelve a decodificar la imagen cada vez que se monta, y además
 * escribe una copia en la caché de disco. Con `memory` la imagen decodificada se reutiliza al volver a una pantalla o
 * al reciclar una fila, y no se duplica en disco.
 */
export const CACHE_IMAGEN = 'memory' as const;

/**
 * Fuente para <Image>. Es síncrona a propósito: un componente de imagen
 * no puede esperar a una promesa sin parpadear.
 *
 * Para lo empaquetado devuelve el módulo directo, que es lo más rápido.
 * Para lo descargado devuelve la URI de archivo, que existe o no; si no
 * existe, Image simplemente no pinta nada y el layout no se rompe.
 */
export function imageSource(relPath: string | null): ImageSourcePropType | null {
  if (!relPath) return null;
  const mod = empaquetado(relPath);
  if (mod !== null) return mod;
  try {
    return { uri: fileFor(relPath).uri };
  } catch {
    return null;
  }
}

/** Caché de «¿existe este archivo?»: `File.exists` es síncrono y las imágenes lo preguntaban en cada render. */
const existe = new Lru<string, boolean>(TOPE_CACHE_RUTAS);

/** ¿Está en el teléfono (empaquetado o ya bajado)? No pide nada a la red. */
export function estaLocal(relPath: string | null): boolean {
  if (!relPath) return false;
  const hit = existe.get(relPath);
  if (hit !== undefined) return hit;
  const out = empaquetado(relPath) !== null || enDisco(relPath);
  existe.set(relPath, out);
  return out;
}

/**
 * ¿Hay archivo en esta ruta (empaquetado o ya descargado)? Si no lo hay, lo pide a R2 en segundo plano: al llegar avisa
 * a `suscribir` y quien pinte con `useHayMedio` se vuelve a dibujar. Un «no hay» nunca es para toda la sesión: lo que
 * falló se vuelve a pedir al pasar MEDIOS_REINTENTO_MS, y lo que esperaba el permiso o el wifi, en cuanto llegan.
 */
export function hayArchivo(relPath: string | null): boolean {
  if (!relPath) return false;
  const out = estaLocal(relPath);
  if (!out && !enEspera.has(relPath) && !enfriando.has(relPath)) encolar([relPath], true);
  if (!out && sinConexion() && relPath.startsWith('aud/')) avisarFalta();
  return out;
}

/* ── Lo que no se pudo bajar: por qué, y cuándo se vuelve a intentar ── */

/** Rutas que no se pidieron por falta de permiso o de wifi: se reabren con `invalidate` (al aceptar, al llegar el wifi). */
const enEspera = new Set<string>();
/** Ruta → cuándo falló su descarga. No se vuelve a pedir en cada render: `reabrir` la suelta al pasar la espera. */
const enfriando = new Map<string, number>();
let relojReintento: ReturnType<typeof setTimeout> | null = null;

function enfriar(relPath: string): void {
  enfriando.set(relPath, Date.now());
  relojReintento ??= setTimeout(reabrir, MEDIOS_REINTENTO_MS);
}

/** Suelta las rutas cuya espera ya pasó y avisa: quien las pinta vuelve a preguntar y la descarga se reintenta. */
function reabrir(): void {
  relojReintento = null;
  const ahora = Date.now();
  let sueltas = 0;
  for (const [ruta, cuando] of enfriando) {
    if (ahora - cuando < MEDIOS_REINTENTO_MS) continue;
    enfriando.delete(ruta);
    existe.delete(ruta);
    sueltas += 1;
  }
  if (enfriando.size > 0) relojReintento = setTimeout(reabrir, MEDIOS_REINTENTO_MS);
  if (sueltas > 0) avisar();
}

/* ── Avisos: quien pinta un medio se entera cuando llega uno nuevo ── */

let version = 0;
const oyentes = new Set<() => void>();

export function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function versionMedios(): number {
  return version;
}

function avisar(): void {
  version += 1;
  oyentes.forEach((o) => o());
}

/** Limpia la caché y lo que estaba en espera. Tras descargar o borrar un pack, al aceptar las descargas, al llegar el wifi. */
export function invalidate(): void {
  cache.clear();
  existe.clear();
  enEspera.clear();
  enfriando.clear();
  avisar();
}

export function invalidateOne(relPath: string): void {
  cache.delete(relPath);
  existe.delete(relPath);
  avisar();
}

/* ── Descarga de R2 ── */

const enCurso = new Map<string, Promise<boolean>>();
/** Ruta → cuándo falló. Sin internet, o con un archivo que no está en el bucket, no se reintenta en cada render. */
const fallidos = new Map<string, number>();

/** Baja una ruta de R2 a `media/<ruta>`. True si al final el archivo está en el teléfono. Nunca lanza. */
export function descargar(relPath: string): Promise<boolean> {
  if (empaquetado(relPath) !== null) return Promise.resolve(true);
  const previa = enCurso.get(relPath);
  if (previa) return previa;
  const p = bajar(relPath).finally(() => enCurso.delete(relPath));
  enCurso.set(relPath, p);
  return p;
}

async function bajar(relPath: string): Promise<boolean> {
  // Mientras se borra lo descargado no se baja nada; al terminar se vuelve a pedir.
  if (!esRutaDeMedio(relPath) || avanceBorrado()) return esperar(relPath);
  if (enDisco(relPath)) return true;
  const fallo = fallidos.get(relPath);
  if (fallo !== undefined && Date.now() - fallo < MEDIOS_REINTENTO_MS) return false;
  // La hoja de «¿Descargar audio e imágenes?» dice que el servidor ve la IP: sin ese sí no se pide nada.
  if (!(await vigente('descargas'))) return esperar(relPath);
  // Con «Solo con wifi» y datos móviles no se baja nada: la tarjeta queda como si no hubiera archivo.
  await escucharRed();
  if (!redPermite()) return esperar(relPath);

  const destino = fileFor(relPath);
  // Se escribe a un `.parte` y se mueve al final: una descarga cortada nunca deja un archivo a medias que pase por bueno.
  const parte = new File(`${destino.uri}.parte`);
  const fin = await bajarConReintentos(urlDeMedio(relPath), parte);
  if (fin === 'ok') {
    try {
      await parte.move(destino);
    } catch (err) {
      if (__DEV__) console.warn('[medios] no se pudo mover', relPath, err);
      return soltar(relPath, parte, 'red');
    }
  } else {
    return soltar(relPath, parte, fin);
  }

  borrarSinVersion(relPath);
  fallidos.delete(relPath);
  invalidateOne(relPath);
  try {
    await registrarMedio(relPath, fileFor(relPath).size ?? 0);
  } catch (err) {
    // El archivo ya sirve; solo falta en la cuenta de Ajustes.
    if (__DEV__) console.warn('[medios] no se pudo registrar', relPath, err);
  }
  return true;
}

/** La copia de antes de que este medio tuviera versión: ya nadie la lee. */
function borrarSinVersion(relPath: string): void {
  if (rutaRemota(relPath) === relPath) return;
  try {
    const vieja = new File(MEDIA_DIR, relPath);
    if (vieja.exists) vieja.delete();
  } catch {
    // Solo ocupa lugar; «Borrar lo descargado» también la quita.
  }
}

/** Los que ya puso en su lugar un paquete (paquetesZip.ts): entran a la cuenta y dejan de contar como fallidos. */
export async function anotarDescargados(rutas: readonly string[]): Promise<void> {
  for (const memoria of [cache, existe, fallidos, enfriando]) for (const r of rutas) memoria.delete(r);
  await registrarMedios(rutas.map((ruta) => ({ ruta, bytes: fileFor(ruta).size ?? 0 })));
}

// Al aceptar «¿Descargar audio e imágenes?», lo que se dibujó antes del sí deja de esperar y se pide.
alGuardar((tipo, aceptado) => {
  if (tipo === 'descargas' && aceptado) invalidate();
});

/** No se pidió (sin permiso, sin wifi, ruta que no es de medio): queda en espera hasta el siguiente `invalidate`. */
function esperar(relPath: string): false {
  enEspera.add(relPath);
  return false;
}

/**
 * Se rinde con una ruta. 404/403 y red caída quedan en `fallidos` (sin internet, cada render la volvería a pedir).
 * Un 429 agotado no: el archivo existe, se puede pedir otra vez en cuanto alguien lo necesite.
 */
function soltar(relPath: string, parte: File, fin: Exclude<Fin, 'ok'>): false {
  if (fin !== 'lento') fallidos.set(relPath, Date.now());
  enfriar(relPath);
  try {
    if (parte.exists) parte.delete();
  } catch {
    // Si no se pudo borrar, el siguiente intento lo pisa.
  }
  if (__DEV__) console.warn('[medios] no se pudo bajar', relPath, fin);
  return false;
}

/* ── Red: «Solo con wifi» ── */

/** Hasta que llegan los ajustes del usuario se asume lo seguro: solo wifi. */
let soloWifi = true;

/** ¿Se puede bajar ahora? Con red, y con wifi si el ajuste lo pide. */
export function redPermite(): boolean {
  return !sinConexion() && (!soloWifi || esWifi());
}

/** Al abrirse la puerta (llega el wifi, o se apaga el ajuste), lo que faltaba se vuelve a pedir en el siguiente render. */
let permitia = redPermite();
function alCambiarRed(): void {
  const antes = permitia;
  permitia = redPermite();
  if (antes || !permitia) return;
  // Lo que falló sin red no cuenta como fallo del archivo: con la red de vuelta se pide otra vez.
  fallidos.clear();
  invalidate();
}
suscribirRed(alCambiarRed);

export function setSoloWifi(valor: boolean): void {
  soloWifi = valor;
  alCambiarRed();
}

/* ── Cola: precarga en segundo plano, pocas descargas a la vez ── */

const cola: string[] = [];
const enCola = new Set<string>();
let activos = 0;

function encolar(rutas: readonly (string | null | undefined)[], primero: boolean): void {
  for (const r of rutas) {
    if (!r || enCola.has(r) || enCurso.has(r) || estaLocal(r)) continue;
    enCola.add(r);
    if (primero) cola.unshift(r);
    else cola.push(r);
  }
  bombear();
}

function bombear(): void {
  while (activos < concurrenciaPermitida()) {
    const r = cola.shift();
    if (r === undefined) return;
    enCola.delete(r);
    activos += 1;
    void descargar(r).finally(() => {
      activos -= 1;
      bombear();
    });
  }
}

/** Pide en segundo plano los medios que faltan de un paquete o una lección. No bloquea ni lanza. */
export function precargar(rutas: readonly (string | null | undefined)[]): void {
  encolar(rutas, false);
}

/** Quita del teléfono un archivo bajado de R2. Quién borra todo: borrarMedios.ts. */
export function borrarArchivo(ruta: string): void {
  try {
    // También la copia de antes de las versiones (media/<ruta>), que ya nadie lee.
    for (const f of [fileFor(ruta), new File(MEDIA_DIR, ruta)]) if (f.exists) f.delete();
  } catch {
    // Uno que no se pudo borrar no detiene a los demás.
  }
}

/** Al terminar de borrar lo descargado: ni cola, ni cachés, ni fallos de antes. */
export function soltarPendientes(): void {
  cola.length = 0;
  enCola.clear();
  fallidos.clear();
  invalidate();
}
