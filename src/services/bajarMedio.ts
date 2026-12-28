import { Directory, File, Paths } from 'expo-file-system';
import {
  MEDIOS_429_INTENTOS,
  MEDIOS_429_TOPE_MS,
  MEDIOS_DESCARGAS_SIMULTANEAS,
  MEDIOS_FRENO_CALMA_MS,
  MEDIOS_FRENO_UMBRAL,
  MEDIOS_FRENO_VENTANA_MS,
  MEDIOS_RED_REINTENTOS,
  MEDIOS_TIEMPO_MAXIMO_MS,
} from '@/config/medios';
import { crearFreno, esperaTras429, esperaTrasErrorDeRed } from '@/domain/reintentos';

/** La parte de red de una descarga de R2: un intento, sus reintentos y el freno global. La usa services/media.ts. */
/* ── Reintentos: 404/403 no existe, 429 más despacio, red caída ── */

export type Fin = 'ok' | 'no_existe' | 'lento' | 'red';
type Intento = { tipo: 'ok' } | { tipo: 'no_existe' } | { tipo: 'red' } | { tipo: 'lento'; retryAfter: string | null };

const freno = crearFreno({
  normal: MEDIOS_DESCARGAS_SIMULTANEAS,
  umbral: MEDIOS_FRENO_UMBRAL,
  ventanaMs: MEDIOS_FRENO_VENTANA_MS,
  calmaMs: MEDIOS_FRENO_CALMA_MS,
});

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Qué hacer con una respuesta buena. Si lanza, el intento cuenta como red. */
type Usar = (res: Response) => Promise<void>;
interface Opciones {
  cabeceras?: Record<string, string>;
  tiempoMs?: number;
}

/** Un solo intento. Nunca lanza: todo error que no sea una respuesta del servidor cuenta como red. */
async function intentar(url: string, usar: Usar, { cabeceras, tiempoMs = MEDIOS_TIEMPO_MAXIMO_MS }: Opciones): Promise<Intento> {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), tiempoMs);
  try {
    const res = await fetch(url, { signal: corte.signal, headers: cabeceras });
    if (res.status === 429) return { tipo: 'lento', retryAfter: res.headers.get('Retry-After') };
    if (res.status === 404 || res.status === 403) return { tipo: 'no_existe' };
    if (!res.ok) return { tipo: 'red' };
    await usar(res);
    return { tipo: 'ok' };
  } catch {
    return { tipo: 'red' };
  } finally {
    clearTimeout(reloj);
  }
}

/** 429: hasta MEDIOS_429_INTENTOS con espera creciente (o Retry-After). Red: MEDIOS_RED_REINTENTOS reintentos. */
export async function conReintentos(url: string, usar: Usar, opciones: Opciones = {}): Promise<Fin> {
  let lentos = 0;
  let caidas = 0;
  while (true) {
    const r = await intentar(url, usar, opciones);
    if (r.tipo === 'ok' || r.tipo === 'no_existe') return r.tipo;
    if (r.tipo === 'lento') {
      freno.anotar429(Date.now());
      lentos += 1;
      if (lentos >= MEDIOS_429_INTENTOS) return 'lento';
      await esperar(esperaTras429(lentos, r.retryAfter, Date.now(), MEDIOS_429_TOPE_MS));
    } else {
      caidas += 1;
      if (caidas > MEDIOS_RED_REINTENTOS) return 'red';
      await esperar(esperaTrasErrorDeRed(caidas));
    }
  }
}

/** Baja un archivo entero a `parte`. */
export function bajarConReintentos(url: string, parte: File): Promise<Fin> {
  return conReintentos(url, async (res) => {
    const bytes = new Uint8Array(await res.arrayBuffer());
    const carpeta = new Directory(Paths.dirname(parte.uri));
    if (!carpeta.exists) carpeta.create({ intermediates: true });
    if (parte.exists) parte.delete();
    parte.create();
    parte.write(bytes);
  });
}

/** Cuántas descargas pueden correr a la vez ahora: 1 con el freno puesto, si no MEDIOS_DESCARGAS_SIMULTANEAS. */
export function concurrenciaPermitida(): number {
  return freno.concurrencia(Date.now());
}
