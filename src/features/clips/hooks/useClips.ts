import { useMemo } from 'react';
import { todosLosClips } from '@/data/clips';
import { leerClipsCaidos } from '@/data/local/clipsCaidos';
import { agruparClips, clipsVisibles } from '@/domain/clips';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { useCarga } from '@/shared/hooks/useCarga';

const cargar = async () => ({ clips: todosLosClips(), caidos: await leerClipsCaidos() });

export function useClips() {
  const modoLimpio = useSettingsStore((s) => s.modoLimpio);
  const carga = useCarga(cargar, [], { alEnfocar: true, esVacio: (d) => d.clips.length === 0 });
  const clips = carga.datos?.clips;
  const grupos = useMemo(() => agruparClips(clipsVisibles(clips ?? [], modoLimpio)), [clips, modoLimpio]);

  return { carga, grupos };
}
