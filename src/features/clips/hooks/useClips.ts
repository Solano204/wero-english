import { useMemo, useState } from 'react';
import { todosLosClips } from '@/data/clips';
import { leerClipsCaidos } from '@/data/local/clipsCaidos';
import { getAvanceClips, type AvanceClip } from '@/data/repos/vistos';
import { agruparClips, buscarClips, clipsVisibles } from '@/domain/clips';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { useCarga } from '@/shared/hooks/useCarga';

const SIN_AVANCE: ReadonlyMap<string, AvanceClip> = new Map();

export function useClips() {
  const modoLimpio = useSettingsStore((s) => s.modoLimpio);
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const [consulta, setConsulta] = useState('');
  const carga = useCarga(
    async () => {
      const [caidos, avance] = await Promise.all([leerClipsCaidos(), usuarioId === null ? SIN_AVANCE : getAvanceClips(usuarioId)]);
      return { clips: todosLosClips(), caidos, avance };
    },
    [usuarioId],
    { alEnfocar: true, esVacio: (d) => d.clips.length === 0 }
  );
  const clips = carga.datos?.clips;
  const visibles = useMemo(() => clipsVisibles(clips ?? [], modoLimpio), [clips, modoLimpio]);
  const grupos = useMemo(() => agruparClips(buscarClips(visibles, consulta)), [visibles, consulta]);

  return { carga, grupos, consulta, setConsulta };
}
