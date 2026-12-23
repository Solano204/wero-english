import { Directory, File, Paths } from 'expo-file-system';

/**
 * Las grabaciones propias de «Di la palabra» y de Hablar. El reconocedor las deja en la caché (puede borrarse sola);
 * aquí se mueven a `grabaciones/<usuario>/`, en los documentos de la app. Nunca salen del teléfono, y «Borrar mis
 * datos» se las lleva con todo lo demás del usuario.
 */
const carpetaDe = (usuarioId: number): Directory => new Directory(Paths.document, 'grabaciones', String(usuarioId));

function moverA(carpeta: Directory, temporal: string | null, ahora: number): string | null {
  if (!temporal) return null;
  try {
    const origen = new File(temporal);
    if (!origen.exists) return null;
    if (!carpeta.exists) carpeta.create({ intermediates: true });
    const extension = origen.name.includes('.') ? origen.name.slice(origen.name.lastIndexOf('.')) : '.wav';
    const destino = new File(carpeta, `${ahora}${extension}`);
    origen.move(destino);
    return destino.uri;
  } catch {
    return null;
  }
}

/**
 * Una sola grabación por modo («Di la palabra», Hablar): guarda la nueva en `grabaciones/<usuario>/<modo>/` y luego borra
 * las anteriores. Si la nueva no se pudo guardar, la anterior se queda.
 */
export function reemplazarGrabacion(usuarioId: number, modo: string, temporal: string | null, ahora = Date.now()): string | null {
  const carpeta = new Directory(carpetaDe(usuarioId), modo);
  const uri = moverA(carpeta, temporal, ahora);
  if (!uri) return null;
  try {
    for (const vieja of carpeta.list()) if (vieja.uri !== uri) vieja.delete();
  } catch {
    // La que no se pudo borrar se va en el siguiente intento.
  }
  return uri;
}

export function borrarGrabaciones(usuarioId: number): void {
  try {
    const carpeta = carpetaDe(usuarioId);
    if (carpeta.exists) carpeta.delete();
  } catch {
    // Si no se pudo, la próxima vez que se borre se intenta otra vez.
  }
}
