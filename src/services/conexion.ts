import { NetworkStateType, addNetworkStateListener, getNetworkStateAsync } from 'expo-network';

/**
 * Si hay red y de qué tipo. Es el único archivo que habla con expo-network: las descargas (`media.ts`), el respaldo de
 * voz (`audio/reproductor.ts`), los avisos «sin conexión» y el inicio de sesión preguntan aquí.
 */
interface Red {
  /** `undefined` mientras no se sabe: solo se dice «sin conexión» cuando el teléfono lo confirma. */
  conectado: boolean | undefined;
  tipo: NetworkStateType | undefined;
}

let red: Red = { conectado: undefined, tipo: undefined };
let escuchando: Promise<void> | null = null;
const oyentes = new Set<() => void>();

function guardar(e: { type?: NetworkStateType; isConnected?: boolean }): void {
  const conectado = e.isConnected ?? (e.type === undefined ? undefined : e.type !== NetworkStateType.NONE);
  if (red.tipo === e.type && red.conectado === conectado) return;
  red = { tipo: e.type, conectado };
  for (const oyente of oyentes) oyente();
}

/** Empieza a escuchar la red (una sola vez) y espera la primera respuesta. Nunca lanza. */
export function escucharRed(): Promise<void> {
  escuchando ??= (async () => {
    try {
      addNetworkStateListener(guardar);
      guardar(await getNetworkStateAsync());
    } catch {
      // Sin módulo de red (Expo Go) no se sabe qué red es.
    }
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
