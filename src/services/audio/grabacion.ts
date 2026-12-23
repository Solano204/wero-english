import { crearGrabadora, permisoMicrofono, type GrabadoraNativa } from './nativo';
import { cancelar } from './reproductor';
import { conMicrofono } from './sesion';

/**
 * Grabarse para comparar con el original (Shadowing). Una sola toma a la vez: `empezarGrabacion` calla la voz,
 * abre el micrófono dentro de `conMicrofono` y lo mantiene abierto hasta `terminarGrabacion`, que devuelve la ruta
 * `file://` de la toma (o null si no se pudo).
 */

interface Toma {
  grabadora: GrabadoraNativa;
  soltarMicrofono: () => void;
  microfonoLibre: Promise<void>;
}

let toma: Toma | null = null;

export async function empezarGrabacion(): Promise<boolean> {
  if (toma) return true;
  if (!(await permisoMicrofono())) return false;
  cancelar();
  const grabadora = crearGrabadora();
  let soltarMicrofono: () => void = () => {};
  const fin = new Promise<void>((r) => {
    soltarMicrofono = r;
  });
  let avisarArranque: (ok: boolean) => void = () => {};
  const arranque = new Promise<boolean>((r) => {
    avisarArranque = r;
  });
  const microfonoLibre = conMicrofono(async () => {
    try {
      await grabadora.empezar();
    } catch {
      avisarArranque(false);
      return;
    }
    avisarArranque(true);
    await fin;
  });
  toma = { grabadora, soltarMicrofono, microfonoLibre };
  if (await arranque) return true;
  toma = null;
  await microfonoLibre;
  grabadora.liberar();
  return false;
}

export async function terminarGrabacion(): Promise<string | null> {
  if (!toma) return null;
  const { grabadora, soltarMicrofono, microfonoLibre } = toma;
  toma = null;
  let uri: string | null = null;
  try {
    uri = await grabadora.terminar();
  } catch {
    uri = null;
  }
  soltarMicrofono();
  await microfonoLibre;
  grabadora.liberar();
  return uri;
}

export const grabando = (): boolean => toma !== null;
