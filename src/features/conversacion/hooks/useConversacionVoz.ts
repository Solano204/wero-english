import { useCallback, useEffect, useRef, useState } from 'react';
import { VOZ } from '@/config/voz';
import { descontarMinutos, guardarMinutos, leerMinutos } from '@/data/repos/minutosVoz';
import { avisoDeError, avisoDeFin, estadoInicial, trasDescontar, trasFallar, type EstadoConversacion } from '@/domain/conversacionVoz';
import { conSaldoServidor, type SaldoVoz } from '@/domain/minutosVoz';
import { useAuthStore } from '@/estado/useAuthStore';
import { abrirConversacion, saldoServidor, servicioConfigurado, type MotivoFin, type SaldoServidor } from '@/services/conversacionVoz';
import { sinEsperar } from '@/services/fallas';
import { useCarga } from '@/shared/hooks/useCarga';
import { useCortarAudioAlSalir } from '@/shared/hooks/useCortarAudioAlSalir';

export function useConversacionVoz() {
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const [saldo, setSaldo] = useState<SaldoVoz | null>(null);
  const [estado, setEstado] = useState<EstadoConversacion | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const cerrarConexion = useRef<(() => void) | null>(null);
  const ultimoCobro = useRef(0);
  const saldoActual = useRef<SaldoVoz | null>(null);

  const ponerSaldo = useCallback((s: SaldoVoz) => {
    saldoActual.current = s;
    setSaldo(s);
  }, []);

  /** The Worker's number replaces the phone's: it is the one that charges and cuts. */
  const alinear = useCallback(
    (servidor: SaldoServidor): SaldoVoz | null => {
      if (usuarioId === null || !saldoActual.current) return null;
      const s = conSaldoServidor(saldoActual.current, servidor);
      ponerSaldo(s);
      sinEsperar(guardarMinutos(usuarioId, s), 'voz:saldo');
      return s;
    },
    [usuarioId, ponerSaldo]
  );

  // Sin cuenta (invitado) no hay minutos: la carga queda vacía.
  const carga = useCarga(() => (usuarioId === null ? Promise.resolve(null) : leerMinutos(usuarioId)), [usuarioId], {
    esVacio: (s) => s === null,
  });
  useEffect(() => {
    if (!carga.datos) return;
    ponerSaldo(carga.datos);
    setEstado(estadoInicial(carga.datos, servicioConfigurado()));
    let vivo = true;
    void saldoServidor().then((servidor) => {
      if (!vivo || !servidor) return;
      const s = alinear(servidor);
      if (s) setEstado((e) => (e === null || e.tipo === 'lista' || e.tipo === 'no_disponible' ? estadoInicial(s, servicioConfigurado()) : e));
    });
    return () => {
      vivo = false;
    };
  }, [carga.datos, ponerSaldo, alinear]);

  const cobrar = useCallback(async (): Promise<SaldoVoz | null> => {
    if (usuarioId === null) return null;
    const ahora = Date.now();
    const s = await descontarMinutos(usuarioId, (ahora - ultimoCobro.current) / 1000, ahora);
    ultimoCobro.current = ahora;
    ponerSaldo(s);
    return s;
  }, [usuarioId, ponerSaldo]);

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

  /** After a conversation ends, by either side: charge what was spoken and ask the Worker what is really left. */
  const cuadrar = useCallback(async (): Promise<SaldoVoz | null> => {
    const local = await cobrar();
    const servidor = await saldoServidor();
    return (servidor && alinear(servidor)) ?? local;
  }, [cobrar, alinear]);

  const alTerminar = useCallback(
    (motivo: MotivoFin) => {
      cerrarConexion.current = null;
      setAviso(avisoDeFin(motivo));
      if (motivo === 'sin_minutos' || motivo === 'tope_global') setEstado({ tipo: 'cerrada', motivo });
      void cuadrar().then((s) => {
        if (s) setEstado((e) => (e?.tipo === 'cerrada' ? e : estadoInicial(s, servicioConfigurado())));
      });
    },
    [cuadrar]
  );

  const hablar = useCallback(async () => {
    if (estado?.tipo !== 'lista') return;
    setAviso(null);
    setEstado({ tipo: 'conectando' });
    const r = await abrirConversacion(alTerminar);
    if (!r.ok) {
      setAviso(avisoDeError(r.error));
      setEstado(trasFallar(r.error));
      return;
    }
    cerrarConexion.current = r.cerrar;
    ultimoCobro.current = Date.now();
    alinear(r.saldo);
    setEstado({ tipo: 'hablando' });
  }, [estado?.tipo, alTerminar, alinear]);

  const terminar = useCallback(async () => {
    if (estado?.tipo !== 'hablando') return;
    cerrarConexion.current?.();
    cerrarConexion.current = null;
    const s = await cuadrar();
    if (s) setEstado(estadoInicial(s, servicioConfigurado()));
  }, [estado?.tipo, cuadrar]);

  useCortarAudioAlSalir(
    useCallback(() => {
      cerrarConexion.current?.();
      cerrarConexion.current = null;
    }, [])
  );

  return { carga, saldo, estado, aviso, hablar, terminar };
}
