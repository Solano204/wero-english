import { Directory } from 'expo-file-system';
import { olvidarMedios, rutasDescargadas } from '@/data/repos/medios';
import { avanceBorrado, ponerBorrado } from './estadoBorrado';
import { MEDIA_DIR, borrarArchivo, soltarPendientes } from './media';
import { detenerPaquete, reiniciarPaquete } from './paqueteCompleto';

/** Archivos por tanda: unos 40 ms. Entre tanda y tanda la pantalla se dibuja y se puede tocar. */
const TANDA = 20;
/** Cada cuántos se olvidan en la base y se avisa el avance. */
const LOTE = TANDA * 10;

const respiro = () => new Promise<void>((r) => setTimeout(r, 0));

/** Borra todo lo bajado de internet. Lo empaquetado no se toca. Mientras dura, no se descarga nada. */
export async function borrarDescargados(): Promise<void> {
  if (avanceBorrado()) return;
  ponerBorrado({ borrados: 0, total: 0 });
  try {
    await detenerPaquete();
    await borrarArchivos(await rutasDescargadas());
    // Lo que venía bajando suelto al empezar y alcanzó a llegar.
    await borrarArchivos(await rutasDescargadas());
    borrarCarpeta('paquetes');
    // Antes de avisar que acabó: Descargas vuelve a pintar sus barras ya con la cuenta nueva.
    await reiniciarPaquete();
  } finally {
    ponerBorrado(null);
    soltarPendientes();
  }
}

async function borrarArchivos(rutas: readonly string[]): Promise<void> {
  if (rutas.length === 0) return;
  ponerBorrado({ borrados: 0, total: rutas.length });
  for (let i = 0; i < rutas.length; i += LOTE) {
    const lote = rutas.slice(i, i + LOTE);
    // Primero la cuenta: si la app se cierra a la mitad, ninguno que ya no está pasa por descargado.
    await olvidarMedios(lote);
    for (let j = 0; j < lote.length; j += TANDA) {
      lote.slice(j, j + TANDA).forEach(borrarArchivo);
      await respiro();
    }
    ponerBorrado({ borrados: i + lote.length, total: rutas.length });
  }
}

/** Un paquete a medio bajar. */
function borrarCarpeta(nombre: string): void {
  try {
    const carpeta = new Directory(MEDIA_DIR, nombre);
    if (carpeta.exists) carpeta.delete();
  } catch {
    // Se vuelve a intentar la próxima vez.
  }
}
