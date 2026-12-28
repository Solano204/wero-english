import * as Crypto from 'expo-crypto';
import { MEDIOS_TIEMPO_MAXIMO_MS, MEDIOS_URL_BASE } from '@/config/medios';
import { anotarRevision, aplicarPaquete, getPaqueteComunidad, getUltimaRevision, mediosDelPaquete } from '@/data/repos/comunidad';
import { olvidarMedios } from '@/data/repos/medios';
import { vaciarDistractores } from '@/data/repos/distractores';
import { REVISAR_CADA_MS, RUTA_MANIFEST, leerManifest, leerPaquete, rutaPaquete } from '@/domain/comunidad';
import { escucharRed } from './conexion';
import { vigente } from './cuenta/consentimiento';
import { registrarFalla } from './fallas';
import * as media from './media';

/**
 * «Frases de la comunidad»: al abrir Wero con internet (a lo mucho cada 6 horas) pregunta si hay paquete nuevo. Primero
 * baja todo y al final cambia de versión en un solo paso: si algo falla o se corta, sigue la versión anterior completa y
 * la próxima vez continúa con lo que ya bajó. Respeta «Solo con wifi» y el sí a las descargas.
 */

/** Descargas a la vez: como la precarga, sin estorbar a lo que se ve en pantalla. */
const A_LA_VEZ = 3;

let enCurso: Promise<void> | null = null;
let nuevas = 0;
const oyentes = new Set<() => void>();

export function suscribirComunidad(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

/** Cuántas frases nuevas acaban de llegar y todavía no se avisan. */
export const nuevasPorAvisar = (): number => nuevas;

function avisar(n: number): void {
  nuevas = n;
  for (const oyente of oyentes) oyente();
}

export const avisoVisto = (): void => avisar(0);

/** Null si no existe (404). */
async function pedirTexto(ruta: string): Promise<string | null> {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), MEDIOS_TIEMPO_MAXIMO_MS);
  try {
    const res = await fetch(`${MEDIOS_URL_BASE}/${ruta}`, { signal: corte.signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`comunidad: ${ruta} contestó ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(reloj);
  }
}

/** True si al final todos los archivos están en el teléfono. Al primero que falla ya no pide más. */
async function bajarTodos(rutas: readonly string[]): Promise<boolean> {
  const pendientes = [...rutas];
  let completo = true;
  const trabajador = async () => {
    while (completo) {
      const ruta = pendientes.shift();
      if (ruta === undefined) return;
      if (!(await media.descargar(ruta))) completo = false;
    }
  };
  await Promise.all(Array.from({ length: A_LA_VEZ }, trabajador));
  return completo;
}

async function borrarArchivos(rutas: readonly string[]): Promise<void> {
  for (const ruta of rutas) {
    try {
      const archivo = media.fileFor(ruta);
      if (archivo.exists) archivo.delete();
      media.invalidateOne(ruta);
    } catch (e) {
      void registrarFalla(e, 'comunidad:borrar');
    }
  }
  await olvidarMedios(rutas);
}

async function revisar(): Promise<void> {
  const ahora = Date.now();
  const ultima = await getUltimaRevision();
  // Con el reloj del teléfono atrasado, una revisión «del futuro» no cuenta.
  if (ultima <= ahora && ahora - ultima < REVISAR_CADA_MS) return;
  if (!(await vigente('descargas'))) return;
  await escucharRed();
  if (!media.redPermite()) return;

  const crudo = await pedirTexto(RUTA_MANIFEST);
  // Todavía no se publica ningún paquete.
  if (crudo === null) return anotarRevision(ahora);
  const manifest = leerManifest(JSON.parse(crudo));
  if (!manifest) throw new Error('comunidad: manifest dañado');
  const actual = await getPaqueteComunidad();
  if (manifest.version > (actual?.version ?? 0)) {
    const texto = await pedirTexto(rutaPaquete(manifest.version));
    if (texto === null) throw new Error(`comunidad: falta el paquete v${manifest.version}`);
    const sha = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, texto);
    const paquete = sha === manifest.sha256 ? leerPaquete(JSON.parse(texto), manifest.version) : null;
    if (!paquete) throw new Error(`comunidad: paquete v${manifest.version} dañado`);
    if (!(await bajarTodos(mediosDelPaquete(paquete)))) return;
    const cambio = await aplicarPaquete(paquete, texto);
    vaciarDistractores();
    await borrarArchivos(cambio.sobran);
    if (cambio.nuevas > 0) avisar(cambio.nuevas);
  }
  // Solo se anota lo que terminó: una descarga cortada se retoma al volver a abrir, sin esperar 6 horas.
  await anotarRevision(ahora);
}

/** Busca frases nuevas de la comunidad. Nunca lanza ni corre dos veces a la vez. */
export function revisarComunidad(): Promise<void> {
  enCurso ??= revisar()
    .catch((e: unknown) => registrarFalla(e, 'comunidad:revisar'))
    .then(() => undefined)
    .finally(() => {
      enCurso = null;
    });
  return enCurso;
}
