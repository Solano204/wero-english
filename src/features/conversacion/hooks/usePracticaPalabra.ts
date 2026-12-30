import { useCallback, useEffect, useMemo, useState } from 'react';
import { palabraAlAzar } from '@/data/repos/palabraAzar';
import type { ConversacionVoz } from '@/domain/historialVoz';
import { PALABRA_MAX, agregarDificil, conCorrectorConfiable, palabraLimpia, quitarDificil, sugerencias } from '@/domain/palabraVoz';
import { useAuthStore } from '@/estado/useAuthStore';
import { sinEsperar } from '@/services/fallas';
import { leerHistorialVoz } from '@/services/historialVoz';
import { guardarDificiles, leerDificiles } from '@/services/palabrasDificiles';

const NO_SIRVE = `Escribe una palabra o frase corta: solo letras, hasta ${PALABRA_MAX}.`;
const SIN_AZAR = 'No se pudo elegir una. Escribe la que quieras.';

/** Elegir qué practicar: lo escrito, «Mis difíciles», lo que Wero corrigió y una al azar del Vocabulario. */
export function usePracticaPalabra() {
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Null until it is read: nothing is saved over a list that has not arrived yet.
  const [dificiles, setDificiles] = useState<string[] | null>(null);
  const [historial, setHistorial] = useState<ConversacionVoz[]>([]);

  useEffect(() => {
    if (usuarioId === null) return;
    let vivo = true;
    void Promise.all([leerDificiles(usuarioId), leerHistorialVoz(usuarioId)]).then(([d, h]) => {
      if (!vivo) return;
      setDificiles(d);
      setHistorial(h);
    });
    return () => {
      vivo = false;
    };
  }, [usuarioId]);

  const escribir = useCallback((t: string) => {
    setTexto(t);
    setError(null);
  }, []);

  const guardar = (lista: string[]) => {
    if (usuarioId === null) return;
    setDificiles(lista);
    sinEsperar(guardarDificiles(usuarioId, lista), 'voz:dificiles');
  };

  /** The word as it will be practiced; if it cannot be, it says why and gives nothing. */
  const elegida = (): string | null => {
    const palabra = palabraLimpia(texto);
    if (palabra === null) setError(NO_SIRVE);
    return palabra;
  };

  const agregar = (palabra: string | null) => {
    if (palabra !== null && dificiles) guardar(agregarDificil(dificiles, palabra));
  };
  const quitar = (palabra: string) => {
    if (dificiles) guardar(quitarDificil(dificiles, palabra));
  };

  const alAzar = async () => {
    const palabra = usuarioId === null ? null : await palabraAlAzar(usuarioId, texto).catch(() => null);
    if (palabra) escribir(palabra);
    else setError(SIN_AZAR);
  };

  const sugeridas = useMemo(() => sugerencias(conCorrectorConfiable(historial), dificiles ?? []), [historial, dificiles]);
  return { texto, error, dificiles: dificiles ?? [], sugeridas, escribir, elegida, agregar, quitar, alAzar };
}
