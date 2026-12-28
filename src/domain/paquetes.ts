/**
 * Los paquetes de «Descargar todo»: zips por sección, sin comprimir (los mp3 y webp ya vienen comprimidos), así que un
 * archivo se saca leyendo su pedazo. Los arma scripts/paquetes.mjs. Aquí va lo puro: el manifest, el índice del zip y
 * qué paquetes convienen.
 */

export interface PaqueteZip {
  /** En el bucket: `paquetes/frases-1-3fa9c0d1.zip`. El nombre lleva su huella: otro contenido, otro nombre. */
  ruta: string;
  bytes: number;
  md5: string;
  /** Lo que trae, con la ruta del bucket. */
  archivos: string[];
}

const RUTA_PAQUETE = /^paquetes\/[a-z0-9-]+\.zip$/;

type Objeto = Record<string, unknown>;
const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v);
const esTamano = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0;

function leerPaquete(v: unknown): PaqueteZip | null {
  if (!esObjeto(v) || !esObjeto(v.carpetas)) return null;
  const { ruta, bytes, md5, carpetas } = v;
  if (typeof ruta !== 'string' || !RUTA_PAQUETE.test(ruta) || !esTamano(bytes)) return null;
  if (typeof md5 !== 'string' || !/^[0-9a-f]{32}$/.test(md5)) return null;
  const archivos: string[] = [];
  for (const [carpeta, nombres] of Object.entries(carpetas)) {
    if (!Array.isArray(nombres)) return null;
    for (const n of nombres) {
      if (typeof n !== 'string') return null;
      archivos.push(`${carpeta}/${n}`);
    }
  }
  return { ruta, bytes, md5, archivos };
}

/** Los paquetes publicados, o null si el manifest no se entiende. */
export function leerManifestPaquetes(v: unknown): PaqueteZip[] | null {
  if (!esObjeto(v) || !Array.isArray(v.paquetes)) return null;
  const paquetes = v.paquetes.map(leerPaquete);
  return paquetes.includes(null) ? null : (paquetes as PaqueteZip[]);
}

export interface PlanPaquete {
  paquete: PaqueteZip;
  /** Los que faltan en el teléfono y este paquete trae. */
  faltan: string[];
}

/** Los paquetes que vale la pena bajar: con menos de `minimo` archivos por traer, salen más baratos sueltos. */
export function elegirPaquetes(paquetes: readonly PaqueteZip[], pendientes: ReadonlySet<string>, minimo: number): PlanPaquete[] {
  return paquetes
    .map((paquete) => ({ paquete, faltan: paquete.archivos.filter((a) => pendientes.has(a)) }))
    .filter((p) => p.faltan.length >= minimo);
}

/* ── El zip por dentro (APPNOTE.TXT): registro final, directorio central y la cabecera de cada archivo ── */

export const TAMANO_FINAL = 22;
const FIRMA_FINAL = 0x06054b50;
const FIRMA_DIRECTORIO = 0x02014b50;
const FIRMA_ARCHIVO = 0x04034b50;
const TAMANO_DIRECTORIO = 46;
const TAMANO_CABECERA = 30;

export interface EntradaZip {
  nombre: string;
  /** Dónde empieza su cabecera y cuánto leer desde ahí para traerla junto con el contenido. */
  inicio: number;
  largo: number;
  tamano: number;
}

const vista = (b: Uint8Array): DataView => new DataView(b.buffer, b.byteOffset, b.byteLength);
const danado = (): never => {
  throw new Error('paquete: el zip no se entiende');
};

/** Dónde está el directorio central, según los últimos 22 bytes. */
export function leerFinal(final: Uint8Array): { inicio: number; largo: number; archivos: number } {
  const v = vista(final);
  if (final.length !== TAMANO_FINAL || v.getUint32(0, true) !== FIRMA_FINAL) return danado();
  return { inicio: v.getUint32(16, true), largo: v.getUint32(12, true), archivos: v.getUint16(10, true) };
}

export function leerDirectorio(directorio: Uint8Array, archivos: number): EntradaZip[] {
  const v = vista(directorio);
  const entradas: EntradaZip[] = [];
  let p = 0;
  for (let i = 0; i < archivos; i++) {
    // Solo sin comprimir: así los escribe scripts/paquetes.mjs.
    if (p + TAMANO_DIRECTORIO > directorio.length || v.getUint32(p, true) !== FIRMA_DIRECTORIO || v.getUint16(p + 10, true) !== 0) danado();
    const tamano = v.getUint32(p + 24, true);
    const largoNombre = v.getUint16(p + 28, true);
    const nombre = String.fromCharCode(...directorio.subarray(p + TAMANO_DIRECTORIO, p + TAMANO_DIRECTORIO + largoNombre));
    entradas.push({ nombre, inicio: v.getUint32(p + 42, true), largo: TAMANO_CABECERA + largoNombre + tamano, tamano });
    p += TAMANO_DIRECTORIO + largoNombre + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return entradas;
}

/** El contenido de un archivo, dado el pedazo `inicio`…`inicio + largo` del zip. */
export function contenidoDe(pedazo: Uint8Array, entrada: EntradaZip): Uint8Array {
  if (pedazo.length !== entrada.largo || vista(pedazo).getUint32(0, true) !== FIRMA_ARCHIVO || vista(pedazo).getUint16(28, true) !== 0) danado();
  return pedazo.subarray(entrada.largo - entrada.tamano);
}
