import { loadContent } from '@/data/contenido';
import { getNota } from '@/data/repos/misNotas';
import { conTituloDeTema } from '@/domain/notas';
import { useAuthStore } from '@/estado/useAuthStore';
import { useCarga } from '@/shared/hooks/useCarga';

/** La nota que se va a editar. */
export function useNotaGuardada(id: number) {
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  return useCarga(
    async () => {
      const nota = usuarioId === null ? null : await getNota(usuarioId, id);
      if (nota?.origen?.tipo !== 'tema') return nota;
      return conTituloDeTema(nota, new Map(loadContent().gramatica.temas.map((t) => [t.id, t.titulo])));
    },
    [usuarioId, id],
    { esVacio: (n) => n === null }
  );
}
