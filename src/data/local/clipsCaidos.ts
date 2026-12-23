import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Los videos de Clips que YouTube no dejó ver, marcados en el teléfono hasta que vuelvan a reproducirse. Es por video
 * y no por clip: si YouTube baja uno, se caen todos sus clips.
 */
const CLAVE = 'wero:clips-caidos';

export interface ClipCaido {
  /** El clip en que se notó. */
  clip: string;
  /** Código de error del reproductor de YouTube. */
  codigo: number;
  /** ISO 8601. */
  fecha: string;
}
export type ClipsCaidos = Readonly<Record<string, ClipCaido>>;

async function leer(): Promise<ClipsCaidos> {
  try {
    const crudo = await AsyncStorage.getItem(CLAVE);
    const datos = crudo ? (JSON.parse(crudo) as unknown) : {};
    return datos && typeof datos === 'object' && !Array.isArray(datos) ? (datos as ClipsCaidos) : {};
  } catch {
    return {};
  }
}

// Las escrituras van en fila para no pisarse.
let fila: Promise<void> = Promise.resolve();
function enFila(cambio: () => Promise<void>): Promise<void> {
  const esta = fila.then(cambio);
  fila = esta.catch(() => undefined);
  return esta;
}

export const leerClipsCaidos = (): Promise<ClipsCaidos> => fila.then(leer);

export const marcarClipCaido = (video: string, caido: ClipCaido): Promise<void> =>
  enFila(async () => AsyncStorage.setItem(CLAVE, JSON.stringify({ ...(await leer()), [video]: caido })));

export const quitarClipCaido = (video: string): Promise<void> =>
  enFila(async () => {
    const { [video]: caido, ...resto } = await leer();
    if (caido) await AsyncStorage.setItem(CLAVE, JSON.stringify(resto));
  });
