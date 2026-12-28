import { Directory, File, FileMode } from 'expo-file-system';
import { MEDIOS_URL_BASE, PAQUETE_PEDAZO, PAQUETE_TIEMPO_MAXIMO_MS, RUTA_PAQUETES } from '@/config/medios';
import { TAMANO_FINAL, contenidoDe, leerDirectorio, leerFinal, leerManifestPaquetes, type PaqueteZip } from '@/domain/paquetes';
import { conReintentos, type Fin } from './bajarMedio';
import { MEDIA_DIR } from './media';

/**
 * Los zips de «Descargar todo»: se bajan por pedazos (Range) a un archivo que crece, así que un corte sigue donde iba;
 * completos, se comprueban contra su md5 antes de sacar nada, y al final el zip se borra.
 */

/** Dentro de la carpeta de medios: cuenta en «cuánto ocupa» y se va con ella. */
const CARPETA = new Directory(MEDIA_DIR, 'paquetes');
/** Cada cuántos archivos sacados se suelta el hilo, para que la app siga respondiendo. */
const TANDA = 20;

const respiro = () => new Promise<void>((r) => setTimeout(r, 0));
const zipDe = (p: PaqueteZip): File => new File(CARPETA, p.ruta.slice(p.ruta.lastIndexOf('/') + 1));

/** Los paquetes publicados. `no_existe` si todavía no hay ninguno. */
export async function pedirPaquetes(): Promise<PaqueteZip[] | Exclude<Fin, 'ok'>> {
  let paquetes: PaqueteZip[] | null = null;
  const fin = await conReintentos(`${MEDIOS_URL_BASE}/${RUTA_PAQUETES}`, async (res) => {
    paquetes = leerManifestPaquetes(JSON.parse(await res.text()));
  });
  return fin === 'ok' ? paquetes ?? 'red' : fin;
}

export type FinPaquete = Exclude<Fin, 'ok'> | 'ok' | 'detenido' | 'danado';

/** Baja lo que falte del zip y lo comprueba. `seguir` se pregunta antes de cada pedazo. */
export async function bajarPaquete(p: PaqueteZip, seguir: () => boolean, alAvanzar: (bytes: number) => void): Promise<FinPaquete> {
  if (!CARPETA.exists) CARPETA.create({ intermediates: true });
  const zip = zipDe(p);
  if (zip.exists && zip.size > p.bytes) zip.delete();
  if (!zip.exists) zip.create();
  alAvanzar(zip.size);
  while (zip.size < p.bytes) {
    if (!seguir()) return 'detenido';
    const desde = zip.size;
    const hasta = Math.min(desde + PAQUETE_PEDAZO, p.bytes) - 1;
    const fin = await conReintentos(
      `${MEDIOS_URL_BASE}/${p.ruta}`,
      async (res) => {
        const bytes = new Uint8Array(await res.arrayBuffer());
        // Un 200 traería el zip desde el principio: pegarlo a la mitad lo dañaría.
        if (res.status !== 206 || bytes.length !== hasta - desde + 1) throw new Error('paquete: pedazo equivocado');
        const salida = zip.open(FileMode.Append);
        try {
          salida.writeBytes(bytes);
        } finally {
          salida.close();
        }
      },
      { cabeceras: { Range: `bytes=${desde}-${hasta}` }, tiempoMs: PAQUETE_TIEMPO_MAXIMO_MS }
    );
    if (fin !== 'ok') return fin;
    alAvanzar(zip.size);
  }
  if (zip.md5 === p.md5) return 'ok';
  zip.delete();
  return 'danado';
}

/**
 * Saca del zip los archivos de `destinos` (ruta en el bucket → dónde va). Uno que ya está no se pisa. Cada uno se escribe
 * a un `.parte` y se mueve: si la app se cierra a la mitad, ninguno queda cortado. True si acabó; entonces borra el zip.
 */
export async function sacarPaquete(
  p: PaqueteZip,
  destinos: ReadonlyMap<string, File>,
  seguir: () => boolean,
  alSacar: (rutas: string[]) => Promise<void>
): Promise<boolean> {
  const zip = zipDe(p);
  const entrada = zip.open(FileMode.ReadOnly);
  const leer = (inicio: number, largo: number): Uint8Array => {
    entrada.offset = inicio;
    return entrada.readBytes(largo);
  };
  try {
    const final = leerFinal(leer(p.bytes - TAMANO_FINAL, TAMANO_FINAL));
    const quiero = leerDirectorio(leer(final.inicio, final.largo), final.archivos).filter((e) => destinos.has(e.nombre));
    for (let i = 0; i < quiero.length; i += TANDA) {
      if (!seguir()) return false;
      const tanda = quiero.slice(i, i + TANDA);
      for (const e of tanda) escribir(destinos.get(e.nombre) as File, contenidoDe(leer(e.inicio, e.largo), e));
      await alSacar(tanda.map((e) => e.nombre));
      await respiro();
    }
  } finally {
    entrada.close();
  }
  zip.delete();
  return true;
}

function escribir(destino: File, bytes: Uint8Array): void {
  if (destino.exists) return;
  const carpeta = destino.parentDirectory;
  if (!carpeta.exists) carpeta.create({ intermediates: true });
  const parte = new File(`${destino.uri}.parte`);
  if (parte.exists) parte.delete();
  parte.create();
  parte.write(bytes);
  parte.moveSync(destino);
}
