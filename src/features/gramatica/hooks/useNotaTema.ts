import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '@/estado/useAuthStore';
import { guardarNota, leerNota } from '@/data/repos/notas';
import { registrarFalla } from '@/services/fallas';

/** El respiro después de la última tecla antes de guardar. */
export const RESPIRO_GUARDADO_MS = 1000;

export type EstadoNota = 'cargando' | 'guardada' | 'pendiente' | 'error';

/**
 * La nota propia de un tema: se lee al entrar y se guarda sola un segundo después de dejar de escribir. Si la
 * persona sale del campo o de la pantalla con algo pendiente, se guarda en ese momento: nada se pierde.
 */
export function useNotaTema(temaId: string) {
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState<EstadoNota>('cargando');
  const [editando, setEditando] = useState(false);
  const pendiente = useRef<string | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);

  const guardarYa = () => {
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = null;
    const valor = pendiente.current;
    if (valor === null || usuarioId === null) return;
    pendiente.current = null;
    guardarNota(usuarioId, temaId, valor).then(
      () => setEstado((e) => (pendiente.current === null && e === 'pendiente' ? 'guardada' : e)),
      (e: unknown) => {
        void registrarFalla(e, 'gramatica:nota');
        setEstado('error');
      }
    );
  };
  const guardarRef = useRef(guardarYa);
  guardarRef.current = guardarYa;

  useEffect(() => {
    if (usuarioId === null) return;
    let vigente = true;
    leerNota(usuarioId, temaId).then(
      (t) => {
        if (!vigente) return;
        setTexto(t);
        setEstado('guardada');
      },
      (e: unknown) => {
        void registrarFalla(e, 'gramatica:nota');
        if (vigente) setEstado('error');
      }
    );
    return () => {
      vigente = false;
      guardarRef.current();
    };
  }, [usuarioId, temaId]);

  const escribir = (nuevo: string) => {
    setTexto(nuevo);
    setEstado('pendiente');
    pendiente.current = nuevo;
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(() => guardarRef.current(), RESPIRO_GUARDADO_MS);
  };

  const empezar = () => setEditando(true);
  const terminar = () => {
    setEditando(false);
    guardarYa();
  };

  return { texto, estado, editando, hayNota: texto.trim() !== '', escribir, empezar, terminar };
}
