import { esTablaInexistente, getDb } from '@/data/cliente';

/**
 * Las notas propias de cada tema de gramática: una por (usuario, tema). Una nota vacía no se guarda: se borra.
 * Si la migración v12 no corrió (falla visible en Diagnóstico), se lee como "sin notas" y no truena la pantalla.
 */

export async function leerNota(usuarioId: number, temaId: string): Promise<string> {
  try {
    const db = await getDb();
    const fila = await db.getFirstAsync<{ texto: string }>(
      'SELECT texto FROM nota_tema WHERE usuario_id = ? AND tema_id = ?;',
      [usuarioId, temaId]
    );
    return fila?.texto ?? '';
  } catch (e) {
    if (esTablaInexistente(e)) return '';
    throw e;
  }
}

export async function guardarNota(usuarioId: number, temaId: string, texto: string, ahora = Date.now()): Promise<void> {
  const db = await getDb();
  if (texto.trim() === '') {
    await db.runAsync('DELETE FROM nota_tema WHERE usuario_id = ? AND tema_id = ?;', [usuarioId, temaId]);
    return;
  }
  await db.runAsync(
    `INSERT INTO nota_tema (usuario_id, tema_id, texto, editada_en) VALUES (?, ?, ?, ?)
       ON CONFLICT (usuario_id, tema_id) DO UPDATE SET texto = excluded.texto, editada_en = excluded.editada_en;`,
    [usuarioId, temaId, texto, ahora]
  );
}

/** Los temas que ya tienen nota, para marcarlos en el índice. */
export async function temasConNota(usuarioId: number): Promise<Set<string>> {
  try {
    const db = await getDb();
    const filas = await db.getAllAsync<{ tema_id: string }>('SELECT tema_id FROM nota_tema WHERE usuario_id = ?;', [usuarioId]);
    return new Set(filas.map((f) => f.tema_id));
  } catch (e) {
    if (esTablaInexistente(e)) return new Set();
    throw e;
  }
}
