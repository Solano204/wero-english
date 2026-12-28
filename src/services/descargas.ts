import { Directory, File } from 'expo-file-system';
import { mediosDeFrase } from '@/config/medios';
import { loadContent } from '@/data/contenido';
import { getMediosPorPack, getPackEntries } from '@/data/repos/frases';
import { rutasDescargadas } from '@/data/repos/medios';
import { estaDescargado, marcarDescargado, marcarNoDescargado } from '@/data/repos/packs';
import { avanceBorrado } from './estadoBorrado';
import * as media from './media';

/**
 * Descarga de los medios de un pack: las rutas salen del catálogo y cada archivo baja por `media.descargar`, el mismo
 * camino que usa toda la app (APK → disco → R2, con sus reintentos, «Solo con wifi» y consentimiento). Lo que ya está
 * en el teléfono no se vuelve a pedir, así que volver a llamar después de un corte reanuda.
 */

export interface DownloadProgress {
  packId: string;
  done: number;
  total: number;
}

export type DownloadState =
  | { kind: 'done'; bytes: number }
  | { kind: 'error'; message: string };

const running = new Set<string>();

async function rutasDePack(packId: string): Promise<string[]> {
  const frases = await getPackEntries(packId, { modoLimpio: false, niveles: [1, 2, 3] });
  return [...new Set(frases.flatMap(mediosDeFrase))];
}

/**
 * Los packs que hoy se pueden usar sin internet: todos sus archivos vienen en el APK o ya se bajaron. Sale de los
 * archivos, no de `pack_estado`: «Borrar lo descargado» en Ajustes los quita y aquí se nota.
 */
export async function packsEnTelefono(): Promise<Set<string>> {
  const [porPack, bajadas] = await Promise.all([getMediosPorPack(), rutasDescargadas()]);
  const enDisco = new Set(bajadas);
  const completos = [...porPack].filter(([, rutas]) => rutas.every((r) => media.isBundled(r) || enDisco.has(r)));
  return new Set(completos.map(([id]) => id));
}

export async function isDownloaded(
  usuarioId: number,
  packId: string
): Promise<boolean> {
  return estaDescargado(usuarioId, packId);
}

export async function downloadPack(
  usuarioId: number,
  packId: string,
  onProgress: (p: DownloadProgress) => void,
  shouldContinue: () => boolean
): Promise<DownloadState> {
  if (running.has(packId)) {
    return { kind: 'error', message: 'Ya se está descargando.' };
  }

  running.add(packId);
  try {
    const rutas = await rutasDePack(packId);
    let bytes = 0;
    // ponytail: de uno en uno; si un pack tarda de más, bajar varios a la vez con concurrenciaPermitida().
    for (const [i, ruta] of rutas.entries()) {
      if (!shouldContinue() || avanceBorrado()) return { kind: 'error', message: 'Descarga cancelada.' };
      if (!(await media.descargar(ruta))) {
        return {
          kind: 'error',
          message: 'No se pudo bajar todo el pack. Revisa tu conexión y «Solo con wifi» en Ajustes, y vuelve a intentar.',
        };
      }
      const archivo = media.fileFor(ruta);
      if (archivo.exists) bytes += archivo.size ?? 0;
      onProgress({ packId, done: i + 1, total: rutas.length });
    }
    await marcarDescargado(usuarioId, packId, bytes, loadContent().packs.version);
    return { kind: 'done', bytes };
  } catch {
    return { kind: 'error', message: 'No se pudo descargar el pack. Revisa tu conexión y vuelve a intentar.' };
  } finally {
    running.delete(packId);
  }
}

export async function deletePackMedia(
  usuarioId: number,
  packId: string
): Promise<void> {
  try {
    const dir = new Directory(media.MEDIA_DIR, packId);
    if (dir.exists) dir.delete();
  } catch {
    // Si no existe, no hay nada que borrar.
  }
  media.invalidate();

  await marcarNoDescargado(usuarioId, packId);
}

/** Cuánto ocupan los medios en el teléfono, en bytes. */
export function mediaSize(): number {
  try {
    if (!media.MEDIA_DIR.exists) return 0;
    return sizeOf(media.MEDIA_DIR);
  } catch {
    return 0;
  }
}

function sizeOf(dir: Directory): number {
  let total = 0;
  for (const item of dir.list()) {
    if (item instanceof File) total += item.size ?? 0;
    else total += sizeOf(item);
  }
  return total;
}
