/**
 * El historial de Hablar como SQL puro, sin nada de Expo, para que la misma consulta que corre en el teléfono se
 * pruebe en Node contra SQLite (scripts/check-hablar.mjs). Lo ejecuta repos/hablar.ts.
 */

/** Cuántos intentos se guardan por usuario: al pasar de aquí se borran los más viejos. */
export const MAX_INTENTOS_HABLAR = 200;

export const SQL_INSERTAR_INTENTO =
  'INSERT INTO intento_hablar (usuario_id, frase, oido, acerto, fecha, grabacion) VALUES (?, ?, ?, ?, ?, ?);';

/** En disco solo queda la última grabación (reemplazarGrabacion): las filas viejas sueltan la suya. */
export const SQL_SOLTAR_GRABACIONES =
  'UPDATE intento_hablar SET grabacion = NULL WHERE usuario_id = ? AND grabacion IS NOT NULL;';

/** Deja solo los últimos MAX_INTENTOS_HABLAR del usuario (por id, que crece con cada intento). */
export const SQL_RECORTAR_INTENTOS = `DELETE FROM intento_hablar
  WHERE usuario_id = ?
    AND id NOT IN (SELECT id FROM intento_hablar WHERE usuario_id = ? ORDER BY id DESC LIMIT ${MAX_INTENTOS_HABLAR});`;

/** Del más viejo al más nuevo: así se lee un chat. */
export const SQL_LISTAR_INTENTOS =
  'SELECT id, frase, oido, acerto, fecha FROM intento_hablar WHERE usuario_id = ? ORDER BY id ASC;';

export interface IntentoHablar {
  id: number;
  frase: string;
  oido: string | null;
  acerto: boolean;
  fecha: number;
}

export interface FilaIntento {
  id: number;
  frase: string;
  oido: string | null;
  acerto: number;
  fecha: number;
}

export const intentoDeFila = (f: FilaIntento): IntentoHablar => ({ ...f, acerto: f.acerto === 1 });

export const paramsInsertarIntento = (
  usuarioId: number,
  i: { frase: string; oido: string | null; acerto: boolean; fecha: number; grabacion?: string | null }
): (string | number | null)[] => [usuarioId, i.frase, i.oido, i.acerto ? 1 : 0, i.fecha, i.grabacion ?? null];

export const paramsRecortar = (usuarioId: number): number[] => [usuarioId, usuarioId];
