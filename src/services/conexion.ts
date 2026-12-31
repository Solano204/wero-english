import { NetworkStateType, addNetworkStateListener, getNetworkStateAsync } from 'expo-network';

/**
 * Si hay red y de qué tipo. Es el único archivo que habla con expo-network: las descargas (`media.ts`), el respaldo de
 * voz (`audio/reproductor.ts`), los avisos «sin conexión» y el inicio de sesión preguntan aquí.
 *
 * Un «sin red» nunca se da por definitivo. Android le corta la red a la app en segundo plano y se la devuelve al volver,
 * pero expo-network no avisa de lo segundo: con wifi, la app se quedaba diciendo «no hay conexión». Por eso,
 * mientras diga que no hay, se vuelve a preguntar cada REPASO_MS (en segundo plano Android detiene los temporizadores, y
 * al volver a la app el que quedó pendiente corre enseguida).
 */
interface Red {
  /** `undefined` mientras no se sabe: solo se dice «sin conexión» cuando el teléfono lo confirma. */
  conectado: boolean | undefined;
  tipo: NetworkStateType | undefined;
}

const REPASO_MS = 2_000;

let red: Red = { conectado: undefined, tipo: undefined };
let escuchando: Promise<void> | null = null;
let repaso: ReturnType<typeof setTimeout> | null = null;
const oyentes = new Set<() => void>();

function guardar(e: { type?: NetworkStateType; isConnected?: boolean }): void {
  // UNKNOWN viene con isConnected en false, pero solo dice que Android no supo contestar.
  const conectado = e.type === NetworkStateType.UNKNOWN ? undefined : e.isConnected ?? (e.type === undefined ? undefined : e.type !== NetworkStateType.NONE);
  const cambio = red.tipo !== e.type || red.conectado !== conectado;
  red = { tipo: e.type, conectado };
  repasar();
  if (cambio) for (const oyente of oyentes) oyente();
}

async function preguntar(): Promise<void> {
  try {
    guardar(await getNetworkStateAsync());
  } catch {
    // Sin módulo de red (Expo Go) no se sabe qué red es.
    repasar();
  }
}

/** Si dice «sin red», lo comprueba otra vez en un rato. */
function repasar(): void {
  if (repaso || !sinConexion()) return;
  repaso = setTimeout(() => {
    repaso = null;
    void preguntar();
  }, REPASO_MS);
}

/** Empieza a escuchar la red (una sola vez) y espera la primera respuesta. Nunca lanza. */
export function escucharRed(): Promise<void> {
  escuchando ??= (async () => {
    try {
      addNetworkStateListener(guardar);
    } catch {
      // Sin módulo de red (Expo Go) no se sabe qué red es.
    }
    await preguntar();
  })();
  return escuchando;
}

/** ¿El teléfono dice que no hay red? Mientras no se sabe, no. */
export function sinConexion(): boolean {
  return red.conectado === false;
}

export function esWifi(): boolean {
  return red.tipo === NetworkStateType.WIFI || red.tipo === NetworkStateType.ETHERNET;
}

export function suscribirRed(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}
