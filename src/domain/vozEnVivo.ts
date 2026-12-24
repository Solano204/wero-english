/**
 * El idioma que hablan la app y el modelo de voz, a través del Worker (wero-voz). La app manda micrófono y recibe voz;
 * el modelo, sus instrucciones y la llave los pone el Worker. Aquí no hay red ni audio: solo qué se manda y qué
 * significa lo que llega.
 */

/** Por qué terminó una conversación ya abierta. Los cinco primeros los dice el Worker; `red` es que se cayó la conexión. */
export type MotivoFin = 'sin_minutos' | 'tope_global' | 'sesion_max' | 'cerrada' | 'error' | 'red';

/** Por qué no se pudo abrir. */
export type ErrorConexion = 'no_disponible' | 'sin_minutos' | 'tope_global' | 'red' | 'sesion' | 'otra_cuenta' | 'microfono' | 'ocupada';

export type EventoVoz =
  | { tipo: 'lista' }
  | { tipo: 'audio'; trozos: string[] }
  | { tipo: 'interrumpido' }
  | { tipo: 'fin'; motivo: MotivoFin };

export interface SaldoServidor {
  plan: 'prueba' | 'suscrito';
  disponibleSeg: number;
  reinicioMs: number | null;
}

const MOTIVOS: readonly MotivoFin[] = ['sin_minutos', 'tope_global', 'sesion_max', 'cerrada', 'error'];
const TROZO_TEXTO = 8192;

/** Un trozo de micrófono (PCM de 16 bits, mono, en base64) como lo espera el modelo. */
export function mensajeAudio(base64: string, tasaHz: number): string {
  return JSON.stringify({ realtimeInput: { audio: { data: base64, mimeType: `audio/pcm;rate=${tasaHz}` } } });
}

/**
 * El texto de un mensaje, llegue como texto o como binario. Byte a byte: lo que se lee (llaves y base64) es ASCII, y un
 * carácter de varios bytes dentro de un texto que no se usa nunca rompe la estructura del JSON.
 */
export function textoDe(data: unknown): string | null {
  if (typeof data === 'string') return data;
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : null;
  if (!bytes) return null;
  let texto = '';
  for (let i = 0; i < bytes.length; i += TROZO_TEXTO) texto += String.fromCharCode(...bytes.subarray(i, i + TROZO_TEXTO));
  return texto;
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
    return [{ tipo: 'fin', motivo }];
  }
  const eventos: EventoVoz[] = [];
  if ('setupComplete' in json) eventos.push({ tipo: 'lista' });
  const contenido = json.serverContent;
  if (esObjeto(contenido)) {
    // Si la persona interrumpió, lo que venga en ese mismo mensaje ya no se dice.
    if (contenido.interrupted === true) eventos.push({ tipo: 'interrumpido' });
    else {
      const trozos = trozosDeAudio(contenido);
      if (trozos.length > 0) eventos.push({ tipo: 'audio', trozos });
    }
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

/** `https://…` del Worker → `wss://…/voz`. */
export function urlDelSocket(workerUrl: string): string {
  return `${workerUrl.replace(/^http/, 'ws').replace(/\/+$/, '')}/voz`;
}
