import type { AvanceEscenario } from '@/types/aventura';

/** El clip que se quedó a medias más reciente y cuántos hay así. Los terminados y los que ya no se ven no cuentan. */
export function clipsAMedias<A extends { linea: number; visto: boolean; vistoEn: number }>(
  avance: ReadonlyMap<string, A>,
  visibles: ReadonlySet<string>
): { id: string; avance: A }[] {
  return [...avance]
    .filter(([id, a]) => !a.visto && visibles.has(id))
    .map(([id, a]) => ({ id, avance: a }))
    .sort((x, y) => y.avance.vistoEn - x.avance.vistoEn);
}

/** La historia de Aventura que va en curso, la última que se tocó. */
export function aventuraEnCurso(avances: Iterable<AvanceEscenario>): AvanceEscenario | null {
  return [...avances].filter((a) => a.estado === 'en_curso').sort((x, y) => (y.actualizadoEn ?? 0) - (x.actualizadoEn ?? 0))[0] ?? null;
}
