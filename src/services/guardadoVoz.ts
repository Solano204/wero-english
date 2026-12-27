import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Where the voice conversation keeps its things on the phone: the Worker's voice session and the text of what was
 * said. They live in `voz/`, in the app's documents, because that folder is left out of the Android backup
 * (plugins/withRespaldo.js): a session must not travel to another phone, and what was said stays on this one.
 *
 * Until 24 dec 2026 both lived in AsyncStorage, which IS backed up: whatever is still there is moved here on first
 * read and removed from there.
 */
const carpeta = (): Directory => new Directory(Paths.document, 'voz');
const archivo = (nombre: string): File => new File(carpeta(), `${nombre}.json`);

/** `texto`: the value already as JSON, when whoever saves has a cheaper way to write it. */
export function guardarVoz(nombre: string, valor: unknown, texto: string = JSON.stringify(valor)): void {
  const c = carpeta();
  if (!c.exists) c.create({ intermediates: true });
  const f = archivo(nombre);
  if (!f.exists) f.create();
  f.write(texto);
}

/** What was kept under this name, or null. `llaveVieja`: where it used to live in AsyncStorage, if it ever did. */
export async function leerVoz(nombre: string, llaveVieja?: string): Promise<unknown> {
  const f = archivo(nombre);
  if (f.exists) return JSON.parse(await f.text());
  if (llaveVieja === undefined) return null;
  const viejo = await AsyncStorage.getItem(llaveVieja);
  if (viejo === null) return null;
  const valor: unknown = JSON.parse(viejo);
  guardarVoz(nombre, valor);
  await AsyncStorage.removeItem(llaveVieja);
  return valor;
}

export async function borrarVoz(nombre: string, llaveVieja?: string): Promise<void> {
  const f = archivo(nombre);
  if (f.exists) f.delete();
  if (llaveVieja !== undefined) await AsyncStorage.removeItem(llaveVieja);
}
