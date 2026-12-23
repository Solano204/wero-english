import { useMemo, useState } from 'react';
import { useKeepAwake } from 'expo-keep-awake';
import { todosLosClips } from '@/data/clips';
import { marcarClipCaido, quitarClipCaido } from '@/data/local/clipsCaidos';
import { clipsVisibles, indiceLinea } from '@/domain/clips';
import { useSettingsStore } from '@/estado/useSettingsStore';
import type { MensajeYoutube } from '@/features/clips/logic/paginaYoutube';
import { registrarFalla, sinEsperar } from '@/services/fallas';

export type ProblemaClip = 'no_disponible' | 'sin_red' | null;

export function useClip(clipId: string) {
  useKeepAwake();
  const modoLimpio = useSettingsStore((s) => s.modoLimpio);
  const clip = useMemo(
    () => clipsVisibles(todosLosClips(), modoLimpio).find((c) => c.id === clipId) ?? null,
    [clipId, modoLimpio]
  );
  const [linea, setLinea] = useState(-1);
  const [problema, setProblema] = useState<ProblemaClip>(null);

  const alMensaje = (m: MensajeYoutube) => {
    if (!clip) return;
    switch (m.tipo) {
      case 'tiempo':
        setLinea(indiceLinea(clip.lineas, m.t));
        return;
      case 'reproduce':
        sinEsperar(quitarClipCaido(clip.video), 'clips:quitarCaido');
        return;
      case 'sin_red':
        setProblema('sin_red');
        return;
      case 'error':
        setProblema('no_disponible');
        // Queda en dos lados: la marca en la lista y el reporte de errores que se copia desde Ajustes.
        sinEsperar(
          marcarClipCaido(clip.video, { clip: clip.id, codigo: m.codigo, fecha: new Date().toISOString() }),
          'clips:marcarCaido'
        );
        void registrarFalla(`YouTube ${m.codigo}: ${clip.id} (${clip.pelicula || clip.titulo})`, 'clip');
    }
  };

  const reintentar = () => {
    setLinea(-1);
    setProblema(null);
  };

  return { clip, linea, problema, alMensaje, reintentar };
}
