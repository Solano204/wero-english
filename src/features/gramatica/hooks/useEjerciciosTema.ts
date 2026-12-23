import { useCallback, useEffect, useState } from 'react';
import { useAuthStore } from '@/estado/useAuthStore';
import { registrarEjercicio, resultadosDelTema } from '@/data/repos/ejerciciosGramatica';
import type { ResultadoEjercicio } from '@/data/repos/ejerciciosGramaticaSql';
import { registrarFalla } from '@/services/fallas';

/** Lo que ya se resolvió de los ejercicios de un tema: se lee al entrar y se guarda cada «Comprobar». */
export function useEjerciciosTema(temaId: string) {
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const [resultados, setResultados] = useState<ReadonlyMap<number, ResultadoEjercicio>>(new Map());

  useEffect(() => {
    if (usuarioId === null) return;
    let vivo = true;
    resultadosDelTema(usuarioId, temaId).then(
      (r) => vivo && setResultados(r),
      (e: unknown) => void registrarFalla(e, 'gramatica:ejercicios')
    );
    return () => {
      vivo = false;
    };
  }, [usuarioId, temaId]);

  const registrar = useCallback(
    (indice: number, resuelto: boolean) => {
      setResultados((prev) => {
        const antes = prev.get(indice);
        const sig = new Map(prev);
        sig.set(indice, { resuelto: resuelto || Boolean(antes?.resuelto), intentos: (antes?.intentos ?? 0) + 1 });
        return sig;
      });
      if (usuarioId === null) return;
      registrarEjercicio(usuarioId, temaId, indice, resuelto).catch((e: unknown) => void registrarFalla(e, 'gramatica:ejercicios'));
    },
    [usuarioId, temaId]
  );

  return { resultados, registrar };
}
