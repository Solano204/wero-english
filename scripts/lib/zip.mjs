/** Un zip sin comprimir, sin dependencias (la app lo lee con src/domain/paquetes.ts). Fecha fija: mismos archivos, mismo zip. */
import { crc32 } from 'node:zlib';

const FECHA = 0x5a21; // 1 ene 2025
const POR_CABECERAS = 76;

/** Lo que ocupa un archivo dentro del zip, con sus dos cabeceras. */
export const pesoEnZip = (nombre, tamano) => tamano + POR_CABECERAS + 2 * Buffer.byteLength(nombre);

/** `archivos`: [{ nombre, datos }]. */
export function armarZip(archivos) {
  const partes = [];
  const directorio = [];
  let inicio = 0;
  for (const { nombre, datos } of archivos) {
    const n = Buffer.from(nombre);
    const comun = Buffer.alloc(26);
    comun.writeUInt16LE(20, 0);
    comun.writeUInt16LE(FECHA, 8);
    comun.writeUInt32LE(crc32(datos), 10);
    comun.writeUInt32LE(datos.length, 14);
    comun.writeUInt32LE(datos.length, 18);
    comun.writeUInt16LE(n.length, 22);
    const firma = Buffer.from([0x50, 0x4b, 3, 4]);
    partes.push(firma, comun, n, datos);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    comun.copy(central, 6);
    central.writeUInt32LE(inicio, 42);
    directorio.push(central, n);
    inicio += 30 + n.length + datos.length;
  }
  const central = Buffer.concat(directorio);
  const final = Buffer.alloc(22);
  final.writeUInt32LE(0x06054b50, 0);
  final.writeUInt16LE(archivos.length, 8);
  final.writeUInt16LE(archivos.length, 10);
  final.writeUInt32LE(central.length, 12);
  final.writeUInt32LE(inicio, 16);
  return Buffer.concat([...partes, central, final]);
}
