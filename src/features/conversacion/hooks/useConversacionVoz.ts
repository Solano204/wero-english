import { useCallback, useEffect, useRef, useState } from 'react';
import { VOZ } from '@/config/voz';
import { descontarMinutos, leerMinutos } from '@/data/repos/minutosVoz';
import { estadoInicial, trasDescontar, type EstadoConversacion } from '@/domain/conversacionVoz';
import type { SaldoVoz } from '@/domain/minutosVoz';
import { useAuthStore } from '@/estado/useAuthStore';
import { abrirConversacion, servicioConfigurado } from '@/services/conversacionVoz';
import { useCarga } from '@/shared/hooks/useCarga';
import { useCortarAudioAlSalir } from '@/shared/hooks/useCortarAudioAlSalir';

export function useConversacionVoz() {
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const [saldo, setSaldo] = useState<SaldoVoz | null>(null);
  const [estado, setEstado] = useState<EstadoConversacion | null>(null);
  const cerrarConexion = useRef<(() => void) | null>(null);
  const ultimoCobro = useRef(0);

  // Sin cuenta (invitado) no hay minutos: la carga queda vacía.
  const carga = useCarga(() => (usuarioId === null ? Promise.resolve(null) : leerMinutos(usuarioId)), [usuarioId], {
    esVacio: (s) => s === null,
  });
  useEffect(() => {
    if (!carga.datos) return;
    setSaldo(carga.datos);
    setEstado(estadoInicial(carga.datos, servicioConfigurado()));
  }, [carga.datos]);

  const cobrar = useCallback(async (): Promise<SaldoVoz | null> => {
    if (usuarioId === null) return null;
    const ahora = Date.now();
    const s = await descontarMinutos(usuarioId, (ahora - ultimoCobro.current) / 1000, ahora);
    ultimoCobro.current = ahora;
    setSaldo(s);
    return s;
  }, [usuarioId]);

  useEffect(() => {
    if (estado?.tipo !== 'hablando') return;
    const reloj = setInterval(() => {
      void cobrar().then((s) => {
        if (!s) return;
        setEstado((e) => {
          const sig = e ? trasDescontar(e, s) : e;
          if (sig?.tipo === 'cerrada') cerrarConexion.current?.();
          return sig;
        });
      });
    }, VOZ.descuentoCadaSegundos * 1000);
    return () => clearInterval(reloj);
  }, [estado?.tipo, cobrar]);

  const hablar = useCallback(async () => {
    if (estado?.tipo !== 'lista') return;
    setEstado({ tipo: 'conectando' });
    const r = await abrirConversacion();
    if (!r.ok) {
      setEstado(
        r.error === 'sin_minutos' || r.error === 'tope_global'
          ? { tipo: 'cerrada', motivo: r.error }
          : r.error === 'no_disponible'
            ? { tipo: 'no_disponible' }
            : { tipo: 'lista' }
      );
      return;
    }
    cerrarConexion.current = r.cerrar;
    ultimoCobro.current = Date.now();
    setEstado({ tipo: 'hablando' });
  }, [estado?.tipo]);

  const terminar = useCallback(async () => {
    if (estado?.tipo !== 'hablando') return;
    cerrarConexion.current?.();
    cerrarConexion.current = null;
    const s = await cobrar();
    if (s) setEstado(estadoInicial(s, servicioConfigurado()));
  }, [estado?.tipo, cobrar]);

  useCortarAudioAlSalir(
    useCallback(() => {
      cerrarConexion.current?.();
      cerrarConexion.current = null;
    }, [])
  );

  return { carga, saldo, estado, hablar, terminar };
}
