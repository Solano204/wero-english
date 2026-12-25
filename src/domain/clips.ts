import { normalizeAnswer } from '@/domain/texto';

/** Clips: fragmentos de video de YouTube con subtítulo bilingüe. Lógica pura de la lista y del avance de las líneas. */
export interface LineaClip {
  /** Segundo del video (no del clip) en que empieza. */
  t: number;
  en: string;
  es: string;
}

export interface Clip {
  id: string;
  /** Id del video en YouTube: varios clips apuntan al mismo. */
  video: string;
  titulo: string;
  /** Vacío si no se sabe de dónde es la escena. */
  pelicula: string;
  inicio: number;
  fin: number;
  animado: boolean;
  /** false: trae groserías en inglés y el Modo Limpio lo esconde. Lo pone scripts/build-clips.mjs. */
  limpio: boolean;
  lineas: LineaClip[];
}

export interface GrupoClips {
  titulo: string;
  data: Clip[];
}

export const GRUPO_SUELTAS = 'Más películas';
export const GRUPO_SIN_NOMBRE = 'Otras escenas';

export const clipsVisibles = (clips: readonly Clip[], modoLimpio: boolean): Clip[] =>
  clips.filter((c) => c.limpio || !modoLimpio);

/** Los que tienen lo buscado en el título, la película o alguna línea, en inglés o español. */
export function buscarClips(clips: readonly Clip[], texto: string): Clip[] {
  const q = normalizeAnswer(texto).trim();
  if (!q) return [...clips];
  return clips.filter((c) => [c.titulo, c.pelicula, ...c.lineas.flatMap((l) => [l.en, l.es])].some((t) => normalizeAnswer(t).includes(q)));
}

/** Por película o serie, de la que tiene más a la que tiene menos; las de un solo clip y las sin nombre van al final. */
export function agruparClips(clips: readonly Clip[]): GrupoClips[] {
  const porPelicula = new Map<string, Clip[]>();
  for (const c of clips) porPelicula.set(c.pelicula, [...(porPelicula.get(c.pelicula) ?? []), c]);

  const conNombre = [...porPelicula].filter(([pelicula]) => pelicula !== '');
  const grupos = conNombre
    .filter(([, data]) => data.length > 1)
    .map(([titulo, data]) => ({ titulo, data }))
    .sort((a, b) => b.data.length - a.data.length || a.titulo.localeCompare(b.titulo));
  const sueltas = conNombre
    .filter(([, data]) => data.length === 1)
    .flatMap(([, data]) => data)
    .sort((a, b) => a.pelicula.localeCompare(b.pelicula));

  return [
    ...grupos,
    { titulo: GRUPO_SUELTAS, data: sueltas },
    { titulo: GRUPO_SIN_NOMBRE, data: porPelicula.get('') ?? [] },
  ].filter((g) => g.data.length > 0);
}

/** La línea que va en el segundo `t` del video: la última que ya empezó, o -1 si todavía ninguna. */
export const indiceLinea = (lineas: readonly LineaClip[], t: number): number => lineas.findLastIndex((l) => l.t <= t);

/**
 * The line to highlight at second `t` of the video. The player is free to go anywhere in the video; outside the clip
 * there is no subtitle to show, so nothing is highlighted (-1) instead of leaving the last line lit.
 */
/** The video is at a second that does not belong to the clip: there are no subtitles to show for it. */
export const fueraDelClip = (clip: Pick<Clip, 'inicio' | 'fin'>, t: number): boolean => t < clip.inicio || t >= clip.fin;

export function lineaDelClip(clip: Pick<Clip, 'inicio' | 'fin' | 'lineas'>, t: number): number {
  return t < clip.inicio || t >= clip.fin ? -1 : indiceLinea(clip.lineas, t);
}

/** El segundo donde empieza el video para seguir en esa línea (desde 1). YouTube solo acepta segundos enteros. */
export function segundoDeLinea(clip: Pick<Clip, 'inicio' | 'lineas'>, linea?: number): number {
  const guardada = linea === undefined ? undefined : clip.lineas[linea - 1];
  return guardada ? Math.max(clip.inicio, Math.floor(guardada.t)) : clip.inicio;
}

export function duracionClip({ inicio, fin }: Pick<Clip, 'inicio' | 'fin'>): string {
  const total = Math.round(fin - inicio);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
