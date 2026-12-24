/**
 * How tall the image frame of a study card can be. The frame is the only thing that gives way: the phrase and the
 * options are what the person reads and taps, so when a card is long the image shrinks until the options fit
 * without scrolling. Below `ALTO_MINIMO_IMAGEN` it would stop being an image, and from there the options scroll.
 */
export const ALTO_MINIMO_IMAGEN = 72;

/** What the card measured on screen, in dp. `frase` is the phrase block without the image. */
export interface MedidasTarjeta {
  /** The whole card: from the instruction to the bottom of the options area. */
  tarjeta: number;
  instruccion: number;
  frase: number;
  /** The options at their full height, as if nothing scrolled. */
  opciones: number;
  /** Fixed gaps and paddings between those blocks. */
  huecos: number;
}

/** The frame height that leaves room for every option. Without measures yet (first draw) it is the base height. */
export function altoImagenQueCabe(base: number, medidas: MedidasTarjeta | null, minimo: number = ALTO_MINIMO_IMAGEN): number {
  if (!medidas) return base;
  const libre = medidas.tarjeta - medidas.instruccion - medidas.frase - medidas.opciones - medidas.huecos;
  return Math.floor(Math.max(Math.min(minimo, base), Math.min(base, libre)));
}
