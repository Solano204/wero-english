/**
 * El idioma que hablan la app y el modelo de voz, a través del Worker (wero-voz). La app manda micrófono y recibe voz;
 * el modelo, sus instrucciones y la llave los pone el Worker. Aquí no hay red ni audio: solo qué se manda y qué
 * significa lo que llega.
 */
import type { ModoVoz } from './minutosVoz';
import type { ErrorVoz } from './transcripcionVoz';


/** Por qué terminó una conversación ya abierta. Los cinco primeros los dice el Worker; `red` es que se cayó la conexión. */
export type MotivoFin = 'sin_minutos' | 'tope_global' | 'sesion_max' | 'cerrada' | 'error' | 'red';

/** Por qué no se pudo abrir. */
export type ErrorConexion = 'no_disponible' | 'sin_minutos' | 'tope_global' | 'red' | 'sesion' | 'otra_cuenta' | 'microfono' | 'ocupada';

export type EventoVoz =
  | { tipo: 'lista' }
  | { tipo: 'audio'; trozos: string[] }
  | { tipo: 'interrumpido' }
  /** A piece of what was said, as text: by the person (`tu`, as the model heard it) or by Wero. */
  | { tipo: 'texto'; quien: 'tu' | 'wero'; texto: string }
  /** Wero finished its turn. */
  | { tipo: 'turno' }
  /**
   * The Worker's corrector reviewed one whole turn of the person: `turno` says which, `dijo` the sentence reviewed,
   * `errores` everything it found (empty: it was fine).
   */
  | { tipo: 'revision'; turno: number; dijo: string; errores: ErrorVoz[] }
  /** The Worker could not review that turn (no quota, no answer). */
  | { tipo: 'sin_revisar'; turno: number; dijo: string }
  /** What Wero said in one line (`dijo`), in Spanish. */
  | { tipo: 'traduccion'; dijo: string; es: string }
  /** `detalle`: who closed and why, as the Worker tells it ("modelo · 1011 · Internal error"). Empty when unknown. */
  | { tipo: 'fin'; motivo: MotivoFin; detalle: string };

export interface SaldoServidor {
  plan: 'prueba' | 'suscrito';
  disponibleSeg: number;
  /** Los de «Practica una palabra». Falta si el Worker es anterior a ese modo. */
  palabraSeg?: number;
  reinicioMs: number | null;
  /** Con una compra de Google Play: cuál de los planes es, sus minutos y si se va a renovar. */
  nivel?: string;
  minutosMes?: number;
  renueva?: boolean;
}

/** The same answer, with the seconds of that mode in `disponibleSeg`. Null: this Worker does not know the mode. */
export function saldoDelModo(s: SaldoServidor, modo: ModoVoz): SaldoServidor | null {
  if (modo === 'libre') return s;
  return typeof s.palabraSeg === 'number' && Number.isFinite(s.palabraSeg) ? { ...s, disponibleSeg: s.palabraSeg } : null;
}

const MOTIVOS: readonly MotivoFin[] = ['sin_minutos', 'tope_global', 'sesion_max', 'cerrada', 'error'];
const TROZO_TEXTO = 8192;

/** Un trozo de micrófono (PCM de 16 bits, mono, en base64) como lo espera el modelo. */
export function mensajeAudio(base64: string, tasaHz: number): string {
  return JSON.stringify({ realtimeInput: { audio: { data: base64, mimeType: `audio/pcm;rate=${tasaHz}` } } });
}

/** One UTF-8 character starting at `i`: its code point and how many bytes it took. A broken sequence reads as U+FFFD. */
function caracterUtf8(b: Uint8Array, i: number): [number, number] {
  const c = b[i]!;
  const largo = c < 0x80 ? 1 : c >= 0xc2 && c < 0xe0 ? 2 : c >= 0xe0 && c < 0xf0 ? 3 : c >= 0xf0 && c < 0xf5 ? 4 : 0;
  if (largo === 1) return [c, 1];
  if (largo === 0 || i + largo > b.length) return [0xfffd, 1];
  let punto = c & (0xff >> (largo + 1));
  for (let k = 1; k < largo; k++) {
    const sig = b[i + k]!;
    if ((sig & 0xc0) !== 0x80) return [0xfffd, 1];
    punto = (punto << 6) | (sig & 0x3f);
  }
  return [punto, largo];
}

/**
 * El texto de un mensaje, llegue como texto o como binario (UTF-8). Se decodifica aquí y no con TextDecoder, que no
 * está en todos los motores de la app: lo que dijo la persona y lo que contesta Wero traen acentos y comillas.
 */
export function textoDe(data: unknown): string | null {
  if (typeof data === 'string') return data;
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : null;
  if (!bytes) return null;
  let texto = '';
  let puntos: number[] = [];
  for (let i = 0; i < bytes.length; ) {
    const [punto, largo] = caracterUtf8(bytes, i);
    puntos.push(punto);
    i += largo;
    if (puntos.length >= TROZO_TEXTO) {
      texto += String.fromCodePoint(...puntos);
      puntos = [];
    }
  }
  return texto + String.fromCodePoint(...puntos);
}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function trozosDeAudio(contenido: Record<string, unknown>): string[] {
  const turno = contenido.modelTurn;
  const partes = esObjeto(turno) && Array.isArray(turno.parts) ? turno.parts : [];
  return partes.flatMap((parte) => {
    const dato = esObjeto(parte) ? parte.inlineData : null;
    if (!esObjeto(dato) || typeof dato.data !== 'string' || dato.data === '') return [];
    return typeof dato.mimeType === 'string' && dato.mimeType.startsWith('audio/pcm') ? [dato.data] : [];
  });
}

/** One short line saying who closed a conversation and why. Only what is known goes in. */
export function detalleDeCierre(origen: unknown, codigo: unknown, razon: unknown): string {
  const partes = [typeof origen === 'string' ? origen : '', typeof codigo === 'number' ? String(codigo) : '', typeof razon === 'string' ? razon.trim() : ''];
  return partes.filter((p) => p !== '').join(' · ').slice(0, 160);
}

const recortado = (v: unknown): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 240) : '');

/** One mistake, only if it really is one: a known class, and words, correction and reason all there. */
function errorDe(v: unknown): ErrorVoz | null {
  if (!esObjeto(v) || (v.clase !== 'error' && v.clase !== 'sugerencia')) return null;
  const e: ErrorVoz = { clase: v.clase, dijo: recortado(v.dijo), correcto: recortado(v.correcto), porque: recortado(v.porque) };
  return e.dijo !== '' && e.correcto !== '' && e.porque !== '' ? e : null;
}

/** Which turn of the person a message of the Worker is about, and what it said. */
function turnoDe({ turno, dijo }: Record<string, unknown>): { turno: number; dijo: string } | null {
  return typeof turno === 'number' && Number.isInteger(turno) && turno >= 1 && typeof dijo === 'string' ? { turno, dijo } : null;
}

/** The corrector's review of a turn, as the Worker sends it. Anything that is not one is nothing. */
export function revisionDe(json: Record<string, unknown>): Extract<EventoVoz, { tipo: 'revision' }> | null {
  const turno = turnoDe(json);
  if (!turno || !Array.isArray(json.errores)) return null;
  const errores = json.errores.map(errorDe).filter((e): e is ErrorVoz => e !== null);
  return { tipo: 'revision', ...turno, errores };
}

/** The translation of a line of Wero's, as the Worker sends it. */
function traduccionDe(json: Record<string, unknown>): EventoVoz[] {
  const { dijo, es } = json;
  return typeof dijo === 'string' && dijo !== '' && typeof es === 'string' && es.trim() !== '' ? [{ tipo: 'traduccion', dijo, es: es.trim() }] : [];
}

const textoDeTranscripcion = (t: unknown): string => (esObjeto(t) && typeof t.text === 'string' ? t.text : '');

/** Qué pasó, según un mensaje que llegó por el socket. Lo que no se entiende no es nada: nunca truena. */
export function leerMensaje(data: unknown): EventoVoz[] {
  const texto = textoDe(data);
  if (texto === null) return [];
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    return [];
  }
  if (!esObjeto(json)) return [];
  if (json.wero === 'fin') {
    const motivo = MOTIVOS.find((m) => m === json.motivo) ?? 'error';
    return [{ tipo: 'fin', motivo, detalle: detalleDeCierre(json.origen, json.codigo, json.razon) }];
  }
  if (json.wero === 'correccion') {
    const revision = revisionDe(json);
    return revision ? [revision] : [];
  }
  if (json.wero === 'sin_revisar') {
    const turno = turnoDe(json);
    return turno ? [{ tipo: 'sin_revisar', ...turno }] : [];
  }
  if (json.wero === 'traduccion') return traduccionDe(json);
  const eventos: EventoVoz[] = [];
  if ('setupComplete' in json) eventos.push({ tipo: 'lista' });
  const contenido = json.serverContent;
  if (esObjeto(contenido)) {
    const oido = textoDeTranscripcion(contenido.inputTranscription);
    if (oido) eventos.push({ tipo: 'texto', quien: 'tu', texto: oido });
    const dicho = textoDeTranscripcion(contenido.outputTranscription);
    if (dicho) eventos.push({ tipo: 'texto', quien: 'wero', texto: dicho });
    // Si la persona interrumpió, lo que venga en ese mismo mensaje ya no se dice.
    if (contenido.interrupted === true) eventos.push({ tipo: 'interrumpido' });
    else {
      const trozos = trozosDeAudio(contenido);
      if (trozos.length > 0) eventos.push({ tipo: 'audio', trozos });
    }
    if (contenido.turnComplete === true || contenido.interrupted === true) eventos.push({ tipo: 'turno' });
  }
  return eventos;
}

/** Lo que dice `/voz/saldo`. Null: se puede abrir. */
export function errorDeSaldo(status: number, cuerpo: unknown): ErrorConexion | null {
  if (status === 200) return esSaldo(cuerpo) && cuerpo.disponibleSeg > 0 ? null : esSaldo(cuerpo) ? 'sin_minutos' : 'red';
  if (status === 401) return 'sesion';
  if (status >= 500) return 'no_disponible';
  return 'red';
}

export function esSaldo(cuerpo: unknown): cuerpo is SaldoServidor {
  return (
    esObjeto(cuerpo) &&
    (cuerpo.plan === 'prueba' || cuerpo.plan === 'suscrito') &&
    typeof cuerpo.disponibleSeg === 'number' &&
    Number.isFinite(cuerpo.disponibleSeg) &&
    (cuerpo.reinicioMs === null || typeof cuerpo.reinicioMs === 'number')
  );
}

/**
 * Por qué el Worker no aceptó abrir el socket. El teléfono solo deja ver el texto del error, que trae el código HTTP
 * ("Expected HTTP 101 response but was '402 Payment Required'"). El saldo ya se revisó antes: aquí llegan las carreras.
 */
export function errorDeApertura(mensaje: unknown): ErrorConexion {
  const codigo = typeof mensaje === 'string' ? mensaje.match(/\b(401|402|409|503)\b/)?.[1] : undefined;
  if (codigo === '401') return 'sesion';
  if (codigo === '402') return 'sin_minutos';
  if (codigo === '409') return 'ocupada';
  if (codigo === '503') return 'tope_global';
  return 'red';
}

/** `https://…` del Worker → `wss://…/voz`; con la palabra que se va a practicar, si hay. */
export function urlDelSocket(workerUrl: string, palabra = ''): string {
  return `${workerUrl.replace(/^http/, 'ws').replace(/\/+$/, '')}/voz${palabra ? `?palabra=${encodeURIComponent(palabra)}` : ''}`;
}

/** The Worker's own voice session for an account: what the app keeps so it does not ask Google again. */
export interface SesionVoz {
  token: string;
  expiraMs: number;
}

/** With less than this left, a session is renewed instead of used: it must not run out mid-conversation. */
export const MARGEN_SESION_MS = 24 * 60 * 60_000;

export const esSesionGuardada = (v: unknown): v is SesionVoz =>
  esObjeto(v) && typeof v.token === 'string' && v.token.startsWith('w1.') && typeof v.expiraMs === 'number' && Number.isFinite(v.expiraMs);

/** Can this stored session be used right now, without asking anybody? */
export const sesionUtil = (s: SesionVoz | null, ahoraMs: number): s is SesionVoz => s !== null && s.expiraMs - ahoraMs > MARGEN_SESION_MS;

/** What `POST /voz/sesion` answers, if it is a session for exactly this account. Anything else is no session. */
export function sesionDeRespuesta(status: number, cuerpo: unknown, sub: string): SesionVoz | null {
  if (status !== 200 || !esObjeto(cuerpo) || cuerpo.sub !== sub) return null;
  const s = { token: cuerpo.token, expiraMs: cuerpo.expiraMs };
  return esSesionGuardada(s) ? s : null;
}
