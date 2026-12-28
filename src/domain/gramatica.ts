/**
 * Lo puro de Gramática: partir la fórmula de un tema en renglones y fichas, y saber cuántos niveles hay. Se prueba con
 * `npm run check:gramatica` sobre los 80 temas reales.
 *
 * Las fórmulas del catálogo separan alternativas con «·» («he / she / it + verbo **-s** · I / you + verbo») y las
 * partes de cada una con «+». Lo que cambia respecto a la otra regla viene marcado en los datos con `**` (la «-s», el
 * «-ing»): de ahí sale el resaltado, no se adivina.
 */

import type { GramaticaTema } from '@/types';

/** Un trozo de texto, con o sin la marca `**` de los datos. */
export interface Segmento {
  texto: string;
  fuerte: boolean;
}

/** Una parte de la fórmula, entre dos «+». */
export type Ficha = Segmento[];

export type FormulaPartida =
  /** Sin «·» ni «+»: se muestra como texto, tal cual. */
  | { tipo: 'texto'; segmentos: Segmento[] }
  /** Un renglón por cada alternativa (separadas por «·») y una ficha por cada parte (separadas por «+»). */
  | { tipo: 'fichas'; renglones: Ficha[][] };

/** El texto en trozos normales y trozos `**fuertes**`. */
export function segmentos(texto: string): Segmento[] {
  return texto
    .split(/\*\*(.+?)\*\*/g)
    .map((p, i) => ({ texto: p, fuerte: i % 2 === 1 }))
    .filter((s) => s.texto !== '');
}

/** Parte por `separador` solo donde no hay negritas (un «+» dentro de `**…**` no separa nada). */
function partirFuera(texto: string, separador: string): string[] {
  const partes: string[] = [];
  let actual = '';
  let fuerte = false;
  for (let i = 0; i < texto.length; i++) {
    if (texto.startsWith('**', i)) {
      fuerte = !fuerte;
      actual += '**';
      i++;
    } else if (!fuerte && texto[i] === separador) {
      partes.push(actual);
      actual = '';
    } else {
      actual += texto[i];
    }
  }
  partes.push(actual);
  return partes.map((p) => p.trim()).filter((p) => p !== '');
}

/** La fórmula de un tema lista para dibujarse: fichas, o texto si no trae «·» ni «+». */
export function partirFormula(formula: string): FormulaPartida {
  if (!formula.includes('·') && !formula.includes('+')) {
    return { tipo: 'texto', segmentos: segmentos(formula) };
  }
  return {
    tipo: 'fichas',
    renglones: partirFuera(formula, '·').map((renglon) => partirFuera(renglon, '+').map(segmentos)),
  };
}

/* ---------- v3 ---------- */

/** Un tema es v3 si trae `formas`; si no, es v2 y se dibuja como siempre. */
export const esTemaV3 = (tema: { formas?: unknown }): boolean => tema.formas != null;

/** Una lista que existe y trae algo: cada sección v3 se muestra solo así. */
export const conDatos = <T>(lista: readonly T[] | null | undefined): lista is readonly T[] =>
  Array.isArray(lista) && lista.length > 0;

/** La marca del hueco en los ejercicios. */
export const MARCA_HUECO = '______';

/** El enunciado de un ejercicio partido en texto y huecos: `textos` siempre tiene un elemento más que huecos. */
export function partirHueco(hueco: string): { textos: string[]; huecos: number } {
  const textos = hueco.split(MARCA_HUECO);
  return { textos, huecos: textos.length - 1 };
}

/** Las respuestas esperadas, una por hueco («do / live» son dos). */
export const respuestasEsperadas = (respuesta: string): string[] => respuesta.split(' / ').map((r) => r.trim());

/** Sin mayúsculas, sin espacios de más y con el apóstrofo recto (los teclados del teléfono ponen el curvo). */
export const normalizarRespuesta = (texto: string): string =>
  texto.replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Cada hueco se califica aparte. Si los datos traen distinto número de huecos que de respuestas, se califica como un
 * solo hueco contra la respuesta completa: nunca se marca bien algo que no se pudo comparar.
 */
export function calificarEjercicio(respuesta: string, escritas: readonly string[]): boolean[] {
  const esperadas = respuestasEsperadas(respuesta);
  if (esperadas.length !== escritas.length) {
    return [normalizarRespuesta(escritas.join(' / ')) === normalizarRespuesta(respuesta)];
  }
  return esperadas.map((e, i) => normalizarRespuesta(escritas[i] ?? '') === normalizarRespuesta(e));
}

/** El nivel más alto que trae algún tema: cuántas barras tiene el medidor. */
export function nivelMaximo(temas: readonly { nivel: number }[]): number {
  return temas.reduce((m, t) => Math.max(m, t.nivel), 1);
}

/* ---------- ayuda con el inglés ---------- */

const soloPalabras = (t: string): string => t.toLowerCase().replace(/\*\*/g, '').replace(/’/g, "'").replace(/[^\p{L}\d']+/gu, ' ').trim();

/**
 * Qué frases en inglés cita un texto, con su significado y en el orden en que salen. Gana la más larga («Neither do I»
 * antes que «do I»), y la que ya viene aclarada entre paréntesis se salta.
 */
export function glosasDe<T extends { en: string }>(texto: string, glosas: readonly T[]): T[] {
  // El paréntesis se guarda como marca: después de quitar los signos ya no se vería.
  let resto = ` ${soloPalabras(texto.replace(/[?!.]*\*{0,2}\s*\((?=\p{Ll}{2})/gu, ' 0aclarada0 '))} `;
  const halladas: { lugar: number; glosa: T }[] = [];
  for (const glosa of [...glosas].sort((a, b) => b.en.length - a.en.length)) {
    const frase = ` ${soloPalabras(glosa.en)} `;
    const lugar = resto.indexOf(frase);
    if (lugar < 0) continue;
    if (!resto.startsWith('0aclarada0', lugar + frase.length)) halladas.push({ lugar, glosa });
    // Se tapa con el mismo largo: los lugares de las demás no se mueven.
    resto = resto.split(frase).join(` ${'#'.repeat(frase.length - 2)} `);
  }
  return halladas.sort((a, b) => a.lugar - b.lugar).map((h) => h.glosa);
}

/** Los renglones con audio de un tema, en el orden en que se leen en la pantalla: [audio, lo que está escrito]. */
export function renglonesDeTema(tema: GramaticaTema): [string, string][] {
  const formas = (['afirmativa', 'negativa', 'interrogativa'] as const).flatMap((k) => {
    const f = tema.formas?.[k];
    return f ? [...(f.tabla ?? []).map((r) => [r.audio, r.forma]), ...(f.ejemplos ?? []).map((e) => [e.audio, e.en])] : [];
  });
  return [
    ...(tema.usos ?? []).map((u) => [u.audio, u.ejemplo]),
    ...formas,
    ...(tema.cortas ?? []).flatMap((c) => [[c.audio_pregunta, c.pregunta], [c.audio_si, c.si], [c.audio_no, c.no]]),
    ...(tema.formacion ?? []).map((f) => [f.audio, f.ejemplo]),
    ...tema.ejemplos.map((e) => [e.audio, e.en]),
    ...(tema.errores ?? []).map((e) => [e.audio_bien, e.bien]),
  ].filter((r): r is [string, string] => Boolean(r[0]));
}

/** En qué renglón (por su audio) sale por primera vez cada palabra difícil del tema: solo ahí se enseña cómo suena. */
export function primerasDificiles<T extends { palabra: string }>(tema: GramaticaTema, dificiles: readonly T[]): Map<string, T[]> {
  const porRenglon = new Map<string, T[]>();
  const renglones = renglonesDeTema(tema).map(([audio, texto]) => [audio, ` ${soloPalabras(texto)} `] as const);
  for (const d of dificiles) {
    const primero = renglones.find(([, texto]) => texto.includes(` ${soloPalabras(d.palabra)} `));
    if (primero) porRenglon.set(primero[0], [...(porRenglon.get(primero[0]) ?? []), d]);
  }
  return porRenglon;
}
