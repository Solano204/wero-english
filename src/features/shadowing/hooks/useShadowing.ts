import { useCallback, useMemo, useRef, useState } from 'react';
import { rutaLenta } from '@/config/medios';
import { entradasShadowing } from '@/data/repos/shadowing';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { anteriorIndice, faseTrasGrabar, frasesShadowing, siguienteIndice, type FaseShadowing } from '@/domain/shadowing';
import { useCarga } from '@/shared/hooks/useCarga';
import * as audio from '@/services/audio';
import * as haptics from '@/services/haptics';
import { useCortarAudioAlSalir } from '@/shared/hooks/useCortarAudioAlSalir';
import { useConsentimiento } from '@/shared/ui/HojaConsentimiento';

/** Pausa entre el original y la toma propia al compararlas seguidas. */
const PAUSA_COMPARAR_MS = 600;

export function useShadowing() {
  const modoLimpio = useSettingsStore((s) => s.modoLimpio);
  const carga = useCarga(entradasShadowing, [], { esVacio: (e) => e.length === 0 });
  const entradas = carga.datos;
  const frases = useMemo(() => frasesShadowing(entradas ?? [], modoLimpio, rutaLenta), [entradas, modoLimpio]);
  const [indice, setIndice] = useState(0);
  const [fase, setFase] = useState<FaseShadowing>('sin_toma');
  const [toma, setToma] = useState<string | null>(null);
  const [comparando, setComparando] = useState(false);
  const [sinMicrofono, setSinMicrofono] = useState(false);
  const vigente = useRef(true);
  const { pedir, hoja } = useConsentimiento();

  const cortar = useCallback(() => {
    vigente.current = false;
    setComparando(false);
    if (audio.grabando()) void audio.terminarGrabacion().then(() => setFase('sin_toma'));
  }, []);
  useCortarAudioAlSalir(cortar);

  const actual = frases[indice] ?? null;

  const oir = useCallback(() => {
    if (actual) void audio.play(actual.audio);
  }, [actual]);

  const oirLento = useCallback(() => {
    if (actual) void audio.play(actual.audioLento);
  }, [actual]);

  const alternarGrabacion = async () => {
    haptics.tapLight();
    if (fase === 'grabando') {
      const uri = await audio.terminarGrabacion();
      setToma(uri);
      setFase(faseTrasGrabar('grabando', uri));
      return;
    }
    if (!(await pedir('microfono'))) return;
    audio.stop();
    const ok = await audio.empezarGrabacion();
    setSinMicrofono(!ok);
    if (ok) setFase(faseTrasGrabar(fase, null));
  };

  const compararSeguidos = useCallback(async () => {
    if (!actual || !toma) return;
    vigente.current = true;
    setComparando(true);
    await audio.playSequence(
      [
        { path: actual.audio, pauseMs: PAUSA_COMPARAR_MS },
        { path: toma, pauseMs: 0 },
      ],
      () => vigente.current
    );
    setComparando(false);
  }, [actual, toma]);

  const mover = useCallback(async (a: (i: number, total: number) => number) => {
    vigente.current = false;
    audio.stop();
    if (audio.grabando()) await audio.terminarGrabacion();
    setToma(null);
    setFase('sin_toma');
    setComparando(false);
    setIndice((i) => a(i, frases.length));
  }, [frases.length]);
  const siguiente = () => mover(siguienteIndice);
  const anterior = () => mover(anteriorIndice);

  return { carga, actual, indice, total: frases.length, fase, comparando, sinMicrofono, hoja, oir, oirLento, alternarGrabacion, compararSeguidos, siguiente, anterior };
}
