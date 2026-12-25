import { todosLosClips } from '@/data/clips';
import { getEscenario } from '@/data/escenarios';
import { getAvancesAventura } from '@/data/repos/aventura';
import { getAvanceClips } from '@/data/repos/vistos';
import { numeroActo } from '@/domain/aventura';
import { clipsVisibles } from '@/domain/clips';
import { aventuraEnCurso, clipsAMedias } from '@/domain/seguir';

export interface Pendientes {
  /** El último clip a medias. */
  clip: { id: string; titulo: string; linea: number; lineas: number } | null;
  clipsAMedias: number;
  aventura: { id: string; titulo: string; acto: number } | null;
}

/** Lo que se quedó empezado. Los textos (los clips pesan medio mega) solo se leen si hay algo que mostrar. */
export async function leerPendientes(usuarioId: number, modoLimpio: boolean): Promise<Pendientes> {
  const [avanceClips, avances] = await Promise.all([getAvanceClips(usuarioId), getAvancesAventura(usuarioId)]);
  const enCurso = aventuraEnCurso(avances.values());
  const historia = enCurso ? getEscenario(enCurso.escenarioId) : null;
  const aventura = enCurso && historia ? { id: enCurso.escenarioId, titulo: historia.titulo, acto: numeroActo(enCurso.actoId) } : null;
  if (![...avanceClips.values()].some((a) => !a.visto)) return { clip: null, clipsAMedias: 0, aventura };

  const visibles = new Map(clipsVisibles(todosLosClips(), modoLimpio).map((c) => [c.id, c]));
  const medias = clipsAMedias(avanceClips, new Set(visibles.keys()));
  const ultimo = medias[0];
  const datos = ultimo ? visibles.get(ultimo.id) : undefined;
  return {
    clip: ultimo && datos ? { id: ultimo.id, titulo: datos.titulo, linea: ultimo.avance.linea, lineas: datos.lineas.length } : null,
    clipsAMedias: medias.length,
    aventura,
  };
}
