import { useCallback, useEffect, useState } from 'react';
import * as audio from '@/services/audio';

const MUESTREO_MS = 120;
/** Cuánto se espera a que el reproductor arranque de verdad antes de darlo por perdido. */
const ARRANQUE_MAX_MS = 1500;

/** La ruta que suena ahora, o null, y cómo callarla. Un solo oyente para una lista larga de botones; el reloj corre solo mientras suena. */
export function useAudioSonando(): { sonando: string | null; callar: () => void } {
  const [ruta, setRuta] = useState<string | null>(null);

  useEffect(() => {
    let reloj: ReturnType<typeof setInterval> | undefined;
    let arrancoEn = 0;
    let sono = false;
    const revisar = () => {
      if (audio.isPlaying()) {
        sono = true;
        return;
      }
      if (!sono && Date.now() - arrancoEn < ARRANQUE_MAX_MS) return;
      clearInterval(reloj);
      setRuta(null);
    };
    const dejarDeEscuchar = audio.alReproducir((e) => {
      clearInterval(reloj);
      arrancoEn = Date.now();
      sono = false;
      setRuta(e.ruta);
      reloj = setInterval(revisar, MUESTREO_MS);
    });
    return () => {
      dejarDeEscuchar();
      clearInterval(reloj);
    };
  }, []);

  // El botón vuelve a «oír» en el mismo toque, sin esperar a la próxima lectura del reloj.
  const callar = useCallback(() => {
    audio.stop();
    setRuta(null);
  }, []);

  return { sonando: ruta, callar };
}
