/**
 * Cuánto esperar entre reintentos de una descarga, y el freno global contra el límite de peticiones del servidor.
 * Puro: el reloj entra como parámetro.
 */

/** Espera antes del reintento `intento` (1, 2, 3…) tras un 429: 1 s, 2 s, 4 s, 8 s… con tope; `Retry-After` manda si viene. */
export function esperaTras429(intento: number, retryAfter: string | null, ahora: number, topeMs: number): number {
  const pedida = leerRetryAfter(retryAfter, ahora);
  const exponencial = 1000 * 2 ** Math.max(0, intento - 1);
  return Math.min(pedida ?? exponencial, topeMs);
}

/** Espera antes del reintento `intento` tras un error de red: 1 s, 2 s, 4 s. */
export function esperaTrasErrorDeRed(intento: number): number {
  return 1000 * 2 ** Math.max(0, intento - 1);
}

/** `Retry-After` en ms: acepta segundos ("5") o una fecha HTTP. Null si no viene o no se entiende. */
export function leerRetryAfter(valor: string | null, ahora: number): number | null {
  if (!valor) return null;
  const texto = valor.trim();
  if (/^\d+$/.test(texto)) return Number(texto) * 1000;
  const fecha = Date.parse(texto);
  return Number.isNaN(fecha) ? null : Math.max(0, fecha - ahora);
}

export interface OpcionesFreno {
  /** Concurrencia sin freno. */
  normal: number;
  /** Cuántos 429 dentro de la ventana prenden el freno. */
  umbral: number;
  ventanaMs: number;
  /** Sin 429 durante esto, el freno se suelta. */
  calmaMs: number;
}

export interface Freno {
  anotar429: (ahora: number) => void;
  concurrencia: (ahora: number) => number;
}

/** Con `umbral` 429 en `ventanaMs`, baja a 1 descarga; vuelve a `normal` tras `calmaMs` sin ningún 429. */
export function crearFreno({ normal, umbral, ventanaMs, calmaMs }: OpcionesFreno): Freno {
  let recientes: number[] = [];
  let ultimo = -Infinity;
  let frenado = false;
  return {
    anotar429(ahora) {
      recientes = [...recientes.filter((t) => ahora - t < ventanaMs), ahora];
      ultimo = ahora;
      if (recientes.length >= umbral) frenado = true;
    },
    concurrencia(ahora) {
      if (frenado && ahora - ultimo >= calmaMs) {
        frenado = false;
        recientes = [];
      }
      return frenado ? 1 : normal;
    },
  };
}
