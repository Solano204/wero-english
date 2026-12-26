import { esTablaInexistente, getDb } from '@/data/cliente';
import { tieneContenido, tipoDeNota } from '@/domain/notas';
import type { BorradorNota, Nota, TipoNota, TipoOrigen } from '@/types/notas';

/**
 * Mis notas (tabla `nota`, v19). Todo en el teléfono; entra al respaldo de Google porque vive en la base de la app.
 * Si la migración no corrió (falla visible en Diagnóstico), se lee como «sin notas» y no truena la pantalla.
 */

interface FilaNota {
  id: number;
  tipo: string;
  titulo: string;
  texto: string;
  etiquetas: string;
  fijada: number;
  creada_en: number;
  editada_en: number;
  origen: string | null;
  origen_id: string | null;
  origen_linea: number | null;
  origen_en: string;
  origen_es: string;
}

function leerEtiquetas(crudo: string): string[] {
  try {
    const v = JSON.parse(crudo) as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const aNota = (f: FilaNota): Nota => ({
  id: f.id,
  tipo: f.tipo as TipoNota,
  titulo: f.titulo,
  texto: f.texto,
  etiquetas: leerEtiquetas(f.etiquetas),
  fijada: f.fijada === 1,
  creada_en: f.creada_en,
  editada_en: f.editada_en,
  origen: f.origen
    ? {
        tipo: f.origen as TipoOrigen,
        id: f.origen_id,
        ...(f.origen_linea === null ? null : { linea: f.origen_linea }),
        en: f.origen_en,
        es: f.origen_es,
      }
    : null,
});

async function filas<T>(sql: string, params: (string | number)[]): Promise<T[]> {
  try {
    return await (await getDb()).getAllAsync<T>(sql, params);
  } catch (e) {
    if (esTablaInexistente(e)) return [];
    throw e;
  }
}

/** Las fijadas primero y, dentro de cada grupo, la que se tocó más tarde arriba. */
export async function listarNotas(usuarioId: number): Promise<Nota[]> {
  const f = await filas<FilaNota>('SELECT * FROM nota WHERE usuario_id = ? ORDER BY fijada DESC, editada_en DESC, id DESC;', [usuarioId]);
  return f.map(aNota);
}

export async function getNota(usuarioId: number, id: number): Promise<Nota | null> {
  const [f] = await filas<FilaNota>('SELECT * FROM nota WHERE usuario_id = ? AND id = ?;', [usuarioId, id]);
  return f ? aNota(f) : null;
}

const valores = (b: BorradorNota): (string | number | null)[] => [
  b.titulo.trim(),
  b.texto.trim(),
  JSON.stringify(b.etiquetas),
  b.origen?.tipo ?? null,
  b.origen?.id ?? null,
  b.origen?.linea ?? null,
  b.origen?.en ?? '',
  b.origen?.es ?? '',
];

/** Guarda una nota nueva y devuelve su id. Una vacía no se guarda: null. `tipo`: con el que nació, si se vinculó después. */
export async function crearNota(usuarioId: number, borrador: BorradorNota, ahora = Date.now(), tipo = tipoDeNota(borrador.origen)): Promise<number | null> {
  if (!tieneContenido(borrador)) return null;
  const db = await getDb();
  const r = await db.runAsync(
    `INSERT INTO nota (titulo, texto, etiquetas, origen, origen_id, origen_linea, origen_en, origen_es, usuario_id, tipo, creada_en, editada_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [...valores(borrador), usuarioId, tipo, ahora, ahora]
  );
  return r.lastInsertRowId;
}

/** Cambia lo escrito. El tipo, la fecha en que se creó y si está fijada no se tocan. Vacía no se guarda: false. */
export async function editarNota(usuarioId: number, id: number, borrador: BorradorNota, ahora = Date.now()): Promise<boolean> {
  if (!tieneContenido(borrador)) return false;
  const db = await getDb();
  const r = await db.runAsync(
    `UPDATE nota SET titulo = ?, texto = ?, etiquetas = ?, origen = ?, origen_id = ?, origen_linea = ?, origen_en = ?, origen_es = ?,
            editada_en = ?
      WHERE usuario_id = ? AND id = ?;`,
    [...valores(borrador), ahora, usuarioId, id]
  );
  return r.changes > 0;
}

/** Fijar no cuenta como editar: la fecha se queda. */
export async function fijarNota(usuarioId: number, id: number, fijada: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE nota SET fijada = ? WHERE usuario_id = ? AND id = ?;', [fijada ? 1 : 0, usuarioId, id]);
}

export async function borrarNota(usuarioId: number, id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM nota WHERE usuario_id = ? AND id = ?;', [usuarioId, id]);
}

/** Las notas de un tema, la más reciente arriba. */
export async function notasDeTema(usuarioId: number, temaId: string): Promise<Nota[]> {
  const f = await filas<FilaNota>(
    "SELECT * FROM nota WHERE usuario_id = ? AND origen = 'tema' AND origen_id = ? ORDER BY editada_en DESC, id DESC;",
    [usuarioId, temaId]
  );
  return f.map(aNota);
}

/** Los temas que ya tienen nota, para marcarlos en el índice. */
export async function temasConNota(usuarioId: number): Promise<ReadonlySet<string>> {
  const f = await filas<{ tema: string }>("SELECT DISTINCT origen_id AS tema FROM nota WHERE usuario_id = ? AND origen = 'tema';", [usuarioId]);
  return new Set(f.map((x) => x.tema));
}

/** Las líneas de un clip (desde 1) que ya tienen nota. */
export async function lineasConNota(usuarioId: number, clipId: string): Promise<ReadonlySet<number>> {
  const f = await filas<{ linea: number }>(
    "SELECT DISTINCT origen_linea AS linea FROM nota WHERE usuario_id = ? AND origen = 'clip' AND origen_id = ?;",
    [usuarioId, clipId]
  );
  return new Set(f.map((x) => x.linea));
}
