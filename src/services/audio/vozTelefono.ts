import * as Speech from 'expo-speech';

/**
 * La voz del teléfono (texto a voz de Android): lo que suena cuando el audio de una frase no está descargado. Es el
 * único archivo que habla con expo-speech, y solo lo maneja `reproductor.ts`: así comparte el token, el corte al salir y
 * nunca se encima con una grabación.
 *
 * En Android siempre se pide una voz concreta: con solo el idioma, expo-speech cae al idioma del teléfono y leería el
 * inglés con acento español.
 */
export type IdiomaVoz = 'en' | 'es';

/** Un sonido suelto («iː») no es una palabra: la voz del teléfono lo diría mal. Vienen dentro del APK. */
const SONIDO_AISLADO = /^aud\/fon\/fon_\d+(_lento)?\.mp3$/;

/** En qué idioma habla un audio, o null si la voz del teléfono no lo puede decir (sonidos sueltos, grabaciones propias). */
export function idiomaDeAudio(ruta: string | null): IdiomaVoz | null {
  if (!ruta || !/^aud\/.+\.mp3$/.test(ruta) || SONIDO_AISLADO.test(ruta)) return null;
  return /_es\.mp3$/.test(ruta) ? 'es' : 'en';
}

/* ── Qué voces hay ── */

const PREFERIDOS: Readonly<Record<IdiomaVoz, readonly string[]>> = {
  en: ['en-US', 'en-GB', 'en'],
  es: ['es-MX', 'es-US', 'es'],
};

/** Las voces del teléfono, ya en orden de preferencia. `null` mientras no se pregunta. */
let voces: Record<IdiomaVoz, string[]> | null = null;
let preguntando: Promise<void> | null = null;
/** Voces que fallaron al hablar (instaladas a medias, o que piden red sin haberla): se prueba la siguiente. */
const falladas = new Set<string>();
/** El idioma que se quiso oír y no tiene voz: la app lo avisa una sola vez. */
let faltante: IdiomaVoz | null = null;

/** Las que no piden internet primero; entre ellas, por país. */
function ordenar(todas: readonly Speech.Voice[], idioma: IdiomaVoz): string[] {
  const peso = (v: Speech.Voice) => {
    const pais = PREFERIDOS[idioma].findIndex((p) => v.language.startsWith(p));
    return (/network/i.test(v.identifier) ? 100 : 0) + (pais < 0 ? 10 : pais);
  };
  return todas
    .filter((v) => v.language.toLowerCase().startsWith(idioma))
    .map((v) => ({ id: v.identifier, peso: peso(v) }))
    .sort((a, b) => a.peso - b.peso || a.id.localeCompare(b.id))
    .map((v) => v.id);
}

/** Pregunta al teléfono qué voces tiene. Se repite al volver a la app: el usuario pudo haber instalado una. */
export function prepararVoces(): Promise<void> {
  preguntando ??= (async () => {
    try {
      const todas = await Speech.getAvailableVoicesAsync();
      voces = { en: ordenar(todas, 'en'), es: ordenar(todas, 'es') };
      falladas.clear();
    } catch {
      // Un teléfono sin texto a voz: se queda sin respaldo, no sin app.
      voces = { en: [], es: [] };
    }
    preguntando = null;
    avisar();
  })();
  return preguntando;
}

function vozPara(idioma: IdiomaVoz): string | null {
  return voces?.[idioma].find((v) => !falladas.has(v)) ?? null;
}

/** ¿La voz del teléfono puede decir este audio? Hasta que el teléfono contesta, no. */
export function puedeDecir(ruta: string | null): boolean {
  const idioma = idiomaDeAudio(ruta);
  return idioma !== null && vozPara(idioma) !== null;
}

/** El idioma del audio si hay voz para decirlo. Espera la respuesta del teléfono y, si falta la voz, lo deja anotado. */
export async function idiomaListo(ruta: string): Promise<IdiomaVoz | null> {
  const idioma = idiomaDeAudio(ruta);
  if (!idioma) return null;
  if (!voces) await prepararVoces();
  if (vozPara(idioma)) return idioma;
  marcarFaltante(idioma);
  return null;
}

function marcarFaltante(idioma: IdiomaVoz): void {
  if (faltante) return;
  faltante = idioma;
  avisar();
}

export function vozFaltante(): IdiomaVoz | null {
  return faltante;
}

/* ── Avisos: la marca «voz del teléfono» y los botones se enteran por aquí ── */

const oyentes = new Set<() => void>();

export function suscribirVoz(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

function avisar(): void {
  for (const oyente of oyentes) oyente();
}

/* ── Hablar ── */

/** Lo que tarda en decirse un texto a velocidad normal, aproximado: el teléfono no lo informa. */
const LETRAS_POR_SEGUNDO = 14;
const SEGUNDOS_MINIMO = 0.7;
/** Colchón para que el motor de voz arranque la primera vez. */
const MARGEN_MS = 5000;

interface Frase {
  texto: string;
  idioma: IdiomaVoz;
  rate: number;
  desde: number;
}

let sonando: Frase | null = null;
let enPausa: Frase | null = null;

function duracion(f: Frase): number {
  return Math.max(SEGUNDOS_MINIMO, f.texto.length / LETRAS_POR_SEGUNDO) / f.rate;
}

export function hablar(texto: string, idioma: IdiomaVoz, rate: number): void {
  const voz = vozPara(idioma);
  if (!voz) {
    marcarFaltante(idioma);
    terminar();
    return;
  }
  const mia: Frase = { texto, idioma, rate, desde: Date.now() };
  sonando = mia;
  enPausa = null;
  const alAcabar = () => {
    if (sonando === mia) terminar();
  };
  Speech.speak(texto, {
    voice: voz,
    language: idioma === 'en' ? 'en-US' : 'es-MX',
    rate,
    onStart: () => {
      mia.desde = Date.now();
    },
    onDone: alAcabar,
    onStopped: alAcabar,
    onError: () => {
      falladas.add(voz);
      if (sonando === mia) hablar(texto, idioma, rate);
      else avisar();
    },
  });
  avisar();
}

function terminar(): void {
  sonando = null;
  avisar();
}

/** Calla ya mismo y olvida lo que decía. */
export function callar(): void {
  enPausa = null;
  if (!sonando) return;
  terminar();
  void Speech.stop().catch(() => undefined);
}

/** Android no pausa el texto a voz: se calla y, al reanudar, la frase empieza otra vez. */
export function pausar(): void {
  const frase = sonando;
  if (!frase) return;
  callar();
  enPausa = frase;
}

export function reanudar(): boolean {
  const frase = enPausa;
  if (!frase) return false;
  hablar(frase.texto, frase.idioma, frase.rate);
  return true;
}

export function hablando(): boolean {
  return sonando !== null;
}

/** ¿La voz del teléfono tiene la palabra, sonando o en pausa? */
export function ocupada(): boolean {
  return sonando !== null || enPausa !== null;
}

/** Cuánto se espera, como mucho, a que termine lo que está diciendo. */
export function topeMs(): number {
  return sonando ? duracion(sonando) * 2000 + MARGEN_MS : 0;
}

/** Posición y duración aproximadas, en segundos: con esto se mueven la onda y las palabras resaltadas. */
export function progreso(): { pos: number; dur: number } {
  if (enPausa) return { pos: 0, dur: duracion(enPausa) };
  if (!sonando) return { pos: 0, dur: 0 };
  const dur = duracion(sonando);
  return { pos: Math.min(dur, (Date.now() - sonando.desde) / 1000), dur };
}
