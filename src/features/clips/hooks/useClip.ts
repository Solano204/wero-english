import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useKeepAwake } from 'expo-keep-awake';
import { todosLosClips } from '@/data/clips';
import { marcarClipCaido, quitarClipCaido } from '@/data/local/clipsCaidos';
import { clipsVisibles, fueraDelClip, lineaDelClip, segundoDeLinea } from '@/domain/clips';
import { lineasConNota } from '@/data/repos/misNotas';
import { marcarLineaClip } from '@/data/repos/vistos';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { irASegundo, ponerVelocidad, type MensajeYoutube } from '@/features/clips/logic/paginaYoutube';
import { registrarFalla, sinEsperar } from '@/services/fallas';

/** «Más lento» de un clip. */
export const VELOCIDAD_LENTA = 0.75;

const SIN_NOTAS: ReadonlySet<number> = new Set();

export type ProblemaClip = 'no_disponible' | 'sin_red' | null;

export function useClip(clipId: string, lineaGuardada?: number) {
  useKeepAwake();
  const modoLimpio = useSettingsStore((s) => s.modoLimpio);
  const clip = useMemo(
    () => clipsVisibles(todosLosClips(), modoLimpio).find((c) => c.id === clipId) ?? null,
    [clipId, modoLimpio]
  );
  const [linea, setLinea] = useState(-1);
  const [fuera, setFuera] = useState(false);
  // Grows each time the person asks to go back to the scene: the player listens to it.
  const [pedidoVolver, setPedidoVolver] = useState(0);
  const volverALaEscena = () => setPedidoVolver((n) => n + 1);
  const [problema, setProblema] = useState<ProblemaClip>(null);

  const [lento, setLento] = useState(false);
  const [orden, setOrden] = useState<{ n: number; js: string } | null>(null);
  const pedir = (js: string) => setOrden((o) => ({ n: (o?.n ?? 0) + 1, js }));
  const repetirLinea = () => {
    const actual = clip?.lineas[linea >= 0 ? linea : (lineaGuardada ?? 1) - 1];
    if (actual) pedir(irASegundo(actual.t));
  };
  const alternarLento = () => {
    pedir(ponerVelocidad(lento ? 1 : VELOCIDAD_LENTA));
    setLento(!lento);
  };

  // Hasta dónde se vio: la lista dice «línea 4 de 9» y, al llegar a la última, «Visto».
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  useEffect(() => {
    if (usuarioId === null || !clip || linea < 0) return;
    sinEsperar(marcarLineaClip(usuarioId, clip.id, linea + 1, clip.lineas.length), 'clips:marcarLinea');
  }, [usuarioId, clip, linea]);

  // Se releen al volver de la hoja de nota.
  const [conNota, setConNota] = useState(SIN_NOTAS);
  useFocusEffect(
    useCallback(() => {
      if (usuarioId === null) return;
      let vigente = true;
      const leidas = lineasConNota(usuarioId, clipId).then((lineas) => {
        if (vigente) setConNota(lineas);
      });
      sinEsperar(leidas, 'clips:lineasConNota');
      return () => {
        vigente = false;
      };
    }, [usuarioId, clipId])
  );

  const alMensaje = (m: MensajeYoutube) => {
    if (!clip) return;
    switch (m.tipo) {
      case 'tiempo':
        setLinea(lineaDelClip(clip, m.t));
        setFuera(fueraDelClip(clip, m.t));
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
    setFuera(false);
    setProblema(null);
    setLento(false);
    setOrden(null);
  };

  const desde = clip ? segundoDeLinea(clip, lineaGuardada) : 0;

  return { conNota, clip, desde, linea, fuera, pedidoVolver, volverALaEscena, problema, alMensaje, reintentar, lento, orden, repetirLinea, alternarLento };
}
