import { getDb } from '@/data/cliente';

const CLAVE_MARCA = 'invitado_rescatado';

async function tablasConUsuario(): Promise<string[]> {
  const db = await getDb();
  const tablas = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%';`
  );
  const conUsuario: string[] = [];
  for (const { name } of tablas) {
    if (name === 'usuario') continue;
    const columnas = await db.getAllAsync<{ name: string }>(`PRAGMA table_info("${name}");`);
    if (columnas.some((c) => c.name === 'usuario_id')) conUsuario.push(name);
  }
  return conUsuario;
}

/**
 * Rescate único de cuenta invitado heredada al entrar por primera vez con Google.
 *
 * Si nunca ha corrido (marca `invitado_rescatado` en `app_meta`) y existe
 * exactamente un usuario `invitado_*` sin Google (uno ya vinculado conserva ese
 * nombre y es de otra cuenta) distinto de `nuevoUsuarioId`, reasigna
 * sus filas en todas las tablas con `usuario_id` en una sola transacción y
 * borra el registro del invitado. Si hay cero o más de uno, no toca filas y
 * deja la marca para no repetir en logins futuros.
 */
export async function rescatarInvitadoSiAplica(nuevoUsuarioId: number): Promise<boolean> {
  const db = await getDb();

  const marca = await db.getFirstAsync<{ valor: string }>(
    'SELECT valor FROM app_meta WHERE clave = ?;',
    [CLAVE_MARCA]
  );
  if (marca) return false;

  const invitados = await db.getAllAsync<{ id: number }>(
    `SELECT id FROM usuario
      WHERE substr(username, 1, 9) = 'invitado_' AND google_sub IS NULL AND id != ?;`,
    [nuevoUsuarioId]
  );

  if (invitados.length !== 1) {
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (clave, valor) VALUES (?, '1');`,
      [CLAVE_MARCA]
    );
    return false;
  }

  const invitadoId = invitados[0]!.id;
  const tablas = await tablasConUsuario();

  await db.withTransactionAsync(async () => {
    const ya = await db.getFirstAsync<{ valor: string }>(
      'SELECT valor FROM app_meta WHERE clave = ?;',
      [CLAVE_MARCA]
    );
    if (ya) return;

    for (const tabla of tablas) {
      await db.runAsync(
        `UPDATE OR IGNORE "${tabla}" SET usuario_id = ? WHERE usuario_id = ?;`,
        [nuevoUsuarioId, invitadoId]
      );
      await db.runAsync(
        `DELETE FROM "${tabla}" WHERE usuario_id = ?;`,
        [invitadoId]
      );
    }

    await db.runAsync('DELETE FROM usuario WHERE id = ?;', [invitadoId]);
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (clave, valor) VALUES (?, '1');`,
      [CLAVE_MARCA]
    );
  });

  return true;
}
