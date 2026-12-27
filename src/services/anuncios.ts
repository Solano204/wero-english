import AsyncStorage from '@react-native-async-storage/async-storage';
import { ANUNCIOS } from '@/config/anuncios';
import { ANUNCIOS_ACTIVOS } from '@/config/monetizacion';
import { enPausa, leerMarcas, SIN_MARCAS, tocaPantalla, type MarcasAnuncios } from '@/domain/anuncios';
import type { Biblioteca, NativoCargado } from '@/services/admob';

/**
 * Los anuncios del plan gratis: si se pueden enseñar ahora y cuándo tocan. Quien los trae es AdMob (services/admob.ts),
 * que solo se carga desde `prepararAnuncios`: con ANUNCIOS_ACTIVOS apagado, o con un plan de paga, nunca arranca.
 *
 * Dónde van: tarjeta al terminar una actividad, banner en listas, pantalla completa entre actividades y el de premio,
 * que elige la persona. Nunca en Hablar con Wero, los clips de YouTube, la entrada, Planes, Ajustes ni los textos
 * legales: ninguna de esas pantallas importa nada de aquí (lo vigila check:anuncios).
 */
export interface Proveedor {
  /** Asks for consent where the law requires it and starts AdMob. False: ads cannot be requested. */
  iniciar: () => Promise<boolean>;
  /** Asks for whatever is missing: the native card, the full screen one and the rewarded one. */
  precargar: () => void;
  biblioteca: () => Biblioteca | null;
  /** The card already loaded, only once. Whoever takes it destroys it. */
  tomarNativo: () => NativoCargado | null;
  /** They end when the ad is closed. True: it was seen (the rewarded one, to the end). */
  pantalla: () => Promise<boolean>;
  premioListo: () => boolean;
  premio: () => Promise<boolean>;
}

export const CLAVE_ANUNCIOS = 'wero:anuncios';

let proveedor: Proveedor | null = null;
let marcas: MarcasAnuncios = SIN_MARCAS;
let vuelta = 0;
/** When the exit that waits for a full screen ad began. */
let saliendoDesde: number | null = null;
const oyentes = new Set<() => void>();
const avisar = (): void => oyentes.forEach((f) => f());

export function suscribirse(alCambiar: () => void): () => void {
  oyentes.add(alCambiar);
  return () => void oyentes.delete(alCambiar);
}

const recordar = (cambio: Partial<MarcasAnuncios>): void => {
  marcas = { ...marcas, ...cambio };
  void AsyncStorage.setItem(CLAVE_ANUNCIOS, JSON.stringify(marcas)).catch(() => undefined);
};

export const hayAnuncios = (): boolean => ANUNCIOS_ACTIVOS && proveedor !== null && !enPausa(marcas, Date.now(), ANUNCIOS.premioMs);

/** On entering the app. `pagado` is asked first: whoever pays never loads an ad. */
export async function prepararAnuncios(pagado: () => Promise<boolean>, p: Proveedor): Promise<void> {
  if (!ANUNCIOS_ACTIVOS) return;
  const esta = ++vuelta;
  if (await pagado()) return;
  const guardadas = await AsyncStorage.getItem(CLAVE_ANUNCIOS).catch(() => null);
  if (esta !== vuelta || !(await p.iniciar().catch(() => false)) || esta !== vuelta) return;
  marcas = leerMarcas(guardadas);
  proveedor = p;
  p.precargar();
  avisar();
}

/** A plan was just bought, or the session was closed. */
export function quitarAnuncios(): void {
  vuelta++;
  proveedor = null;
  avisar();
}

export const biblioteca = (): Biblioteca | null => (hayAnuncios() ? (proveedor?.biblioteca() ?? null) : null);
export const tomarNativo = (): NativoCargado | null => (hayAnuncios() ? (proveedor?.tomarNativo() ?? null) : null);
export const precargar = (): void => {
  if (hayAnuncios()) proveedor?.precargar();
};

/**
 * Leaves a finished activity: with the full screen ad first, if it is time for one. `seguir` runs only once per exit:
 * a second tap while the ad opens is ignored, and one later on goes ahead, in case Google never tells it was closed.
 */
export function entreActividades(seguir: () => void): void {
  const ahora = Date.now();
  if (saliendoDesde !== null && ahora >= saliendoDesde && ahora - saliendoDesde < ANUNCIOS.dobleToqueMs) return;
  if (saliendoDesde !== null || !proveedor || !hayAnuncios() || !tocaPantalla(marcas, ahora, ANUNCIOS.esperaPantallaMs)) {
    saliendoDesde = null;
    return seguir();
  }
  saliendoDesde = ahora;
  void proveedor
    .pantalla()
    .catch(() => false)
    .then((visto) => {
      if (visto) recordar({ ultimoPantalla: Date.now() });
      precargar();
      if (saliendoDesde !== ahora) return;
      saliendoDesde = null;
      seguir();
    });
}

export const premioListo = (): boolean => hayAnuncios() && proveedor?.premioListo() === true;

/** The one the person chooses to watch: seen to the end, it gives 30 minutes without ads. */
export async function verPremio(): Promise<boolean> {
  if (!premioListo() || !(await proveedor?.premio().catch(() => false))) return false;
  recordar({ sinHasta: Date.now() + ANUNCIOS.premioMs });
  avisar();
  return true;
}
