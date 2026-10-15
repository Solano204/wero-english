import { getRandomEntries } from '@/data/repos/frases';
import * as pool from './pool';
import { anotar, contadores, reiniciar } from './registro';
import { tocarEfecto } from './efectos';
import { isPlaying, play, playSlow } from './reproductor';
import { ARRANQUE_TIMEOUT_MS } from './tipos';

/**
 * Las pruebas de la pantalla oculta de Diagnóstico de audio (Ajustes → Acerca de, 7 toques en la
 * versión). Existen porque la falla de 1.3.1 tardaba 2-3 minutos de uso real en aparecer: aquí se
 * comprime ese uso en unos minutos sin intervención y se mide si algo dejó de arrancar y en qué número.
 */

export interface ResultadoPrueba {
  pedidas: number;
  arrancaron: number;
  fallaron: number;
  /** En qué número de reproducción empezaron las fallas. 0 = ninguna falló. */
  primeraFalla: number;
  playersMaximo: number;
  oyentesMaximo: number;
  segundos: number;
}

const espera = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Pausa entre sonidos, como en el uso real. */
const PAUSA_MIN_MS = 300;
const PAUSA_MAX_MS = 800;

function pausa(): Promise<void> {
  return espera(PAUSA_MIN_MS + Math.random() * (PAUSA_MAX_MS - PAUSA_MIN_MS));
}

/**
 * ¿Arrancó de verdad? No basta con que play() haya devuelto true: la falla de 1.3.1 era justo que el
 * player aceptaba play() y nunca llegaba a sonar. `arrancando` solo se apaga cuando llega un aviso del
 * player diciendo que SUENA, así que es la señal buena.
 */
async function esperarArranque(comprobar: () => boolean): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < ARRANQUE_TIMEOUT_MS) {
    if (comprobar()) return true;
    await espera(20);
  }
  return false;
}

function vozArranco(): boolean {
  return isPlaying() || !pool.voz().arrancando;
}

function sfxArranco(desde: number): boolean {
  return pool.ranuras().some((r) => r.nombre !== 'voz' && r.tocadoEn >= desde && !r.arrancando);
}

interface Cuenta {
  pedidas: number;
  arrancaron: number;
  fallaron: number;
  primeraFalla: number;
}

function anotarIntento(c: Cuenta, ok: boolean): void {
  c.pedidas++;
  if (ok) {
    c.arrancaron++;
    return;
  }
  c.fallaron++;
  if (c.primeraFalla === 0) c.primeraFalla = c.pedidas;
}

/** Rutas de audio reales del catálogo, en inglés y español, para que la prueba use lo mismo que la app. */
async function rutasDePrueba(cuantas: number): Promise<{ en: string[]; es: string[] }> {
  const entradas = await getRandomEntries({ modoLimpio: true, niveles: [1, 2, 3] }, cuantas, { conAudio: true });
  return {
    en: entradas.map((e) => e.audio_en).filter((a): a is string => Boolean(a)),
    es: entradas.map((e) => e.audio_es).filter((a): a is string => Boolean(a)),
  };
}

function elegir<T>(lista: readonly T[], i: number): T | null {
  return lista.length === 0 ? null : lista[i % lista.length]!;
}

/**
 * Reproduce `total` sonidos seguidos sin intervención, mezclando frases en inglés y español, modo lento y
 * efectos de acierto/fallo, con pausas de 300-800 ms. Son unos 5 minutos de uso real comprimido.
 */
export async function pruebaDeEstres(
  total = 600,
  onProgreso?: (hecho: number, total: number) => void,
  seguir: () => boolean = () => true
): Promise<ResultadoPrueba> {
  reiniciar();
  anotar('nota', `prueba de estrés: ${total} sonidos`);
  const t0 = Date.now();
  const { en, es } = await rutasDePrueba(40);
  const c: Cuenta = { pedidas: 0, arrancaron: 0, fallaron: 0, primeraFalla: 0 };

  for (let i = 0; i < total && seguir(); i++) {
    const paso = i % 5;
    if (paso === 4) {
      // Efecto de acierto o fallo.
      const desde = Date.now();
      await tocarEfecto(i % 10 === 4 ? 'fail' : 'success');
      anotarIntento(c, await esperarArranque(() => sfxArranco(desde)));
    } else {
      const ruta = paso === 1 ? elegir(es, i) : elegir(en, i);
      if (!ruta) {
        // Sin catálogo con audio no hay nada que medir: se anota y se sale.
        anotar('nota', 'sin rutas de audio en el catálogo');
        break;
      }
      const sonó = paso === 2 ? await playSlow(ruta) : await play(ruta);
      anotarIntento(c, sonó && (await esperarArranque(vozArranco)));
    }
    onProgreso?.(i + 1, total);
    await pausa();
  }

  const n = contadores();
  return {
    ...c,
    playersMaximo: n.playersMaximo,
    oyentesMaximo: n.oyentesMaximo,
    segundos: Math.round((Date.now() - t0) / 1000),
  };
}

/**
 * Alterna `vueltas` veces micrófono → frase → efecto. Prueba que después de usar el micrófono el audio
 * siga sonando (el modo de audio se restaura en el `finally` de `conMicrofono`).
 *
 * `escuchar` lo pasa la pantalla: así este archivo no importa services/voz, que a su vez importa el audio
 * (sería un ciclo; ver `npm run check:capas`).
 */
export async function pruebaConMicrofono(
  escuchar: () => Promise<void>,
  vueltas = 20,
  onProgreso?: (hecho: number, total: number) => void,
  seguir: () => boolean = () => true
): Promise<ResultadoPrueba> {
  reiniciar();
  anotar('nota', `prueba con micrófono: ${vueltas} vueltas`);
  const t0 = Date.now();
  const { en } = await rutasDePrueba(20);
  const c: Cuenta = { pedidas: 0, arrancaron: 0, fallaron: 0, primeraFalla: 0 };

  for (let i = 0; i < vueltas && seguir(); i++) {
    try {
      await escuchar();
    } catch {
      // Un fallo del reconocedor no invalida la prueba: lo que se mide es si el audio vuelve después.
      anotar('nota', `el micrófono falló en la vuelta ${i + 1}`);
    }
    if (!seguir()) break;

    const ruta = elegir(en, i);
    if (ruta) {
      const sonó = await play(ruta);
      anotarIntento(c, sonó && (await esperarArranque(vozArranco)));
    }

    const desde = Date.now();
    await tocarEfecto('success');
    anotarIntento(c, await esperarArranque(() => sfxArranco(desde)));

    onProgreso?.(i + 1, vueltas);
    await pausa();
  }

  const n = contadores();
  return {
    ...c,
    playersMaximo: n.playersMaximo,
    oyentesMaximo: n.oyentesMaximo,
    segundos: Math.round((Date.now() - t0) / 1000),
  };
}
