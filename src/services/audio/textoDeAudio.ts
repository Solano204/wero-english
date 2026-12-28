import { loadContent } from '@/data/contenido';
import { getEscenario } from '@/data/escenarios';
import { textoDePalabra, textosDeFrase } from '@/data/repos/frases';
import { idiomaDeAudio, type IdiomaVoz } from './vozTelefono';

/**
 * Qué dice cada audio. La voz del teléfono lo usa cuando el archivo no está: entra la ruta y sale el mismo texto que se
 * grabó. Sale del contenido que ya trae la app (JSON y base), nunca de una lista aparte. `check:sin-internet` compara
 * el resultado con assets/medios.json, archivo por archivo.
 */

/** El campo de texto que acompaña a cada campo de audio, en orden de preferencia. */
const TEXTO_DE: Readonly<Record<string, readonly string[]>> = {
  audio: ['voz', 'texto_audio', 'en', 'lo_correcto', 'palabra', 'frase_real', 'ejemplo', 'texto', 'forma'],
  audio_lento: ['frase_real'],
  audio_es: ['es', 'frase_es'],
  audio_frase: ['frase'],
  audio_frase_lento: ['frase'],
  audio_significado: ['significado'],
  audio_ejemplo: ['ejemplo'],
  audio_ejemplo_lento: ['ejemplo'],
  audio_traduccion: ['traduccion'],
  audio_bien: ['bien'],
  audio_pregunta: ['pregunta'],
  audio_si: ['si'],
  audio_no: ['no'],
  audio_a: ['a'],
  audio_b: ['b'],
  audio_contraste_archivo: ['audio_contraste'],
  respuesta_audio: ['respuesta_texto_audio', 'respuesta_texto'],
};

/** Quita lo que se escribe pero no se dice: `**negritas**`, notas entre paréntesis, el IPA del final y las diagonales entre variantes. */
export function limpiarParaVoz(texto: string): string {
  return texto
    .replace(/\*\*/g, '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s+\/[^/]+\/\s*$/, '')
    .replace(/\s*\/\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

type Indice = Map<string, string>;

function indexar(nodo: unknown, indice: Indice): void {
  if (!nodo || typeof nodo !== 'object') return;
  if (Array.isArray(nodo)) {
    for (const hijo of nodo) indexar(hijo, indice);
    return;
  }
  const fila = nodo as Record<string, unknown>;
  for (const [clave, valor] of Object.entries(fila)) {
    if (typeof valor !== 'string') {
      indexar(valor, indice);
      continue;
    }
    if (!valor.endsWith('.mp3')) continue;
    const campo = TEXTO_DE[clave]?.find((c) => typeof fila[c] === 'string');
    if (campo) indice.set(valor, fila[campo] as string);
  }
}

/** De qué contenido sale cada carpeta. Cada una se recorre una sola vez, la primera vez que hace falta. */
const FUENTES: readonly [RegExp, () => unknown][] = [
  [/^aud\/gram\//, () => [loadContent().gramatica.temas, loadContent().gramatica.dificiles]],
  [/^aud\/phrasal\//, () => loadContent().phrasal.verbos],
  [/^aud\/caza\//, () => loadContent().contracciones.cazala],
  [/^aud\/err\//, () => loadContent().errores.errores],
  [/^aud\/(fon|reg)\//, () => [loadContent().fonemas.fonemas, loadContent().fonemas.reglas]],
];
const indices = new Map<string, Indice>();

function indiceDe(clave: string, fuente: () => unknown): Indice {
  const hecho = indices.get(clave);
  if (hecho) return hecho;
  const indice: Indice = new Map();
  indexar(fuente(), indice);
  indices.set(clave, indice);
  return indice;
}

/** El texto de un audio, listo para leerse en voz alta, o null si no se conoce. */
export async function textoDeAudio(ruta: string): Promise<string | null> {
  if (!idiomaDeAudio(ruta)) return null;
  const crudo = await buscar(ruta);
  return crudo ? limpiarParaVoz(crudo) || null : null;
}

async function buscar(ruta: string): Promise<string | null> {
  // `_b`: el audio que reemplazó al original cuando se corrigió la frase (docs/MEDIOS.md: un archivo nunca cambia de contenido).
  const frase = /^aud\/(?:com\/)?(\d+)(?:_b|_v\d+)?_(en|es)(?:_lento)?\.mp3$/.exec(ruta);
  if (frase) return (await textosDeFrase(Number(frase[1])))?.[frase[2] as IdiomaVoz] ?? null;
  if (ruta.startsWith('aud/rules/')) return textoDePalabra(ruta);
  const escena = /^aud\/esc\/esc(\d+)_/.exec(ruta);
  if (escena) return indiceDe(`esc_${escena[1]}`, () => getEscenario(`esc_${escena[1]}`)).get(ruta) ?? null;
  const fuente = FUENTES.find(([carpeta]) => carpeta.test(ruta));
  return fuente ? (indiceDe(fuente[0].source, fuente[1]).get(ruta) ?? null) : null;
}

/** Suelta los índices (con poca memoria): se vuelven a armar solos. */
export function olvidarTextos(): void {
  indices.clear();
}
